"""Beat-urile piesei, ca tăieturile din montaj să cadă pe ritm.

librosa e varianta principală. Fără librosa folosim o estimare simplă pe numpy:
fluxul spectral → tempo prin autocorelare → grila de beat-uri cu faza cea mai bună.
"""

import json
from pathlib import Path

import numpy as np

from . import config, media


def beat_times(song: Path | None) -> list[float]:
    if song is None or not Path(song).exists():
        return []
    cache = config.OUTPUT_DIR / "cache" / f"beats_{Path(song).stem}_{int(Path(song).stat().st_mtime)}.json"
    if cache.exists():
        return json.loads(cache.read_text())
    try:
        import librosa

        y, sr = librosa.load(str(song), sr=22050, mono=True)
        _, frames = librosa.beat.beat_track(y=y, sr=sr, units="time")
        beats = [round(float(t), 3) for t in np.atleast_1d(frames)]
    except Exception:  # librosa lipsește sau a eșuat: estimarea simplă
        beats = _simple_beats(song)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(beats))
    return beats


def _simple_beats(song: Path, sr: int = 11025, n_fft: int = 1024, hop: int = 256) -> list[float]:
    audio = media.decode_audio(song, sr)
    if audio.size < n_fft * 4:
        return []
    frames = 1 + (audio.size - n_fft) // hop
    window = np.hanning(n_fft).astype(np.float32)
    idx = np.arange(n_fft)[None, :] + hop * np.arange(frames)[:, None]
    mag = np.abs(np.fft.rfft(audio[idx] * window, axis=1))
    flux = np.maximum(np.diff(np.log1p(mag), axis=0), 0).sum(axis=1)
    flux = (flux - flux.mean()) / (flux.std() + 1e-9)
    frame_rate = sr / hop

    # tempo între 70 și 180 BPM, din autocorelarea fluxului (cu interpolare, ca perioada să fie fracționară)
    size = 1 << int(np.ceil(np.log2(2 * flux.size)))
    spec = np.fft.rfft(flux, size)
    ac = np.fft.irfft(spec * np.conj(spec), size)[: flux.size]
    lo, hi = int(frame_rate * 60 / 180), int(frame_rate * 60 / 70)
    if hi + 1 >= ac.size:
        return []
    k = lo + int(np.argmax(ac[lo:hi]))
    a, b, c = ac[k - 1], ac[k], ac[k + 1]
    period = k + (0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0.0)
    # faza: unde cade suma maximă a fluxului pe grila de beat-uri
    ip = int(round(period))
    def on_grid(p):
        idx = np.round(np.arange(p, flux.size - 1, period)).astype(int)
        return flux[np.minimum(idx, flux.size - 1)].sum()

    phase = max(range(ip), key=on_grid)
    # urmărirea: fiecare beat se mută pe vârful fluxului din jur, iar următorul pleacă de acolo
    beats, t = [], float(phase)
    while t < flux.size:
        i = int(round(t))
        lo_i, hi_i = max(0, i - 2), min(flux.size, i + 3)
        peak = lo_i + int(np.argmax(flux[lo_i:hi_i]))
        pos = 0.5 * t + 0.5 * peak  # jumătate grila, jumătate vârful: stabil, dar nu alunecă
        beats.append(round(float((pos + 1) * hop / sr), 3))
        t = pos + period
    return beats


def snap(t: float, beats: list[float], tolerance: float = 0.35) -> float:
    """Mută `t` pe cel mai apropiat beat, dacă e la cel mult `tolerance` secunde."""
    if not beats:
        return t
    arr = np.asarray(beats)
    i = int(np.argmin(np.abs(arr - t)))
    return float(arr[i]) if abs(arr[i] - t) <= tolerance else t
