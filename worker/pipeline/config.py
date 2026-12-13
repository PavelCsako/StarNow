"""Setările worker-ului, citite din worker/.env (vezi .env.example)."""

import os
from pathlib import Path

from dotenv import load_dotenv

WORKER_DIR = Path(__file__).resolve().parent.parent  # worker/
load_dotenv(WORKER_DIR / ".env")

# Hugging Face (de unde vine modelul Whisper): fără avertismentele inofensive de pe Windows
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_VERBOSITY", "error")


def _path(name: str, default: str) -> Path:
    value = Path(os.getenv(name, default))
    return value if value.is_absolute() else (WORKER_DIR / value).resolve()


def _flag(name: str, default: str = "1") -> bool:
    return os.getenv(name, default).strip().lower() in {"1", "true", "da", "yes"}


# Filmările și piesa stau local: input/{campaign_id}/ (Supabase Free acceptă max. 50 MB pe fișier)
INPUT_DIR = _path("INPUT_DIR", "input")
# Clipurile randate, cache-ul (Whisper, beat-uri) și kitul rămân aici; folderul e în .gitignore
OUTPUT_DIR = _path("OUTPUT_DIR", "output")

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")

# LLM: mock (fără cheie, etichete din analiza imaginii) | anthropic | openai
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "mock").strip().lower()
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "").strip() or {
    "anthropic": "claude-haiku-5-5",
    "openai": "gpt-4o-mini",
}.get(LLM_PROVIDER, "")

# faster-whisper: timpii versurilor și vorbirea din behind the scenes
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "medium")
WHISPER_DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
WHISPER_COMPUTE = os.getenv("WHISPER_COMPUTE", "int8")
WHISPER_LANGUAGE = os.getenv("WHISPER_LANGUAGE", "ro")

# Sincronizarea dublelor: sub pragul ăsta considerăm că în scenă nu se aude piesa (behind the scenes)
SYNC_MIN_SCORE = float(os.getenv("SYNC_MIN_SCORE", "0.30"))

# Crop 9:16: auto (pe față, altfel pe centru) | center | blur
CROP_MODE = os.getenv("CROP_MODE", "auto").strip().lower()
# Eticheta „Editat cu AI” pe clip. Implicit oprită: eticheta rămâne în descriere (Art. 9.2 din regulament).
AI_LABEL_ON_VIDEO = _flag("AI_LABEL_ON_VIDEO", "0")
# Artistul și titlul piesei, scrise pe clip sub hook. Implicit oprit: pe ecran rămân hook-ul și versurile.
TITLE_ON_VIDEO = _flag("TITLE_ON_VIDEO", "0")
# Fontul pentru texte: trebuie să existe pe calculator (Arial e pe orice Windows)
FONT = os.getenv("SUBTITLE_FONT", "Arial")

TIMEZONE = os.getenv("TIMEZONE", "Europe/Bucharest")
POLL_SECONDS = int(os.getenv("POLL_SECONDS", "5"))
# Câte clipuri se randează deodată (procese FFmpeg în paralel). 3 merge bine pe un laptop cu 8 nuclee.
RENDER_PARALLEL = int(os.getenv("RENDER_PARALLEL", "3"))

# Formatul clipului (plan/hackathon.md → Contractele: MP4 H.264, 1080×1920, AAC)
WIDTH, HEIGHT, FPS = 1080, 1920, 30
# Zona sigură pentru text (plan/algoritmi.md, regula 5): x 80–940, y 220–1500
SAFE_LEFT, SAFE_RIGHT, SAFE_TOP, SAFE_BOTTOM_MARGIN = 80, 140, 220, 460

VIDEO_EXT = {".mp4", ".mov", ".m4v", ".mkv"}
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
