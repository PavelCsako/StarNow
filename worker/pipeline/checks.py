"""Verificarea automată a clipurilor după regulile platformelor (plan/algoritmi.md)."""

import json
import subprocess
from pathlib import Path

LIMITE = {
    "teaser": (7, 15),
    "lipsync": (15, 30),
    "pov": (15, 30),
    "bts": (20, 45),
    "blooper": (5, 30),
}


def verifica_clip(path: Path, kind: str) -> list[str]:
    info = json.loads(subprocess.run(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    durata = float(info["format"]["duration"])
    minim, maxim = LIMITE.get(kind, (7, 60))

    probleme = []
    if (int(video["width"]), int(video["height"])) != (1080, 1920):
        probleme.append(f"rezoluție {video['width']}x{video['height']}, trebuie 1080x1920")
    if not minim <= durata <= maxim:
        probleme.append(f"durată {durata:.1f} s, recomandat {minim}–{maxim} s pentru {kind}")
    if not audio:
        probleme.append("lipsește pista audio")
    return probleme


def scor_potential(probleme: list[str], energie: int | None) -> int:
    """Scorul de potențial (0–100) din plan/algoritmi.md: energia scenei minus problemele găsite."""
    scor = 60 + 8 * (energie or 3) - 15 * len(probleme)
    return max(0, min(100, scor))
