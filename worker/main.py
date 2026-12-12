"""Worker StarNow: ia joburile din tabela `jobs` și le rulează.

Pornire:  python main.py

Contractul (plan/hackathon.md → „Contractele dintre părți”):
- aplicația web adaugă un rând în `jobs` (type = analyze | render, status = queued)
- worker-ul îl trece pe running, apoi pe done sau failed, și scrie rezultatele în `scenes` și `clips`
"""

import os
import time
import traceback
from datetime import datetime, timezone

from dotenv import load_dotenv
from supabase import create_client

from pipeline import analyze, render

load_dotenv()

POLL_SECONDS = 5
HANDLERS = {"analyze": analyze.run, "render": render.run}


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


def main() -> None:
    db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
    print(f"Worker pornit. Verific joburile la {POLL_SECONDS} s. LLM: {os.getenv('LLM_PROVIDER', 'mock')}")
    while True:
        job = next_job(db)
        if job is None:
            time.sleep(POLL_SECONDS)
            continue

        print(f"-> job {job['id']} ({job['type']})")
        set_job(db, job["id"], status="running", started_at=now())
        try:
            handler = HANDLERS.get(job["type"])
            if handler is None:
                raise ValueError(f"Tip de job necunoscut: {job['type']}")
            handler(db, job)
            set_job(db, job["id"], status="done", finished_at=now())
            print(f"   gata: {job['id']}")
        except Exception as exc:  # eroarea ajunge în tabelă, ca s-o vadă și aplicația web
            traceback.print_exc()
            set_job(db, job["id"], status="failed", error=str(exc)[:2000], finished_at=now())


if __name__ == "__main__":
    main()
