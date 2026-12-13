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

Cine primește reel-ul (`clips.audience`), hotărât din plan (planner.plan_clips):
- contul artistului (`artist_clips`): câte unul din fiecare tip (lip-sync, POV, teaser, challenge, countdown,
  behind the scenes), montaj lustruit (curat, versuri pop, cinematic), durate 15–30 s, hook-ul principal;
- fan page-urile: variantele în plus, bucle scurte de 7–11 s pe alt snippet, cu alt hook și efecte puternice
  (drop, explozii, glitch, dream, pe beat, velocity).
Un reel de artist care pică o verificare trece la fan page-uri. Clipurile apar în aplicație pe rând.
Kitul (scenele brute pentru fan page-uri) se face DUPĂ ce jobul e marcat gata, ca notificarea să vină repede.

Payload (opțional): {"max_clips": 8, "artist_clips": 4, "kinds": ["teaser", "lipsync"], "kit": true}
"""

import json
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed

from . import analyze, beats, checks, config, editor, effects, kits, llm, lyrics, media, planner, storage

# Câte clipuri merg pe contul artistului; restul merg la fan page-uri
ARTIST_CLIPS = 4
MAX_CLIPS = 8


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


def _face_ratio(plan: dict, hints: dict) -> float | None:
    """Cât din clip se vede fața artistului (din analiza scenelor)."""
    if not hints:
        return None
    total = sum(seg["dur"] for seg in plan["segments"]) or 1.0
    seen = sum(seg["dur"] for seg in plan["segments"]
               if hints.get(f"{seg['scene']['source_file']}@{float(seg['scene']['start_s']):.2f}") is not None)
    return seen / total


def _insert_clip(db, row: dict) -> None:
    """Scrie clipul. Dacă baza n-are încă coloana `audience`, îl scrie fără ea (publicul rămâne în `checks`)."""
    try:
        db.table("clips").insert(row).execute()
    except Exception as e:
        if "audience" not in str(e):
            raise
        db.table("clips").insert({k: v for k, v in row.items() if k != "audience"}).execute()


def _update_audience(db, clip_id: str, audience: str, verificari: dict) -> None:
    try:
        db.table("clips").update({"audience": audience, "checks": verificari}).eq("id", clip_id).execute()
    except Exception as e:
        if "audience" not in str(e):
            raise
        db.table("clips").update({"checks": verificari}).eq("id", clip_id).execute()


def _audience_reason(plan: dict, style: str, audience: str, has_problems: bool) -> str:
    if audience == "artist":
        return "Montaj lustruit, câte unul din fiecare tip, durată potrivită pentru contul oficial"
    if has_problems and plan.get("role") == "artist":
        return "Are o problemă la verificări, așa că merge la fan page-uri, nu pe contul oficial"
    return f"Variantă scurtă, bună de reluat, cu efecte ({effects.LABEL.get(style, style)}) pentru fan page-uri"


def run(db, job):
    campaign_id = job["campaign_id"]
    payload = job.get("payload") or {}
    max_clips = int(payload.get("max_clips", MAX_CLIPS))
    artist_n = int(payload.get("artist_clips", ARTIST_CLIPS))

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
                               max_clips=max_clips, kinds=payload.get("kinds"), artist_count=artist_n)
    if not plans:
        raise ValueError("Nu pot face niciun clip din scenele analizate (verifică piesa și filmările).")
    planner.schedule(plans, campaign.get("release_date"), campaign.get("days_before") or 10, campaign.get("days_after") or 10)

    effects.assign_styles(plans)
    # Se înlocuiesc doar reel-urile făcute de montajele anterioare (au `checks.stil`). Clipurile demo și cele
    # din care vin statisticile și istoricul campaniei rămân neatinse.
    old = [c for c in db.table("clips").select("id,file_song,file_nosong,checks").eq("campaign_id", campaign_id).execute().data
           if isinstance(c.get("checks"), dict) and c["checks"].get("stil")]

    work = config.OUTPUT_DIR / campaign_id / "clips"
    hints = _face_hints(campaign_id)
    rows = []
    # Textele întâi (rapid), apoi montajele în paralel: câte RENDER_PARALLEL procese FFmpeg deodată.
    # Fiecare clip intră în aplicație imediat ce e gata, în ordinea în care se termină.
    jobs = []
    for plan in plans:
        clip_id = str(uuid.uuid4())
        main_id = planner.main_scene_id(plan)
        main_scene = next((s for s in scene_rows if s["id"] == main_id), None)
        window = lyrics.words_between(song_words, plan["song_start"], plan["song_start"] + plan["length"]) \
            if plan["audio"] == "song" else []
        texts = llm.write_texts(main_scene, plan["snippet"], artist, title, kind=plan["kind"], phase=plan["phase"],
                                release_date=campaign.get("release_date"),
                                lyrics_line=" ".join(w["w"] for w in window[:12]) or None)
        hooks = texts["hooks"] or []
        hook = hooks[plan.get("variant", 0) % len(hooks)] if hooks else None  # variantele iau alt hook
        jobs.append((plan, clip_id, main_id, texts, hook))

    def make(item):
        plan, clip_id, main_id, texts, hook = item
        info = editor.render_clip(
            plan, folder, song, work, clip_id, hook=hook,
            title=f"{artist} — {title}" if config.TITLE_ON_VIDEO else None, song_words=song_words,
            meta_comment=f"StarNow · {artist} — {title} · editat cu AI · clip {clip_id}", face_hints=hints,
            style=plan["style"], beat_list=beat_list,
        )
        if plan["audio"] == "song" and beat_list:
            end_t = plan["song_start"] + plan["length"]
            info["ends_on_beat"] = min(abs(b - end_t) for b in beat_list) <= 0.12
        verificari = checks.lista_reguli(info["song"], info["nosong"], plan["kind"], info, plan["audio"],
                                         plan["lipsync_ratio"], texts["caption"])
        scor, motive = checks.scor_viral(plan, info, verificari["probleme"], _energy(plan), _face_ratio(plan, hints),
                                         effects.POLISH.get(info["style"], 0))
        verificari.update({"stil": info["style"], "efecte": info["effects"], "motive": motive})
        return info, verificari, scor, motive, media.duration(info["song"])

    rows = []
    later_uploads: list = []
    _progress(db, job, f"montaj: 0/{len(jobs)} clipuri")
    with ThreadPoolExecutor(max_workers=max(1, config.RENDER_PARALLEL)) as pool:
        # cele mai lungi / mai grele montaje pornesc primele, ca ultimul clip să nu țină pe loc tot jobul
        heavy = {"cinematic": 1.4, "dream": 1.4, "drop": 1.2, "boom": 1.2}
        by_cost = sorted(jobs, key=lambda it: -it[0]["length"] * heavy.get(it[0]["style"], 1.0))
        futures = {pool.submit(make, item): item for item in by_cost}
        for fut in as_completed(futures):
            plan, clip_id, main_id, texts, hook = futures[fut]
            info, verificari, scor, motive, durata = fut.result()
            # acum doar varianta cu piesa; cea fără piesă urcă după notificare (vezi `later`)
            file_song = storage.upload(db, "clips", info["song"], f"{campaign_id}/{clip_id}_song.mp4")
            file_nosong = f"clips/{campaign_id}/{clip_id}_nosong.mp4"
            later_uploads.append((info["nosong"], f"{campaign_id}/{clip_id}_nosong.mp4"))

            audience = plan.get("role", "artist")
            if audience == "artist" and verificari["probleme"]:
                audience = "fan"  # pe contul artistului merg doar reel-urile fără probleme
            verificari["audience"] = audience
            verificari["motiv_public"] = _audience_reason(plan, info["style"], audience, bool(verificari["probleme"]))
            row = {
                "id": clip_id,
                "campaign_id": campaign_id,
                "scene_id": main_id,
                "snippet_id": plan["snippet"]["id"] if plan["snippet"] else None,
                "kind": plan["kind"],
                "phase": plan["phase"],
                "file_song": file_song,
                "file_nosong": file_nosong,
                "duration_s": round(durata, 2),
                "caption": texts["caption"],
                "hashtags": texts["hashtags"][:5],
                "hooks": texts["hooks"],
                "status": "draft",
                "potential_score": scor,
                "checks": verificari,
                "scheduled_at": plan.get("scheduled_at"),
                "audience": audience,
            }
            _insert_clip(db, row)  # clipul apare în aplicație imediat, nu abia la final
            row["_plan"] = plan
            rows.append(row)
            _progress(db, job, f"montaj: {len(rows)}/{len(jobs)} clipuri · ultimul: {plan['kind']} · {effects.LABEL[info['style']]}")
            lip = f", lip-sync {round(plan['lipsync_ratio'] * 100)}%" if plan["lipsync_ratio"] is not None else ""
            print(f"   clip {plan['kind']:<9} {info['style']:<9} {plan['length']:5.1f} s · {len(plan['segments'])} cadre{lip} · "
                  f"{len(verificari['probleme'])} probleme · scor {scor} · {', '.join(motive[:2])}")

    used = set()
    for r in rows:
        if r["audience"] == "artist":
            used.update(seg["scene"]["id"] for seg in r["_plan"]["segments"])
    n_artist = sum(1 for r in rows if r["audience"] == "artist")
    print(f"   {n_artist} clipuri pentru artist, {len(rows) - n_artist} pentru fan page-uri")

    storage.remove(db, [f for c in old for f in (c.get("file_song"), c.get("file_nosong")) if f and f.startswith("clips/")])
    if old:
        db.table("clips").delete().in_("id", [c["id"] for c in old]).execute()

    kits.set_destinations(db, campaign_id, used)
    _progress(db, job, f"gata: {len(rows)} clipuri · {n_artist} pentru artist, {len(rows) - n_artist} pentru fan page-uri")
    def later():
        # main.run_job o rulează după ce jobul e marcat gata: notificarea nu așteaptă variantele fără piesă și kitul
        for local, remote in later_uploads:
            storage.upload(db, "clips", local, remote)
        if payload.get("kit", True):
            kits.build(db, campaign, artist, scene_rows, used, folder, song, snippets, hints)

    return later
