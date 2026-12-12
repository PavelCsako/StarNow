"""Tot ce ține de LLM. Până conectăm LLM-ul real (cel târziu la 18:00) merge pe mock.

Formatul răspunsurilor e fix, ca restul pipeline-ului să nu se schimbe când trecem pe LLM-ul real:
- label_scene(frames, key) -> {"type": closeup|dance|bts|blooper|other, "energy": 1-5, "description": str}
- write_texts(scene, snippet, artist, song) -> {"caption": str, "hashtags": [str, ...], "hooks": [str, str, str]}

Reguli pentru textele reale (plan/algoritmi.md): primul rând conține artistul și titlul piesei,
maximum 5 hashtag-uri specifice (fără #fyp, #reels), întrebări naturale, nu „dă like dacă…”.
"""

import hashlib
import os

PROVIDER = os.getenv("LLM_PROVIDER", "mock")
SCENE_TYPES = ["closeup", "dance", "bts", "blooper", "other"]


def label_scene(frames, key: str) -> dict:
    """`key` identifică scena (fișier + secunda de start), ca mock-ul să dea mereu același rezultat."""
    if PROVIDER == "mock":
        h = int(hashlib.md5(key.encode()).hexdigest(), 16)
        return {
            "type": SCENE_TYPES[h % len(SCENE_TYPES)],
            "energy": 1 + h % 5,
            "description": "Etichetă falsă (mock): o înlocuiește LLM-ul real",
        }
    raise NotImplementedError(f"LLM_PROVIDER={PROVIDER} nu e conectat încă")


def write_texts(scene: dict, snippet: dict | None, artist: str, song: str) -> dict:
    if PROVIDER == "mock":
        tag = "#" + "".join(word.capitalize() for word in song.split())
        return {
            "caption": f"{song} · {artist}. Iese vineri.",
            "hashtags": [f"#{artist}", tag, "#muzicanoua"],
            "hooks": ["Iese vineri…", "N-ai mai auzit piesa asta", "Ascultă până la refren"],
        }
    raise NotImplementedError(f"LLM_PROVIDER={PROVIDER} nu e conectat încă")
