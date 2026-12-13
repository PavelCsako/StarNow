"""Urcarea fișierelor în Supabase Storage (bucket-urile clips și kits)."""

import threading
import time
from pathlib import Path

CONTENT_TYPES = {".mp4": "video/mp4", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".json": "application/json",
                 ".jpg": "image/jpeg"}
MAX_BYTES = 50 * 1024 * 1024  # limita pe fișier din bucket-uri (supabase/schema.sql)


_upload_lock = threading.Lock()


def upload(db, bucket: str, local: Path, remote: str) -> str:
    """Urcă `local` la `bucket/remote` (suprascrie). Returnează calea cu bucket, ca în tabele."""
    local = Path(local)
    size = local.stat().st_size
    if size > MAX_BYTES:
        raise ValueError(f"{local.name} are {size / 1e6:.0f} MB, peste limita de 50 MB din Storage")
    data = local.read_bytes()
    options = {"content-type": CONTENT_TYPES.get(local.suffix.lower(), "application/octet-stream"), "upsert": "true"}
    # Un singur upload odată (montajele rulează în paralel, dar conexiunea spre Storage nu suportă
    # mai multe fișiere deodată) și până la 3 încercări dacă rețeaua cade.
    for attempt in range(3):
        try:
            with _upload_lock:
                db.storage.from_(bucket).upload(path=remote, file=data, file_options=options)
            return f"{bucket}/{remote}"
        except Exception:
            if attempt == 2:
                raise
            time.sleep(1.5 * (attempt + 1))
    return f"{bucket}/{remote}"


def remove(db, full_paths: list[str]) -> int:
    """Șterge fișiere din Storage (căi cu bucket, ca în tabele). O eroare aici nu oprește jobul."""
    by_bucket: dict[str, list[str]] = {}
    for full in full_paths:
        if full:
            bucket, _, remote = str(full).partition("/")
            by_bucket.setdefault(bucket, []).append(remote)
    removed = 0
    for bucket, paths in by_bucket.items():
        for i in range(0, len(paths), 100):
            try:
                db.storage.from_(bucket).remove(paths[i:i + 100])
                removed += len(paths[i:i + 100])
            except Exception as exc:
                print(f"   (n-am putut șterge {len(paths[i:i + 100])} fișiere vechi din {bucket}: {exc})")
    return removed


def list_files(db, bucket: str, folder: str) -> dict[str, int]:
    """Fișierele dintr-un folder din Storage, cu mărimea lor (fără subfoldere; gol dacă nu se poate citi)."""
    try:
        items = db.storage.from_(bucket).list(folder, {"limit": 1000})
    except Exception as exc:
        print(f"   (n-am putut citi {bucket}/{folder}: {exc})")
        return {}
    files = {}
    for item in items or []:
        name, meta = item.get("name"), item.get("metadata")
        if name and meta and not name.startswith("."):  # subfolderele vin fără metadata
            files[name] = int(meta.get("size") or 0)
    return files


def list_names(db, bucket: str, folder: str) -> list[str]:
    return list(list_files(db, bucket, folder))


def download(db, full_path: str, local: Path) -> Path:
    """Descarcă `bucket/cale` din Storage în `local` (printr-un fișier temporar, ca să nu rămână fișiere pe jumătate)."""
    bucket, _, remote = full_path.partition("/")
    local = Path(local)
    local.parent.mkdir(parents=True, exist_ok=True)
    tmp = local.with_name(local.name + ".part")
    tmp.write_bytes(db.storage.from_(bucket).download(remote))
    tmp.replace(local)
    return local
