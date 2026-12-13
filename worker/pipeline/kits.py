"""Fișierele kitului pentru fan page-uri, randate o singură dată pe campanie (contractul din plan/hackathon.md).

- kits/{campaign_id}/scenes/{scene_id}.mp4: fiecare scenă cu `destination = 'kit'`, 9:16, fără texte.
  Fără muzică: piesa nu scapă înainte de lansare decât prin snippet. Behind the scenes și bloopers
  își păstrează sunetul original.
- kits/{campaign_id}/snippet.mp3: 15–30 de secunde din refren.

Combinația pentru fiecare pagină o alege aplicația la „Trimite drop” (`drop_deliveries.files`),
iar ID-ul paginii stă în `drop_deliveries.watermark_id`. ID-ul ascuns în fișiere vine după hackathon.
"""

from pathlib import Path

from . import config, editor, media, storage

SNIPPET_PREFERENCE = ["chorus", "hook", "drop", "verse"]
SNIPPET_LEN = (15.0, 30.0)
SCENE_MAX = 15.0  # o scenă din kit are cel mult 15 secunde
KIT_MAX = 12  # câte scene intră în kit


def set_destinations(db, campaign_id: str, used_ids: set) -> None:
    """Scenele din clipurile artistului → artist, restul → kit."""
    db.table("scenes").update({"destination": "kit"}).eq("campaign_id", campaign_id).execute()
    if used_ids:
        db.table("scenes").update({"destination": "artist"}).in_("id", list(used_ids)).execute()


def snippet_window(snippets: list[dict], song_len: float) -> tuple[dict | None, float, float]:
    """Refrenul (sau, dacă lipsește, hook-ul, drop-ul, strofa), adus la 15–30 de secunde."""
    snippet = next((s for t in SNIPPET_PREFERENCE for s in snippets if s.get("type") == t), None)
    if snippet is None:
        return None, 0.0, 0.0
    start = float(snippet["start_s"])
    length = min(SNIPPET_LEN[1], max(SNIPPET_LEN[0], float(snippet["end_s"]) - start))
    if song_len:
        start = max(0.0, min(start, song_len - length))
        length = min(length, song_len - start)
    return snippet, start, length


def build(db, campaign: dict, artist: str, scene_rows: list[dict], used_ids: set, folder: Path,
          song: Path | None, snippets: list[dict], face_hints: dict) -> list[str]:
    campaign_id = campaign["id"]
    out = config.OUTPUT_DIR / campaign_id / "kit"
    (out / "scenes").mkdir(parents=True, exist_ok=True)
    for old in (out / "scenes").glob("*.mp4"):
        old.unlink()
    meta = f"StarNow kit · {artist} — {campaign['song_title']}"

    paths = []
    # cele mai lungi scene nefolosite, cel mult KIT_MAX (o filmare lungă ar da sute de scene)
    kit_scenes = sorted((s for s in scene_rows if s["id"] not in used_ids),
                        key=lambda s: -(float(s["end_s"]) - float(s["start_s"])))[:KIT_MAX]
    for scene in kit_scenes:
        src = folder / scene["source_file"]
        start = float(scene["start_s"])
        dur = min(SCENE_MAX, float(scene["end_s"]) - start)
        keep_audio = scene.get("type") in {"bts", "blooper"}  # restul ar avea piesa pe fundal
        local = out / "scenes" / f"{scene['id']}.mp4"
        key = f"{scene['source_file']}@{start:.2f}"
        editor.render_plain(src, start, dur, local, keep_audio, meta, face=face_hints.get(key, editor.UNKNOWN))
        paths.append(storage.upload(db, "kits", local, f"{campaign_id}/scenes/{scene['id']}.mp4"))

    # scenele din analizele vechi (alte ID-uri) nu mai sunt în kit: le ștergem, ca Storage-ul (1 GB) să nu se umple
    current = {f"{s['id']}.mp4" for s in kit_scenes}
    stale = [n for n in storage.list_names(db, "kits", f"{campaign_id}/scenes") if n not in current]
    if stale:
        storage.remove(db, [f"kits/{campaign_id}/scenes/{n}" for n in stale])

    snippet, start, length = snippet_window(snippets, media.duration(song) if song else 0.0)
    if song is not None and snippet is not None:
        local = editor.render_snippet(song, start, length, out / "snippet.mp3", meta)
        paths.append(storage.upload(db, "kits", local, f"{campaign_id}/snippet.mp3"))
        print(f"   kit: {len(kit_scenes)} scene + snippet ({snippet['type']}, {start:.1f}–{start + length:.1f} s) în kits/{campaign_id}/")
    else:
        print(f"   kit: {len(kit_scenes)} scene în kits/{campaign_id}/ (fără snippet: lipsește piesa sau snippeturile)")
    return paths
