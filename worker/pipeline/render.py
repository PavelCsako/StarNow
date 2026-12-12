"""Jobul `render`: face clipurile 9:16 ale artistului, kitul pentru fan page-uri și le urcă în Storage.

Pașii (plan/tehnic.md → Pipeline-ul video):
1. beat-urile piesei și timpii versurilor (LRC sau faster-whisper aliniat pe versurile oficiale)
2. planul: ce clipuri, din ce scene, pe ce snippet (planner.py), plus ora din calendar
3. textele (LLM sau șabloane): descriere, hashtag-uri, 3 hook-uri
4. montajul (editor.py): crop 9:16, hook, titlu, karaoke, „Editat cu AI”, piesa sau sunetul original
5. verificările (checks.py) și scorul de potențial
6. Storage: clips/{campaign_id}/{clip_id}_song.mp4 și _nosong.mp4, apoi rândurile din `clips`
7. `scenes.destination` (folosite în clipuri → artist, restul → kit) și fișierele kitului (kits.py):
   kits/{campaign_id}/scenes/{scene_id}.mp4 și kits/{campaign_id}/snippet.mp3

Payload (opțional): {"max_clips": 6, "kinds": ["teaser", "lipsync"], "kit": true}
"""

import json
import uuid

from . import analyze, beats, checks, config, editor, kits, llm, lyrics, media, planner, storage


def _face_hints(campaign_id: str) -> dict:
    f = config.OUTPUT_DIR / campaign_id / "analysis.json"
    if not f.exists():
        return {}
    return {key: extra.get("face_x") for key, extra in json.loads(f.read_text(encoding="utf-8")).items()}


def _progress(db, job, text: str) -> None:
    """Progresul jobului în `jobs.payload.progress`, ca aplicația să-l poată arăta (ex. „clip 3/6 · lipsync”)."""
    try:
        payload = dict(job.get("payload") or {})
        payload["progress"] = text
        db.table("jobs").update({"payload": payload}).eq("id", job["id"]).execute()
    except Exception:
        pass


def _energy(plan: dict) -> float:
    total = sum(seg["dur"] for seg in plan["segments"]) or 1.0
    return sum(int(seg["scene"].get("energy") or 3) * seg["dur"] for seg in plan["segments"]) / total


def run(db, job) -> None:
    campaign_id = job["campaign_id"]
    payload = job.get("payload") or {}
    max_clips = int(payload.get("max_clips", 6))

    campaign = db.table("campaigns").select("*").eq("id", campaign_id).single().execute().data
    artist = db.table("artists").select("name").eq("id", campaign["artist_id"]).single().execute().data["name"]
    title = campaign["song_title"]
    snippets = db.table("snippets").select("*").eq("campaign_id", campaign_id).order("start_s").execute().data
    scene_rows = db.table("scenes").select("*").eq("campaign_id", campaign_id).order("start_s").execute().data
    if not scene_rows:
        raise ValueError("Nu există scene. Rulează întâi jobul `analyze`.")

    folder = config.INPUT_DIR / campaign_id
    analyze.fetch_inputs(db, campaign, folder)  # piesa, dacă a fost schimbată în aplicație între timp
    song = analyze.song_file(campaign, folder)
    song_len = media.duration(song) if song else 0.0
    beat_list = beats.beat_times(song)
    song_words = lyrics.word_timings(song, campaign.get("lyrics"))
    print(f"   piesa: {song.name if song else '—'} · {len(beat_list)} beat-uri · {len(song_words)} cuvinte cu timpi")

    plans = planner.plan_clips(scene_rows, snippets, beat_list, song_len, has_song=song is not None,
                               max_clips=max_clips, kinds=payload.get("kinds"))
    if not plans:
        raise ValueError("Nu pot face niciun clip din scenele analizate (verifică piesa și filmările).")
    planner.schedule(plans, campaign.get("release_date"), campaign.get("days_before") or 10, campaign.get("days_after") or 10)

    work = config.OUTPUT_DIR / campaign_id / "clips"
    hints = _face_hints(campaign_id)
    rows, used = [], set()
    for n, plan in enumerate(plans, start=1):
        _progress(db, job, f"clip {n}/{len(plans)} · {plan['kind']}")
        clip_id = str(uuid.uuid4())
        main_id = planner.main_scene_id(plan)
        main_scene = next((s for s in scene_rows if s["id"] == main_id), None)
        window = lyrics.words_between(song_words, plan["song_start"], plan["song_start"] + plan["length"]) \
            if plan["audio"] == "song" else []
        texts = llm.write_texts(main_scene, plan["snippet"], artist, title, kind=plan["kind"], phase=plan["phase"],
                                release_date=campaign.get("release_date"),
                                lyrics_line=" ".join(w["w"] for w in window[:12]) or None)
        info = editor.render_clip(
            plan, folder, song, work, clip_id, hook=texts["hooks"][0] if texts["hooks"] else None,
            title=f"{artist} — {title}", song_words=song_words,
            meta_comment=f"StarNow · {artist} — {title} · editat cu AI · clip {clip_id}", face_hints=hints,
        )
        verificari = checks.lista_reguli(info["song"], info["nosong"], plan["kind"], info, plan["audio"],
                                         plan["lipsync_ratio"], texts["caption"])
        file_song = storage.upload(db, "clips", info["song"], f"{campaign_id}/{clip_id}_song.mp4")
        file_nosong = storage.upload(db, "clips", info["nosong"], f"{campaign_id}/{clip_id}_nosong.mp4")
        used.update(seg["scene"]["id"] for seg in plan["segments"])

        rows.append({
            "id": clip_id,
            "campaign_id": campaign_id,
            "scene_id": main_id,
            "snippet_id": plan["snippet"]["id"] if plan["snippet"] else None,
            "kind": plan["kind"],
            "phase": plan["phase"],
            "file_song": file_song,
            "file_nosong": file_nosong,
            "duration_s": round(media.duration(info["song"]), 2),
            "caption": texts["caption"],
            "hashtags": texts["hashtags"][:5],
            "hooks": texts["hooks"],
            "status": "draft",
            "potential_score": checks.scor_potential(verificari["probleme"], _energy(plan)),
            "checks": verificari,
            "scheduled_at": plan.get("scheduled_at"),
        })
        lip = f", lip-sync {round(plan['lipsync_ratio'] * 100)}%" if plan["lipsync_ratio"] is not None else ""
        print(f"   clip {plan['kind']:<9} {plan['phase']:<7} {plan['length']:5.1f} s · {len(plan['segments'])} cadre{lip} · "
              f"{len(verificari['probleme'])} probleme · scor {rows[-1]['potential_score']}")

    # Clipurile noi le înlocuiesc pe cele vechi ale campaniei (inclusiv cele fictive din seed),
    # iar fișierele vechi se șterg din Storage, ca cele 1 GB din Supabase Free să nu se umple la fiecare randare.
    old = db.table("clips").select("id,file_song,file_nosong").eq("campaign_id", campaign_id).execute().data
    db.table("clips").delete().eq("campaign_id", campaign_id).execute()
    db.table("clips").insert(rows).execute()
    storage.remove(db, [f for c in old for f in (c.get("file_song"), c.get("file_nosong")) if f and f.startswith("clips/")])

    kits.set_destinations(db, campaign_id, used)
    if payload.get("kit", True):
        _progress(db, job, "kitul pentru fan page-uri")
        kits.build(db, campaign, artist, scene_rows, used, folder, song, snippets, hints)
    _progress(db, job, f"gata: {len(rows)} clipuri")
