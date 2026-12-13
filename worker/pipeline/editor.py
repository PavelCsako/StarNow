"""Montajul cu FFmpeg: din planul unui clip (planner.py) face fișierele 9:16.

Un singur encode pe clip:
- fiecare bucată din montaj: crop 9:16 (pe față, pe centru sau cu fundal blurat), 30 fps
- bucățile se lipesc (concat), apoi se scriu textele (ASS: hook, titlu, karaoke, „Editat cu AI”)
- sunetul: piesa de la secunda snippetului (cu fade și loudnorm) sau sunetul original (bts, bloopers)
Varianta `_nosong` se face din varianta `_song` fără re-encodare (doar scoatem sunetul).
"""

import json
import shutil
import threading
from pathlib import Path

from . import config, effects, lyrics, media, scenes as scenes_mod, subtitles

_face_cache: dict | None = None
_face_lock = threading.Lock()


def _face_cache_file() -> Path:
    return config.OUTPUT_DIR / "cache" / "faces.json"


UNKNOWN = "necunoscut"
# H.264 1080×1920 la 30 fps. Plafonul de 6 Mbit/s ține și un clip de 45 s sub limita de 50 MB din Storage.
VIDEO_ARGS = ["-c:v", "libx264", "-preset", "superfast", "-crf", "20", "-maxrate", "6M", "-bufsize", "12M",
              "-r", str(config.FPS), "-pix_fmt", "yuv420p",
              "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]


def face_x(src: Path, start: float, dur: float) -> float | None:
    """Poziția feței pe orizontală (0–1) în bucata [start, start + dur], cu cache pe disc."""
    global _face_cache
    with _face_lock:  # clipurile se randează în paralel (render.py): un singur fir citește și scrie cache-ul
        if _face_cache is None:
            f = _face_cache_file()
            _face_cache = json.loads(f.read_text()) if f.exists() else {}
        key = f"{Path(src).name}|{Path(src).stat().st_mtime:.0f}|{start:.2f}|{dur:.2f}"
        if key not in _face_cache:
            frames_dir = config.OUTPUT_DIR / "cache" / "frames" / key.replace("|", "_").replace(" ", "_")
            frames = scenes_mod.extract_frames(src, start, start + dur, count=3, folder=frames_dir)
            _face_cache[key] = scenes_mod.analyze_frames(frames).get("face_x")
            _face_cache_file().parent.mkdir(parents=True, exist_ok=True)
            _face_cache_file().write_text(json.dumps(_face_cache))
        return _face_cache[key]


_hdr_warned = False


def _sdr(src: Path) -> str:
    """Filmările HDR (iPhone: HLG) devin SDR, altfel culorile ies spălate. Se aplică după micșorare, ca să fie rapid."""
    global _hdr_warned
    transfer = media.hdr_transfer(src)
    if transfer is None:
        return ""
    if not (media.has_filter("zscale") and media.has_filter("tonemap")):
        if not _hdr_warned:
            print("   (filmare HDR, dar FFmpeg n-are zscale/tonemap: culorile pot ieși spălate; filmați cu HDR oprit)")
            _hdr_warned = True
        return ""
    return (f",zscale=tin={transfer}:pin=bt2020:min=bt2020nc:t=linear:npl=100,format=gbrpf32le,"
            "zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p")


def crop_filter(src: Path, start: float, dur: float, label: str, mode: str | None = None,
                face=UNKNOWN) -> tuple[str, str]:
    """Lanțul de filtre care face din cadrul sursei un cadru 1080×1920. Returnează (filtru, modul folosit)."""
    chain, used = _crop_chain(src, start, dur, label, mode, face)
    return chain + _sdr(src), used


def _crop_chain(src: Path, start: float, dur: float, label: str, mode: str | None, face) -> tuple[str, str]:
    mode = (mode or config.CROP_MODE).lower()
    w, h = media.video_size(src)
    W, H = config.WIDTH, config.HEIGHT
    if w / h <= 0.62:  # sursa e deja verticală: doar o aducem la 1080×1920
        return f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}", "vertical"
    if mode == "blur":
        return (
            f"split=2[{label}bg][{label}fg];"
            f"[{label}bg]scale={W // 4}:{H // 4}:force_original_aspect_ratio=increase,crop={W // 4}:{H // 4},"
            f"boxblur=10:2,scale={W}:{H}[{label}bgs];"
            f"[{label}fg]scale={W}:-2[{label}fgs];"
            f"[{label}bgs][{label}fgs]overlay=(W-w)/2:(H-h)/2"
        ), "blur"
    cw = int(h * 9 / 16) // 2 * 2
    fx = None
    if mode in {"auto", "face"}:  # `face` vine din analiză; dacă lipsește, căutăm fața acum
        fx = face_x(src, start, dur) if face == UNKNOWN else face
    used = "face" if fx is not None else "center"
    center = (fx if fx is not None else 0.5) * w
    x = int(max(0, min(w - cw, center - cw / 2))) // 2 * 2
    return f"crop={cw}:{h}:{x}:0,scale={W}:{H}:flags=lanczos", used


