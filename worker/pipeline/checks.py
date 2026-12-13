"""Verificarea automată a clipurilor după regulile platformelor (plan/algoritmi.md).

`clips.checks` (jsonb) arată așa, ca aplicația să poată afișa lista:
{
  "probleme": ["durată 9.0 s, recomandat 15–30 s pentru lipsync"],   # reguli obligatorii încălcate
  "sugestii": ["Subtitrări din vorbire: fără faster-whisper"],        # recomandări, nu scad scorul
  "lista": [{"regula": "Format vertical 1080×1920, 30 fps, H.264", "ok": true,
             "detalii": "1080×1920, 30 fps, h264", "obligatoriu": true}, ...],
  "lipsync": 0.92,          # ce parte din clip are buzele sincronizate cu piesa (null la bts și bloopers)
  "loudness_lufs": -14.1
}
"""

import re
from pathlib import Path

from . import config, media

LIMITE = {
    "teaser": (7, 15),
    "countdown": (7, 15),
    "challenge": (7, 20),
    "lipsync": (15, 30),
    "pov": (15, 30),
    "bts": (20, 45),
    "blooper": (5, 30),
}
MAX_DURATA = 60  # peste un minut, clipul nu mai e „scurt” pentru Reels și For You


def _video(info: dict) -> dict:
    return next(s for s in info["streams"] if s["codec_type"] == "video")


def _fps(stream: dict) -> float:
    num, _, den = str(stream.get("avg_frame_rate") or stream.get("r_frame_rate") or "0/1").partition("/")
    return float(num) / float(den or 1) if float(den or 1) else 0.0


def verifica_clip(path: Path, kind: str, cu_sunet: bool = True) -> list[str]:
    """Problemele tehnice ale fișierului: format, durată, sunet. Listă goală = totul e în regulă."""
    info = media.probe(path)
    video = _video(info)
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    durata = float(info["format"]["duration"])
    minim, maxim = LIMITE.get(kind, (7, MAX_DURATA))

    probleme = []
    if (int(video["width"]), int(video["height"])) != (1080, 1920):
        probleme.append(f"rezoluție {video['width']}x{video['height']}, trebuie 1080x1920")
    if video.get("codec_name") != "h264":
        probleme.append(f"codec video {video.get('codec_name')}, trebuie H.264")
    if abs(_fps(video) - 30) > 0.5:
        probleme.append(f"{_fps(video):.1f} fps, trebuie 30")
    if not minim - 1.0 <= durata <= maxim + 0.3:  # o secundă toleranță: tăietura se aliniază pe beat
        probleme.append(f"durată {durata:.1f} s, recomandat {minim}–{maxim} s pentru {kind}")
    if durata > MAX_DURATA:
        probleme.append(f"durată {durata:.1f} s, peste {MAX_DURATA} s")
    if cu_sunet and not audio:
        probleme.append("lipsește pista audio")
    return probleme


def loudness(path: Path) -> float | None:
    """Loudness-ul integrat (LUFS), cu filtrul ebur128 din FFmpeg."""
    if not media.has_audio(path):
        return None
    proc = media.run([media.FFMPEG, "-hide_banner", "-nostdin", "-i", str(path), "-map", "0:a:0",
                      "-af", "ebur128=framelog=quiet", "-f", "null", "-"])
    found = re.findall(r"I:\s+(-?\d+(?:\.\d+)?) LUFS", proc.stderr or "")
    return float(found[-1]) if found else None


