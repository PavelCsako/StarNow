"""Worker StarNow: ia joburile din tabela `jobs` și le rulează.

Pornire:
    python main.py                        # bucla: verifică joburile la 5 secunde
    python main.py --once                 # rulează ce e în coadă și se oprește
    python main.py --enqueue analyze render   # adaugă joburi pentru campania demo (fără SQL Editor)
    python main.py --local                # fără Supabase: analiză + clipuri + kit pe input/test/ (filmări fictive)
    python main.py --download-whisper     # descarcă modelul Whisper dinainte, cu bară de progres
    python make_test_media.py             # filmări și piesă fictive, pentru teste

Contractul (plan/hackathon.md → „Contractele dintre părți”):
- aplicația web adaugă un rând în `jobs` (type = analyze | render, status = queued)
- worker-ul îl trece pe running, apoi pe done sau failed, și scrie rezultatele în `scenes`, `clips` și Storage
"""

import argparse
import json
import shutil
import sys
import time
import traceback
import uuid
from datetime import date, datetime, timedelta, timezone

from pipeline import analyze, config, lyrics, render

DEMO_CAMPAIGN = "00000000-0000-0000-0000-0000000000c1"
TEST_CAMPAIGN = "test"  # filmările fictive din make_test_media.py
HANDLERS = {"analyze": analyze.run, "render": render.run}
TABLES = ["artists", "campaigns", "snippets", "scenes", "clips", "jobs"]


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def next_job(db):
    rows = (
        db.table("jobs")
        .select("*")
        .eq("status", "queued")
        .order("created_at")
        .limit(1)
        .execute()
        .data
    )
    return rows[0] if rows else None


def set_job(db, job_id: str, **fields) -> None:
    db.table("jobs").update(fields).eq("id", job_id).execute()


def run_job(db, job) -> bool:
    print(f"-> job {job['id']} ({job['type']})")
    started = time.time()
    set_job(db, job["id"], status="running", started_at=now())
    try:
        handler = HANDLERS.get(job["type"])
        if handler is None:
            raise ValueError(f"Tip de job necunoscut: {job['type']}")
        after = handler(db, job)
        set_job(db, job["id"], status="done", finished_at=now())
        print(f"   gata în {time.time() - started:.0f} s: {job['id']}")
        if callable(after):  # ce nu trebuie să întârzie notificarea (ex. kitul pentru fan page-uri)
            try:
                after()
            except Exception:
                traceback.print_exc()
        return True
    except Exception as exc:  # eroarea ajunge în tabelă, ca s-o vadă și aplicația web
        traceback.print_exc()
        set_job(db, job["id"], status="failed", error=str(exc)[:2000], finished_at=now())
        return False


def connect():
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_KEY:
        sys.exit("Completează SUPABASE_URL și SUPABASE_SERVICE_KEY în worker/.env (vezi .env.example).")
    from supabase import create_client

    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_KEY)


def loop(db, once: bool = False) -> None:
    print(f"Worker pornit. Verific joburile la {config.POLL_SECONDS} s. LLM: {config.LLM_PROVIDER}. "
          f"Filmările: {config.INPUT_DIR}")
    while True:
        job = next_job(db)
        if job is not None:
            run_job(db, job)
            continue
        if once:
            return
        time.sleep(config.POLL_SECONDS)


def enqueue(db, campaign_id: str, types: list[str], max_clips: int) -> None:
    """Adaugă joburi în coadă din Python (n-avem acces la SQL Editor). Rulează-le apoi cu `python main.py`."""
    for job_type in types:
        if job_type not in HANDLERS:
            sys.exit(f"Tip de job necunoscut: {job_type} (merg: {', '.join(HANDLERS)})")
        payload = {"max_clips": max_clips} if job_type == "render" else {}
        row = db.table("jobs").insert({"campaign_id": campaign_id, "type": job_type, "payload": payload}).execute().data[0]
        print(f"Job adăugat: {job_type} · {row['id']}")


def local(campaign_id: str, max_clips: int) -> None:
    """Totul local: baza de date în output/local/db.json, „Storage” în output/local/storage/."""
    from pipeline.localdb import LocalDB

    info_file = config.INPUT_DIR / campaign_id / "campaign.json"
    if not info_file.exists():
        sys.exit(f"Lipsește {info_file}. Rulează întâi: python make_test_media.py")
    info = json.loads(info_file.read_text(encoding="utf-8"))
    db = LocalDB(config.OUTPUT_DIR / "local")
    for table in TABLES:
        db.tables[table] = []
    shutil.rmtree(db.folder / "storage", ignore_errors=True)  # o rulare locală nouă pornește de la zero

    artist_id = str(uuid.uuid4())
    db.table("artists").insert({"id": artist_id, "name": info["artist"]}).execute()
    db.table("campaigns").insert({
        "id": campaign_id, "artist_id": artist_id, "song_title": info["song_title"], "song_path": info.get("song_path"),
        "lyrics": info.get("lyrics"), "release_date": info.get("release_date") or str(date.today() + timedelta(days=5)),
        "days_before": info.get("days_before", 10), "days_after": info.get("days_after", 10),
    }).execute()
    if info.get("snippets"):
        db.table("snippets").insert([{**s, "campaign_id": campaign_id} for s in info["snippets"]]).execute()

    for job_type, payload in (("analyze", {}), ("render", {"max_clips": max_clips})):
        job = db.table("jobs").insert({"campaign_id": campaign_id, "type": job_type, "status": "queued",
                                       "payload": payload}).execute().data[0]
        if not run_job(db, job):
            sys.exit(1)

    print("\nRezultat:")
    for clip in db.table("clips").select("*").eq("campaign_id", campaign_id).execute().data:
        print(f"  {clip['kind']:<9} {clip['phase']:<7} {float(clip['duration_s']):5.1f} s  scor {clip['potential_score']:>3}  "
              f"{clip['scheduled_at'][:16] if clip.get('scheduled_at') else ''}  {clip['hooks'][0] if clip['hooks'] else ''}")
    kit = [s for s in db.table("scenes").select("*").eq("campaign_id", campaign_id).execute().data if s["destination"] == "kit"]
    print(f"\nClipurile: {config.OUTPUT_DIR / campaign_id / 'clips'}")
    print(f"Kitul ({len(kit)} scene + snippet): {config.OUTPUT_DIR / campaign_id / 'kit'}")
    print(f"„Storage” și baza de date locală: {config.OUTPUT_DIR / 'local'}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Worker-ul video StarNow")
    parser.add_argument("--once", action="store_true", help="rulează joburile din coadă și se oprește")
    parser.add_argument("--local", nargs="?", const=TEST_CAMPAIGN, metavar="CAMPANIE",
                        help="fără Supabase, pe input/<campanie>/campaign.json (implicit: input/test/)")
    parser.add_argument("--enqueue", nargs="+", metavar="TIP", help="adaugă joburi: analyze, render")
    parser.add_argument("--campaign", default=DEMO_CAMPAIGN, help="campania pentru --enqueue")
    parser.add_argument("--max-clips", type=int, default=6)
    parser.add_argument("--download-whisper", action="store_true",
                        help="descarcă modelul Whisper dinainte, cu bară de progres, și se oprește")
    args = parser.parse_args()
    if args.download_whisper:
        lyrics.download_model()
    elif args.local:
        local(args.local, args.max_clips)
    elif args.enqueue:
        enqueue(connect(), args.campaign, args.enqueue, args.max_clips)
    else:
        loop(connect(), once=args.once)


if __name__ == "__main__":
    main()
