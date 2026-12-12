"""Împărțirea filmărilor în scene (PySceneDetect) și extragerea cadrelor (FFmpeg)."""

import subprocess
import tempfile
from pathlib import Path

from scenedetect import ContentDetector, detect as detect_scenes


def duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return float(out.strip())


def detect(path: Path, min_len_s: float = 1.0) -> list[tuple[float, float]]:
    """Returnează (start, end) în secunde pentru fiecare scenă mai lungă de `min_len_s`."""
    found = detect_scenes(str(path), ContentDetector())
    result = [(start.get_seconds(), end.get_seconds()) for start, end in found]
    if not result:  # fără tăieturi: tot fișierul e o singură scenă
        result = [(0.0, duration(path))]
    return [(s, e) for s, e in result if e - s >= min_len_s]


def extract_frames(path: Path, start: float, end: float, count: int = 3) -> list[Path]:
    """Scoate `count` cadre JPG, egal distanțate în scenă, micșorate la 768 px (pentru LLM)."""
    folder = Path(tempfile.mkdtemp(prefix="starnow_frames_"))
    frames = []
    for i in range(count):
        t = start + (end - start) * (i + 1) / (count + 1)
        out = folder / f"frame_{i}.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", str(path),
             "-frames:v", "1", "-vf", "scale=768:-2", str(out)],
            check=True,
        )
        frames.append(out)
    return frames
