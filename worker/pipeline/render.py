"""Jobul `render`: face clipurile 9:16 (cu și fără piesă), le urcă în Storage și le scrie în `clips`.

Versiune minimală, ca să avem repede primul clip cap-coadă. De dezvoltat (plan/tehnic.md):
potrivirea mai bună scenă ↔ snippet, subtitrări ASS karaoke, hook-ul din primele 2 secunde,
fișierele kitului (kits/{campaign_id}/scenes/{scene_id}.mp4 și kits/{campaign_id}/snippet.mp3),
crop-ul care urmărește fața, tăieturile pe beat.
"""

import os
import subprocess
import tempfile
import uuid
from pathlib import Path

from . import checks, llm

INPUT_DIR = Path(os.getenv("INPUT_DIR", "input"))

# Tipul scenei -> (tipul clipului, faza din calendar, tipul de snippet preferat)
PLAN = {
    "dance": ("teaser", "before", "hook"),
    "closeup": ("lipsync", "release", "chorus"),
    "bts": ("bts", "before", None),
    "blooper": ("blooper", "after", None),
    "other": ("pov", "after", "verse"),
}


def cut_vertical(src: Path, start: float, length: float, out: Path,
                 song: Path | None = None, song_start: float = 0.0, keep_audio: bool = True) -> None:
    """Taie [start, start + length] din `src`, crop 9:16 pe centru, 1080x1920, H.264 + AAC.

    Cu `song`: sunetul e piesa, de la `song_start`. Fără `song`: sunetul original
    (keep_audio=True) sau deloc (keep_audio=False, pentru varianta în care fanii pun sunetul oficial).
    Sursa trebuie să fie orizontală (crop-ul taie pe lățime).
    """
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.2f}", "-t", f"{length:.2f}", "-i", str(src)]
    if song:
        cmd += ["-ss", f"{song_start:.2f}", "-t", f"{length:.2f}", "-i", str(song), "-map", "0:v:0", "-map", "1:a:0"]
    elif keep_audio:
        cmd += ["-map", "0:v:0", "-map", "0:a:0?"]
    else:
        cmd += ["-map", "0:v:0", "-an"]
    cmd += [
        "-vf", "crop=ih*9/16:ih,scale=1080:1920",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out),
    ]
    subprocess.run(cmd, check=True)


def pick_snippet(snippets: list[dict], wanted: str | None) -> dict | None:
    if wanted is None:
        return None
    return next((s for s in snippets if s["type"] == wanted), snippets[0] if snippets else None)


def upload(db, local: Path, remote: str) -> None:
    db.storage.from_("clips").upload(
        path=remote, file=local.read_bytes(), file_options={"content-type": "video/mp4", "upsert": "true"}
    )


def run(db, job) -> None:
    campaign_id = job["campaign_id"]
    max_clips = int((job.get("payload") or {}).get("max_clips", 6))

    campaign = db.table("campaigns").select("*").eq("id", campaign_id).single().execute().data
    artist = db.table("artists").select("name").eq("id", campaign["artist_id"]).single().execute().data
    snippets = db.table("snippets").select("*").eq("campaign_id", campaign_id).order("start_s").execute().data
    scene_rows = (
        db.table("scenes").select("*").eq("campaign_id", campaign_id).eq("destination", "artist")
        .order("energy", desc=True).limit(max_clips).execute().data
    )
    if not scene_rows:
        raise ValueError("Nu există scene pentru artist. Rulează întâi jobul `analyze`.")

    folder = INPUT_DIR / campaign_id
    song = folder / campaign["song_path"] if campaign.get("song_path") else None
    if song is not None and not song.exists():
        raise FileNotFoundError(f"Nu găsesc piesa: {song.resolve()}")

    out_dir = Path(tempfile.mkdtemp(prefix="starnow_clips_"))
    rows = []
    for scene in scene_rows:
        kind, phase, wanted = PLAN.get(scene.get("type") or "other", PLAN["other"])
        snippet = pick_snippet(snippets, wanted)
        minim, maxim = checks.LIMITE.get(kind, (7, 30))
        scene_len = float(scene["end_s"]) - float(scene["start_s"])
        snippet_len = float(snippet["end_s"]) - float(snippet["start_s"]) if snippet else maxim
        length = max(1.0, min(scene_len, snippet_len, maxim))

        clip_id = str(uuid.uuid4())
        src = folder / scene["source_file"]
        song_file = out_dir / f"{clip_id}_song.mp4"
        nosong_file = out_dir / f"{clip_id}_nosong.mp4"
        start = float(scene["start_s"])
        if snippet and song:
            cut_vertical(src, start, length, song_file, song=song, song_start=float(snippet["start_s"]))
            cut_vertical(src, start, length, nosong_file, keep_audio=False)
        else:  # behind the scenes și bloopers păstrează sunetul original în ambele variante
            cut_vertical(src, start, length, song_file)
            cut_vertical(src, start, length, nosong_file)

        problems = checks.verifica_clip(song_file, kind)
        texts = llm.write_texts(scene, snippet, artist["name"], campaign["song_title"])
        remote_song = f"{campaign_id}/{clip_id}_song.mp4"
        remote_nosong = f"{campaign_id}/{clip_id}_nosong.mp4"
        upload(db, song_file, remote_song)
        upload(db, nosong_file, remote_nosong)

        rows.append({
            "id": clip_id,
            "campaign_id": campaign_id,
            "scene_id": scene["id"],
            "snippet_id": snippet["id"] if snippet else None,
            "kind": kind,
            "phase": phase,
            "file_song": f"clips/{remote_song}",
            "file_nosong": f"clips/{remote_nosong}",
            "duration_s": round(length, 2),
            "caption": texts["caption"],
            "hashtags": texts["hashtags"][:5],
            "hooks": texts["hooks"],
            "status": "draft",
            "potential_score": checks.scor_potential(problems, scene.get("energy")),
            "checks": {"probleme": problems},
        })
        print(f"   clip {kind}: {length:.1f} s, {len(problems)} probleme")

    # Clipurile noi le înlocuiesc pe cele vechi ale campaniei (inclusiv cele fictive din seed).
    db.table("clips").delete().eq("campaign_id", campaign_id).execute()
    db.table("clips").insert(rows).execute()