def _lyrics_line(words: list[dict]) -> str | None:
    return " ".join(w["w"] for w in words[:12]) if words else None


def render_clip(plan: dict, folder: Path, song: Path | None, work_dir: Path, clip_id: str, hook: str | None,
                title: str | None, song_words: list[dict], meta_comment: str, face_hints: dict | None = None,
                style: str = "curat", beat_list: list[float] | None = None) -> dict:
    """Randează clipul. Returnează căile celor două variante și ce s-a pus pe clip (pentru verificări).

    `style` vine din effects.py (curat, pop, beat, glitch, boom, velocity, natural).
    """
    work_dir.mkdir(parents=True, exist_ok=True)
    out_song = work_dir / f"{clip_id}_song.mp4"
    out_nosong = work_dir / f"{clip_id}_nosong.mp4"
    length = float(plan["length"])
    segments = plan["segments"]
    face_hints = face_hints or {}

    # ── textele de pe clip ──
    clip_lyrics, speech = [], []
    if plan["audio"] == "song":
        clip_lyrics = lyrics.words_between(song_words, plan["song_start"], plan["song_start"] + length)
    else:
        offset = 0.0
        for seg in segments:
            src = folder / seg["scene"]["source_file"]
            for w in lyrics.transcribe_words(src, seg["src_start"], seg["dur"]):
                if w["start"] < seg["dur"]:
                    speech.append({"w": w["w"], "start": w["start"] + offset, "end": min(w["end"], seg["dur"]) + offset})
            offset += seg["dur"]
    # ── stilul: efectele pe beat și exploziile (effects.py) ──
    beats_rel = effects.relative_beats(beat_list or [], plan.get("song_start"), length) if plan["audio"] == "song" else []
    cuts, acc = [], 0.0
    for seg in segments[:-1]:
        acc += seg["dur"]
        cuts.append(round(acc, 3))
    if plan["audio"] != "song" and style not in effects.ORIGINAL_STYLES:
        style = "vhs"
    fx_graph, fx_info = effects.video_graph(style, beats_rel, cuts, length)
    impacts = []
    for at in fx_info["bursts"]:  # la fiecare explozie, cuvântul cântat atunci (sau cel mai apropiat după)
        word = next((w["w"] for w in clip_lyrics if w["end"] >= at - 0.05), None)
        if word and len(word) >= 2:
            impacts.append((at, word))

    ass = work_dir / f"{clip_id}.ass"
    has_text = subtitles.build(ass, length, hook=hook, title=title, lyrics_words=clip_lyrics, speech_words=speech,
                               lyric_style=effects.LYRICS.get(fx_info["style"], "karaoke"), impacts=impacts,
                               extras=fx_info.get("ass"))

    # ── comanda FFmpeg ──
    cmd = [media.FFMPEG, "-y", "-loglevel", "error", "-nostdin"]
    filters, crops, audio_labels = [], [], []
    n = len(segments)
    # Tranzițiile (xfade) pe tăieturi: fiecare cadru, în afară de ultimul, ține cu `tr` secunde mai mult,
    # iar tranziția începe exact pe tăietură, deci durata totală și sincronizarea cu piesa rămân aceleași.
    tr_name, tr = effects.transition(fx_info["style"], 0)
    if n > 1 and tr_name:
        tr = min(tr, min(seg["dur"] for seg in segments) / 3)
    if n < 2 or not tr_name or tr < 0.08:
        tr = 0.0
    for i, seg in enumerate(segments):
        src = folder / seg["scene"]["source_file"]
        cmd += ["-ss", f"{seg['src_start']:.3f}", "-t", f"{seg['dur'] + tr + 0.5:.3f}", "-i", str(src)]
    for i, seg in enumerate(segments):
        src = folder / seg["scene"]["source_file"]
        face = face_hints.get(f"{seg['scene']['source_file']}@{float(seg['scene']['start_s']):.2f}", UNKNOWN)
        chain, used = crop_filter(src, seg["src_start"], seg["dur"], f"s{i}", face=face)
        crops.append(used)
        filters.append(
            f"[{i}:v]{chain},fps={config.FPS},setsar=1,tpad=stop_mode=clone:stop_duration=1,"
            f"trim=duration={seg['dur'] + (tr if i < n - 1 else 0):.3f},setpts=PTS-STARTPTS,format=yuv420p[v{i}]"
        )
    if tr:
        current, offset = "v0", 0.0
        for i in range(1, n):
            offset += segments[i - 1]["dur"]
            name, _ = effects.transition(fx_info["style"], i - 1)
            nxt = "vc" if i == n - 1 else f"x{i}"
            filters.append(f"[{current}][v{i}]xfade=transition={name}:duration={tr:.3f}:offset={offset:.3f}[{nxt}]")
            current = nxt
        fx_info["effects"] = fx_info["effects"] + ["tranziții între cadre"]
    else:
        filters.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[vc]")
    filters += fx_graph
    filters.append(f"[vfx]subtitles={ass.name}[vout]" if has_text else "[vfx]null[vout]")

    fade_out = max(0.0, length - 0.5)
    if plan["audio"] == "song":
        if song is None:
            raise FileNotFoundError("Clipul are nevoie de piesă, dar campania n-are song_path")
        cmd += ["-ss", f"{plan['song_start']:.3f}", "-t", f"{length + 0.5:.3f}", "-i", str(song)]
        filters.append(
            f"[{n}:a]atrim=duration={length:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,"
            f"afade=t=out:st={fade_out:.3f}:d=0.5,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]"
        )
    else:
        extra = n
        for i, seg in enumerate(segments):
            src = folder / seg["scene"]["source_file"]
            if media.has_audio(src):
                src_label = f"{i}:a"
            else:  # filmare fără sunet: liniște, ca lipirea să meargă
                cmd += ["-f", "lavfi", "-t", f"{seg['dur'] + 0.5:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
                src_label = f"{extra}:a"
                extra += 1
            filters.append(
                f"[{src_label}]aresample=48000,aformat=channel_layouts=stereo,apad,"
                f"atrim=duration={seg['dur']:.3f},asetpts=PTS-STARTPTS[a{i}]"
            )
            audio_labels.append(f"[a{i}]")
        filters.append("".join(audio_labels) + f"concat=n={n}:v=0:a=1,afade=t=in:d=0.05,"
                       f"afade=t=out:st={fade_out:.3f}:d=0.5,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]")

    cmd += [
        "-filter_complex", ";".join(filters), "-map", "[vout]", "-map", "[aout]", "-t", f"{length:.3f}",
        *VIDEO_ARGS, "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-metadata", f"comment={meta_comment}", "-movflags", "+faststart", out_song.name,
    ]
    media.run(cmd, cwd=work_dir)  # cwd = folderul cu .ass, ca filtrul subtitles să nu aibă căi cu „C:\”

    if plan["audio"] == "song":  # fără piesă: fanii și contul oficial pun sunetul oficial din aplicație
        media.run([media.FFMPEG, "-y", "-loglevel", "error", "-i", out_song.name, "-map", "0:v", "-c", "copy",
                   "-an", "-metadata", f"comment={meta_comment}", "-movflags", "+faststart", out_nosong.name], cwd=work_dir)
    else:  # behind the scenes și bloopers păstrează sunetul original în ambele variante
        shutil.copyfile(out_song, out_nosong)

    return {
        "song": out_song,
        "nosong": out_nosong,
        "hook": bool(hook),
        "title": bool(title),
        "lyrics": bool(clip_lyrics),
        "lyrics_line": _lyrics_line(clip_lyrics),
        "speech": bool(speech),
        "ai_label": config.AI_LABEL_ON_VIDEO,
        "crops": crops,
        "style": fx_info["style"],
        "effects": fx_info["effects"],
        "bursts": len(fx_info["bursts"]),
        "beats": len(beats_rel),
        "cuts": len(cuts),
    }


def render_plain(src: Path, start: float, dur: float, out: Path, keep_audio: bool, meta_comment: str,
                 face=UNKNOWN) -> Path:
    """Material pentru kit: crop 9:16 fără texte, cu sunetul original sau fără sunet."""
    out.parent.mkdir(parents=True, exist_ok=True)
    chain, _ = crop_filter(src, start, dur, "k", face=face)
    cmd = [media.FFMPEG, "-y", "-loglevel", "error", "-nostdin", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(src),
           "-filter_complex", f"[0:v]{chain},fps={config.FPS},setsar=1,format=yuv420p[v]", "-map", "[v]"]
    if keep_audio and media.has_audio(src):
        cmd += ["-map", "0:a:0", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-c:a", "aac", "-b:a", "192k"]
    else:
        cmd += ["-an"]
    cmd += [*VIDEO_ARGS, "-metadata", f"comment={meta_comment}", "-movflags", "+faststart", str(out)]
    media.run(cmd)
    return out


def render_snippet(song: Path, start: float, dur: float, out: Path, meta_comment: str) -> Path:
    """Snippetul pentru kit (doar audio): MP3 dacă fișierul e .mp3, altfel AAC. Cu fade la capete."""
    out.parent.mkdir(parents=True, exist_ok=True)
    codec = ["-c:a", "libmp3lame", "-b:a", "192k"] if out.suffix.lower() == ".mp3" else ["-c:a", "aac", "-b:a", "192k"]
    media.run([media.FFMPEG, "-y", "-loglevel", "error", "-nostdin", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(song),
               "-vn", "-af", f"afade=t=in:d=0.3,afade=t=out:st={max(0.0, dur - 0.8):.3f}:d=0.8,"
               "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100", *codec, "-metadata", f"comment={meta_comment}", str(out)])
    return out
