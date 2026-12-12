"""Pune datele reale ale piesei în Supabase (fără SQL Editor): versurile și secundele snippeturilor.

    python set_song.py --show
    python set_song.py --demo      # materialul fictiv de test devine materialul campaniei demo (fără filmare)
    python set_song.py --lyrics versuri.txt --snippets "verse=0:15-0:30 chorus=0:45-1:00 hook=1:02-1:10 drop=2:00-2:08"
    python set_song.py --title "Titlul piesei" --song piesa.mp3 --release 2026-12-19

Versurile pot avea timpi (LRC, recomandat: „[00:45.00] Primul vers din refren”) sau pot fi text simplu,
iar atunci timpii vin de la faster-whisper. Snippeturile date aici le înlocuiesc pe cele vechi ale campaniei.
Folosește cheia din worker/.env. Schimbă doar date, nu schema.
"""

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

from main import DEMO_CAMPAIGN, TEST_CAMPAIGN, connect
from pipeline import config

LABELS = {"chorus": "Refren", "hook": "Hook", "verse": "Strofa", "drop": "Drop"}


def seconds(text: str) -> float:
    """„45”, „45.5”, „0:45” sau „1:02.5” → secunde."""
    parts = text.strip().split(":")
    value = 0.0
    for part in parts:
        value = value * 60 + float(part)
    return value


def parse_snippets(spec: str) -> list[dict]:
    rows = []
    for item in re.split(r"[\s,;]+", spec.strip()):
        if not item:
            continue
        kind, _, span = item.partition("=")
        start, _, end = span.partition("-")
        kind = kind.strip().lower()
        if kind not in LABELS or not end:
            sys.exit(f"Nu înțeleg „{item}”. Exemplu: chorus=0:45-1:00 (tipuri: {', '.join(LABELS)})")
        rows.append({"type": kind, "start_s": round(seconds(start), 2), "end_s": round(seconds(end), 2),
                     "label": LABELS[kind]})
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--campaign", default=DEMO_CAMPAIGN)
    parser.add_argument("--show", action="store_true", help="arată ce e acum în baza de date")
    parser.add_argument("--lyrics", type=Path, help="fișier text cu versurile (UTF-8)")
    parser.add_argument("--snippets", help='de ex. "chorus=0:45-1:00 hook=1:02-1:10"')
    parser.add_argument("--title", help="titlul piesei")
    parser.add_argument("--song", help="numele fișierului piesei din input/<campanie>/")
    parser.add_argument("--release", help="data lansării, AAAA-LL-ZZ")
    parser.add_argument("--demo", action="store_true",
                        help="copiază filmările și piesa fictive din input/test/ și pune versurile și snippeturile lor")
    args = parser.parse_args()

    db = connect()
    campaign = db.table("campaigns").select("*").eq("id", args.campaign).single().execute().data
    changes = {}
    if args.demo:
        test = config.INPUT_DIR / TEST_CAMPAIGN
        info_file = test / "campaign.json"
        if not info_file.exists():
            sys.exit("Lipsește materialul de test. Rulează întâi: python make_test_media.py")
        info = json.loads(info_file.read_text(encoding="utf-8"))
        target = config.INPUT_DIR / args.campaign
        target.mkdir(parents=True, exist_ok=True)
        song_name = campaign.get("song_path") or "piesa.mp3"
        copied = 0
        for f in test.iterdir():
            if f.suffix.lower() in config.VIDEO_EXT:
                shutil.copyfile(f, target / f.name)
                copied += 1
        shutil.copyfile(test / info["song_path"], target / song_name)
        print(f"Am copiat {copied} filmări fictive și piesa în {target}")
        changes["lyrics"] = info["lyrics"]
        changes["song_path"] = song_name
        existing = db.table("snippets").select("*").eq("campaign_id", args.campaign).execute().data
        if not args.snippets and not existing:  # snippeturile puse deja de echipă rămân neatinse
            args.snippets = " ".join(f"{s['type']}={s['start_s']}-{s['end_s']}" for s in info["snippets"])
    if args.lyrics:
        changes["lyrics"] = args.lyrics.read_text(encoding="utf-8").strip()
    if args.title:
        changes["song_title"] = args.title
    if args.song:
        changes["song_path"] = args.song
    if args.release:
        changes["release_date"] = args.release
    if changes:
        db.table("campaigns").update(changes).eq("id", args.campaign).execute()
        print(f"Campania actualizată: {', '.join(changes)}")
    if args.snippets:
        rows = parse_snippets(args.snippets)
        db.table("snippets").delete().eq("campaign_id", args.campaign).execute()
        db.table("snippets").insert([{**r, "campaign_id": args.campaign} for r in rows]).execute()
        print(f"Snippeturi: {len(rows)}")

    if args.show or not (changes or args.snippets):
        campaign = db.table("campaigns").select("*").eq("id", args.campaign).single().execute().data
        artist = db.table("artists").select("name").eq("id", campaign["artist_id"]).single().execute().data
        snippets = db.table("snippets").select("*").eq("campaign_id", args.campaign).order("start_s").execute().data
        print(f"{artist['name']} — {campaign['song_title']} · piesa: {campaign.get('song_path')} · lansare: {campaign['release_date']}")
        for s in snippets:
            print(f"  {s['type']:<6} {float(s['start_s']):7.2f} – {float(s['end_s']):7.2f} s  {s.get('label') or ''}")
        lyrics = (campaign.get("lyrics") or "").splitlines()
        print(f"Versuri: {len(lyrics)} rânduri" + (f", primul: {lyrics[0]}" if lyrics else ""))


if __name__ == "__main__":
    main()
