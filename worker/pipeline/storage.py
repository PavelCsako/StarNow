"""Urcarea fișierelor în Supabase Storage (bucket-urile clips și kits)."""

from pathlib import Path

CONTENT_TYPES = {".mp4": "video/mp4", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".json": "application/json",
                 ".jpg": "image/jpeg"}
MAX_BYTES = 50 * 1024 * 1024  # limita pe fișier din bucket-uri (supabase/schema.sql)


def upload(db, bucket: str, local: Path, remote: str) -> str:
    """Urcă `local` la `bucket/remote` (suprascrie). Returnează calea cu bucket, ca în tabele."""
    local = Path(local)
    size = local.stat().st_size
    if size > MAX_BYTES:
        raise ValueError(f"{local.name} are {size / 1e6:.0f} MB, peste limita de 50 MB din Storage")
    db.storage.from_(bucket).upload(
        path=remote,
        file=local.read_bytes(),
        file_options={"content-type": CONTENT_TYPES.get(local.suffix.lower(), "application/octet-stream"), "upsert": "true"},
    )
    return f"{bucket}/{remote}"
