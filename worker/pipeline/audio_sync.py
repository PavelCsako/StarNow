"""Sincronizarea dublelor cu piesa (plan/tehnic.md → Sincronizarea audio a dublelor).

La filmare, artistul cântă pe playback, deci piesa se aude în filmările brute. Corelând sunetul
fiecărei scene cu piesa originală aflăm ce secundă din piesă cântă artistul în scena aceea:
- refrenul se pune exact peste cadrele în care artistul cântă refrenul (lip-sync corect)
- scenele în care nu se aude piesa sunt vorbit, behind the scenes sau bloopers

Corelarea e normalizată pe fereastră (NCC), ca părțile tare ale piesei să nu câștige mereu.
"""

from pathlib import Path

import numpy as np

from . import config, media

SR = 8000  # suficient pentru corelare și rapid

try:
    from scipy.signal import fftconvolve
except ImportError:  # pragma: no cover
    fftconvolve = None

_song_cache: dict[str, np.ndarray] = {}


def _song(song: Path) -> np.ndarray:
    key = str(Path(song).resolve())
    if key not in _song_cache:
        audio = media.decode_audio(song, SR)
        _song_cache[key] = _normalize(audio)
    return _song_cache[key]


def _normalize(x: np.ndarray) -> np.ndarray:
    if x.size == 0:
        return x
    x = x - np.mean(x)
    peak = np.max(np.abs(x))
    return x / peak if peak > 0 else x


def _ncc(song: np.ndarray, piece: np.ndarray) -> tuple[int, float]:
    """Poziția (în eșantioane) din piesă unde se potrivește cel mai bine bucata + scorul 0–1."""
    n = piece.size
    if n == 0 or n > song.size:
        return 0, 0.0
    piece = piece - piece.mean()
    norm_piece = np.linalg.norm(piece)
    if norm_piece == 0:
        return 0, 0.0
    if fftconvolve is not None:
        corr = fftconvolve(song, piece[::-1], mode="valid")
        energy = fftconvolve(song ** 2, np.ones(n), mode="valid")
    else:  # rezervă cu numpy
        size = 1 << int(np.ceil(np.log2(song.size + n)))
        corr = np.fft.irfft(np.fft.rfft(song, size) * np.conj(np.fft.rfft(piece, size)), size)[: song.size - n + 1]
        csum = np.concatenate([[0.0], np.cumsum(song ** 2)])
        energy = csum[n:] - csum[:-n]
    ncc = corr / (norm_piece * np.sqrt(np.maximum(energy, 1e-12)))
    i = int(np.argmax(ncc))
    return i, float(np.clip(ncc[i], 0.0, 1.0))


def scene_offset(video: Path, start: float, end: float, song: Path, max_window_s: float = 10.0) -> tuple[float | None, float]:
    """Secunda din piesă care se aude la începutul scenei + încrederea (0–1).

    Returnează (None, scor) când piesa nu se aude (scor sub SYNC_MIN_SCORE) sau scena e prea scurtă.
    """
    length = end - start
    if length < 1.5 or not media.has_audio(video):
        return None, 0.0
    song_audio = _song(song)
    if song_audio.size == 0:
        return None, 0.0
    window = min(max_window_s, length)
    w_start = start + (length - window) / 2  # bucata din mijlocul scenei
    audio = _normalize(media.decode_audio(video, SR, start=w_start, length=window))
    if audio.size < SR:
        return None, 0.0
    index, score = _ncc(song_audio, audio)
    song_time_at_start = index / SR - (w_start - start)
    # pe bucăți scurte, potrivirile întâmplătoare sunt mai probabile: cerem un scor mai mare
    needed = config.SYNC_MIN_SCORE + (0.15 if window < 4 else 0.0)
    if score < needed:
        return None, score
    # verificare: fiecare jumătate a bucății trebuie să cadă în același loc din piesă
    # (altfel e o potrivire întâmplătoare, de exemplu piesa pornită doar câteva secunde într-un blooper)
    if window >= 4:
        half = audio.size // 2
        for k, part in enumerate((audio[:half], audio[half:])):
            i, sc = _ncc(song_audio, _normalize(part))
            implied = i / SR - k * half / SR - (w_start - start)
            if sc < needed * 0.8 or abs(implied - song_time_at_start) > 0.15:
                return None, min(score, sc)
    return round(song_time_at_start, 2), score


def sync_scenes(rows: list[dict], folder: Path, song: Path | None) -> None:
    """Completează `song_offset_s` (și `sync_score`, doar local) pe rândurile de scene."""
    if song is None or not Path(song).exists():
        return
    for row in rows:
        offset, score = scene_offset(folder / row["source_file"], float(row["start_s"]), float(row["end_s"]), song)
        row["song_offset_s"] = offset
        row["_sync_score"] = round(score, 3)
