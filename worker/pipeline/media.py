"""Utilitare pentru FFmpeg și FFprobe: informații despre fișiere, decodare audio, rulare cu erori clare."""

import json
import os
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np

FFMPEG = os.getenv("FFMPEG_BIN", "ffmpeg")
FFPROBE = os.getenv("FFPROBE_BIN", "ffprobe")


class FFmpegError(RuntimeError):
    pass


def run(cmd: list, cwd: Path | None = None) -> subprocess.CompletedProcess:
    """Rulează o comandă FFmpeg/FFprobe; la eroare ridică FFmpegError cu finalul mesajului."""
    proc = subprocess.run(
        [str(c) for c in cmd], cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    if proc.returncode != 0:
        tail = (proc.stderr or "").strip()[-1500:]
        raise FFmpegError(f"{Path(str(cmd[0])).name} a eșuat (cod {proc.returncode}): {tail}")
    return proc


@lru_cache(maxsize=256)
def _probe_cached(path: str, mtime: float) -> dict:
    out = run([FFPROBE, "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path]).stdout
    return json.loads(out)


def probe(path: Path) -> dict:
    path = Path(path)
    return _probe_cached(str(path), path.stat().st_mtime)


def duration(path: Path) -> float:
    info = probe(path)
    value = info.get("format", {}).get("duration")
    if value is None:
        value = next((s.get("duration") for s in info.get("streams", []) if s.get("duration")), 0)
    return float(value or 0)


def has_audio(path: Path) -> bool:
    return any(s.get("codec_type") == "audio" for s in probe(path).get("streams", []))


def video_size(path: Path) -> tuple[int, int]:
    """Lățimea și înălțimea afișate (ține cont de rotația de pe telefon)."""
    stream = next(s for s in probe(path)["streams"] if s.get("codec_type") == "video")
    w, h = int(stream["width"]), int(stream["height"])
    rotation = 0
    for side in stream.get("side_data_list", []) or []:
        if "rotation" in side:
            rotation = int(side["rotation"])
    rotation = int(stream.get("tags", {}).get("rotate", rotation) or 0)
    return (h, w) if abs(rotation) % 180 == 90 else (w, h)


HDR_TRANSFERS = {"arib-std-b67", "smpte2084"}  # HLG (iPhone) și PQ


def hdr_transfer(path: Path) -> str | None:
    """Transferul HDR al filmării (HLG sau PQ), sau None dacă e SDR."""
    stream = next((s for s in probe(path).get("streams", []) if s.get("codec_type") == "video"), {})
    transfer = stream.get("color_transfer")
    return transfer if transfer in HDR_TRANSFERS else None


@lru_cache(maxsize=None)
def has_filter(name: str) -> bool:
    out = subprocess.run([FFMPEG, "-hide_banner", "-filters"], capture_output=True, text=True, errors="replace").stdout
    return any(line.split()[1:2] == [name] for line in out.splitlines() if line.strip())


def decode_audio(path: Path, sr: int = 8000, start: float | None = None, length: float | None = None) -> np.ndarray:
    """Audio mono float32 la `sr` Hz, direct din FFmpeg (fără librosa). Gol dacă fișierul n-are sunet."""
    cmd = [FFMPEG, "-v", "error", "-nostdin"]
    if start:
        cmd += ["-ss", f"{max(0.0, start):.3f}"]
    cmd += ["-i", str(path)]
    if length:
        cmd += ["-t", f"{length:.3f}"]
    cmd += ["-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"]
    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode != 0:
        if not has_audio(Path(path)):
            return np.zeros(0, dtype=np.float32)
        raise FFmpegError(f"Nu pot decoda sunetul din {Path(path).name}: {proc.stderr.decode(errors='replace')[-500:]}")
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()
