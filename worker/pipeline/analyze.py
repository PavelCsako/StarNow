"""Jobul `analyze`: împarte filmările în scene, le etichetează și le scrie în `scenes`.

De adăugat (plan/tehnic.md): sincronizarea audio a dublelor (`song_offset_s`), filtrarea
cadrelor blurate sau fără artist.
"""

import os
from pathlib import Path

from . import llm, scenes

INPUT_DIR = Path(os.getenv("INPUT_DIR", "input"))
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".mkv"}


def run(db, job) -> None:
    campaign_id = job["campaign_id"]
    folder = INPUT_DIR / campaign_id
    files = sorted(p for p in folder.glob("*") if p.suffix.lower() in VIDEO_EXT)
    if not files:
        raise FileNotFoundError(f"Nu găsesc filmări în {folder.resolve()}")

    rows = []
    for path in files:
        for start, end in scenes.detect(path):
            frames = scenes.extract_frames(path, start, end, count=3)
            label = llm.label_scene(frames, key=f"{path.name}:{start:.2f}")
            rows.append({
                "campaign_id": campaign_id,
                "source_file": path.name,
                "start_s": round(start, 2),
                "end_s": round(end, 2),
                "type": label["type"],
                "energy": label["energy"],
                "description": label["description"],
                # regulă provizorie: scenele cu cea mai multă energie merg la artist, restul în kit
                "destination": "artist" if label["energy"] >= 4 else "kit",
            })

    # O analiză nouă înlocuiește scenele vechi ale campaniei (inclusiv cele fictive din seed).
    db.table("scenes").delete().eq("campaign_id", campaign_id).execute()
    if rows:
        db.table("scenes").insert(rows).execute()
    print(f"   {len(rows)} scene din {len(files)} fișiere")
