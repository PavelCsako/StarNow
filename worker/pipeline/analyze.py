"""Jobul `analyze`: împarte filmările în scene, le sincronizează cu piesa, le etichetează și le scrie în `scenes`.

Pentru fiecare scenă:
1. 3 cadre (pentru LLM) și analiza lor: fața (pentru crop), mișcarea, lumina
2. sincronizarea audio: ce secundă din piesă cântă artistul (`song_offset_s`; null = nu se aude piesa)
3. eticheta: closeup | dance | bts | blooper | other, energia 1–5, o descriere (LLM sau automată)
4. `destination` provizoriu (energie ≥ 4 → artist). Jobul `render` îl pune pe cel final:
   scenele folosite în clipurile artistului → artist, restul → kit pentru fan page-uri.

Detaliile care nu au coloană în `scenes` (poziția feței, scorul sincronizării) rămân local, în
output/{campaign_id}/analysis.json, și le folosește jobul `render`.
"""

import json
from pathlib import Path

from . import audio_sync, config, llm, scenes


def scene_key(source_file: str, start) -> str:
    return f"{source_file}@{float(start):.2f}"


def song_file(campaign: dict, folder: Path) -> Path | None:
    name = (campaign or {}).get("song_path")
    if not name:
        return None
    path = folder / name
    if not path.exists():
        raise FileNotFoundError(f"Nu găsesc piesa: {path} (campaigns.song_path = {name!r})")
    return path


def run(db, job) -> None:
    campaign_id = job["campaign_id"]
    folder = config.INPUT_DIR / campaign_id
    files = sorted(p for p in folder.glob("*") if p.suffix.lower() in config.VIDEO_EXT)
    if not files:
        raise FileNotFoundError(f"Nu găsesc filmări în {folder}")
    campaign = db.table("campaigns").select("*").eq("id", campaign_id).single().execute().data
    song = song_file(campaign, folder)
    payload = job.get("payload") or {}
    frames_dir = config.OUTPUT_DIR / campaign_id / "frames"

    rows, extras = [], {}
    for index, path in enumerate(files, start=1):
        try:  # progresul, ca aplicația să-l poată arăta (jobs.payload.progress)
            db.table("jobs").update({"payload": {**payload, "progress": f"filmarea {index}/{len(files)} · {path.name}"}}) \
                .eq("id", job["id"]).execute()
        except Exception:
            pass
        found = scenes.detect(path, min_len_s=float(payload.get("min_scene_s", 1.0)))
        print(f"   {path.name}: {len(found)} scene")
        for start, end in found:
            row = {"campaign_id": campaign_id, "source_file": path.name, "start_s": start, "end_s": end}
            audio_sync.sync_scenes([row], folder, song)
            frames = scenes.extract_frames(path, start, end, count=3, folder=frames_dir)
            hints = scenes.analyze_frames(frames)
            hints.update(duration=end - start, song_offset_s=row.get("song_offset_s"),
                         motion=scenes.motion(path, start, end))
            label = llm.label_scene(frames, key=f"{path.name}:{start:.2f}", hints=hints)
            extras[scene_key(path.name, start)] = {
                "face_x": hints["face_x"], "face_size": round(hints["face_size"], 3), "type": label["type"],
                "motion": round(hints["motion"], 4), "brightness": round(hints["brightness"], 3),
                "sync_score": row.pop("_sync_score", None),
            }
            rows.append({
                **row,
                "song_offset_s": row.get("song_offset_s"),
                "type": label["type"],
                "energy": label["energy"],
                "description": label["description"],
                "destination": "artist" if label["energy"] >= 4 else "kit",
            })

    # O analiză nouă înlocuiește scenele vechi ale campaniei (inclusiv cele fictive din seed).
    db.table("scenes").delete().eq("campaign_id", campaign_id).execute()
    if rows:
        db.table("scenes").insert(rows).execute()
    out = config.OUTPUT_DIR / campaign_id / "analysis.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(extras, indent=1), encoding="utf-8")

    synced = sum(1 for r in rows if r["song_offset_s"] is not None)
    types = {}
    for r in rows:
        types[r["type"]] = types.get(r["type"], 0) + 1
    print(f"   {len(rows)} scene din {len(files)} fișiere · {synced} sincronizate cu piesa · {types}")