def lista_reguli(song_file: Path, nosong_file: Path, kind: str, info: dict, audio: str,
                 lipsync_ratio: float | None, caption: str) -> dict:
    """Lista de reguli din plan/algoritmi.md, bifată pentru clipul ăsta."""
    probe = media.probe(song_file)
    video = _video(probe)
    durata = float(probe["format"]["duration"])
    minim, maxim = LIMITE.get(kind, (7, MAX_DURATA))
    lufs = loudness(song_file)
    nosong_audio = media.has_audio(nosong_file)

    def item(regula: str, ok: bool, detalii: str = "", obligatoriu: bool = True) -> dict:
        return {"regula": regula, "ok": bool(ok), "detalii": detalii, "obligatoriu": obligatoriu}

    lista = [
        item("Format vertical 1080×1920, 30 fps, H.264",
             (int(video["width"]), int(video["height"])) == (1080, 1920) and abs(_fps(video) - 30) <= 0.5
             and video.get("codec_name") == "h264",
             f"{video['width']}×{video['height']}, {_fps(video):.0f} fps, {video.get('codec_name')}"),
        item(f"Durată potrivită pentru {kind} ({minim}–{maxim} s)", minim - 0.3 <= durata <= maxim + 0.3, f"{durata:.1f} s"),
        item("Hook în primele 2 secunde", info.get("hook"), "textul hook-ului apare de la 0 la 1,9 s"),
        *([item("Artistul și titlul apar devreme", info.get("title"), "în primele 3,6 s")] if config.TITLE_ON_VIDEO else []),
        item("Textul stă în zona sigură", True, "x 80–940, y 220–1500 (nu e acoperit de butoanele aplicației)"),
    ]
    if audio == "song":
        lista.append(item("Versuri pe ecran (karaoke, 2–3 cuvinte)", info.get("lyrics"),
                          "" if info.get("lyrics") else "lipsesc versurile cu timpi: pune versurile în campanie (LRC) sau instalează faster-whisper",
                          obligatoriu=False))
        lista.append(item("Varianta fără piesă, pentru sunetul oficial din aplicație", not nosong_audio,
                          "fișierul _nosong n-are sunet" if not nosong_audio else "fișierul _nosong are sunet"))
        if lipsync_ratio is not None:
            ok = lipsync_ratio >= 0.6 if kind == "lipsync" else True
            lista.append(item("Buzele se potrivesc cu piesa", ok, f"{round(lipsync_ratio * 100)}% din clip e din duble sincronizate"))
    else:
        lista.append(item("Sunetul original (behind the scenes)", media.has_audio(song_file), ""))
        lista.append(item("Subtitrări din vorbire", info.get("speech"),
                          "" if info.get("speech") else "fără faster-whisper sau fără vorbire clară", obligatoriu=False))
    lista.append(item("Sunet la volum normal (în jur de −14 LUFS)",
                      lufs is None or -17.5 <= lufs <= -10.5, "" if lufs is None else f"{lufs:.1f} LUFS"))
    lista.append(item("Eticheta „Editat cu AI” în descriere", "editat cu ai" in (caption or "").lower(),
                      "și pe clip" if info.get("ai_label") else "doar în descriere"))

    def text(i: dict) -> str:
        return f"{i['regula']}: {i['detalii']}" if i["detalii"] else i["regula"]

    probleme = verifica_clip(song_file, kind, cu_sunet=True)
    probleme += [text(i) for i in lista
                 if not i["ok"] and i["obligatoriu"] and not i["regula"].startswith(("Format", "Durată"))]
    return {
        "probleme": probleme,                                   # scad scorul de potențial
        "sugestii": [text(i) for i in lista if not i["ok"] and not i["obligatoriu"]],
        "lista": lista,
        "lipsync": lipsync_ratio,
        "loudness_lufs": lufs,
        "crop": info.get("crops"),
    }


def scor_viral(plan: dict, info: dict, probleme: list[str], energie: float | None, fata: float | None,
               polish: int) -> tuple[int, list[str]]:
    """Scorul de potențial (0–100) din semnalele care contează pe TikTok, Reels și Shorts, plus motivele lui.

    - hook-ul în primele 2 secunde (TikTok: mesajul principal în primele 3 s)
    - fața artistului pe ecran și lip-sync-ul
    - energia scenelor și tăieturile pe beat
    - durata: 7–15 s se văd până la capăt și se reiau (fiecare reluare e o vizualizare)
    - bucla: clipul se termină pe măsură, deci reluarea nu se simte
    - cât de curat e stilul (contul artistului vrea clipuri lustruite)
    - problemele găsite la verificări scad scorul
    """
    motive: list[tuple[float, str]] = []
    scor = 30.0
    e = energie or 3
    scor += 5 * (e - 3)
    if e >= 4:
        motive.append((5 * (e - 3), "energie mare"))
    if info.get("hook"):
        scor += 8
        motive.append((8, "hook în primele 2 secunde"))
    if info.get("lyrics"):
        scor += 6
        motive.append((6, "versuri pe ecran"))
    elif info.get("speech"):
        scor += 4
        motive.append((4, "subtitrări"))
    if fata is not None:
        scor += 12 * fata
        if fata >= 0.6:
            motive.append((12 * fata, f"fața artistului {round(fata * 100)}% din timp"))
    lip = plan.get("lipsync_ratio")
    if lip:
        scor += 10 * lip
        if lip >= 0.7:
            motive.append((10 * lip, f"lip-sync {round(lip * 100)}%"))
    durata = float(plan["length"])
    if 7 <= durata <= 15:
        scor += 10
        motive.append((10, f"{durata:.0f} s, bun de reluat"))
    elif durata <= 22:
        scor += 5
    elif durata > 30:
        scor -= 5
    taieturi = info.get("cuts") or 0
    if durata and 0.25 <= (taieturi + 1) / durata <= 0.9:
        scor += 5
        motive.append((5, "tăieturi pe beat"))
    if plan["audio"] == "song" and info.get("ends_on_beat"):
        scor += 3
        motive.append((3, "se termină pe beat, buclă curată"))
    scor += polish
    if info.get("bursts"):
        motive.append((polish + 4, "explozii pe drop"))
    scor -= 12 * len(probleme)
    motive.sort(key=lambda m: -m[0])
    return int(max(0, min(100, round(scor)))), [m[1] for m in motive[:4]]


def scor_potential(probleme: list[str], energie: float | None) -> int:
    """Scorul de potențial (0–100) din plan/algoritmi.md: energia scenei minus problemele găsite."""
    scor = 60 + 8 * (energie or 3) - 15 * len(probleme)
    return int(max(0, min(100, round(scor))))
