"""Timpii fiecărui cuvânt din versuri, pentru subtitrările karaoke.

Ordinea surselor:
1. Versuri cu timpi (format LRC), dacă le scrie cineva în `campaigns.lyrics`:
       [00:45.00] Noaptea asta e a noastră
   Cuvintele unui rând se împart egal până la rândul următor.
2. faster-whisper pe piesă (word_timestamps), aliniat pe textul OFICIAL: de la Whisper luăm doar
   timpii, textul vine din versuri (Whisper greșește cuvinte pe muzică).
3. Nimic: clipul iese fără karaoke, doar cu hook-ul și titlul.

Tot aici: transcrierea vorbirii din behind the scenes (subtitrări din vorbire).
"""

import difflib
import hashlib
import json
import re
import tempfile
import unicodedata
from pathlib import Path

from . import config, media

LRC_LINE = re.compile(r"^\s*\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]\s*(.*)$")
SECTION = re.compile(r"^\s*[\[(][^\])]*[\])]\s*$")  # [Refren], (x2) ...

_model = None
_warned = False


def normalize(word: str) -> str:
    word = unicodedata.normalize("NFKD", word.lower())
    word = "".join(c for c in word if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", word)


def _official_words(lyrics: str) -> list[str]:
    words = []
    for line in (lyrics or "").splitlines():
        line = LRC_LINE.sub(lambda m: m.group(3), line)
        if not line.strip() or SECTION.match(line):
            continue
        words += [w for w in line.split() if normalize(w)]
    return words


def _from_lrc(lyrics: str) -> list[dict]:
    lines = []
    for raw in (lyrics or "").splitlines():
        m = LRC_LINE.match(raw)
        if m:
            t = int(m.group(1)) * 60 + float(m.group(2))
            lines.append((t, [w for w in m.group(3).split() if normalize(w)]))
    lines.sort(key=lambda x: x[0])
    words = []
    for (t, ws), nxt in zip(lines, lines[1:] + [(None, [])]):
        if not ws:
            continue
        end = nxt[0] if nxt[0] is not None else t + 0.45 * len(ws)
        end = min(end, t + 0.6 * len(ws) + 0.5)  # pauzele lungi dintre rânduri nu lungesc cuvintele
        step = (end - t) / len(ws)
        words += [{"w": w, "start": round(t + i * step, 3), "end": round(t + (i + 1) * step, 3)} for i, w in enumerate(ws)]
    return words


WHISPER_OFF = {"", "off", "none", "0", "nu"}
# Fișierele pe care le ia faster-whisper din repo-ul modelului (ca faster_whisper.utils.download_model)
WHISPER_FILES = ["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"]


def whisper_off() -> bool:
    return config.WHISPER_MODEL.strip().lower() in WHISPER_OFF


def model_path() -> str:
    """Folderul local al modelului Whisper. Dacă lipsește, îl descarcă de pe Hugging Face, CU bară de progres
    (faster-whisper descarcă fără bară, iar 1,5 GB pe un Wi-Fi încet arată ca o blocare). Se reia de unde a rămas."""
    name = config.WHISPER_MODEL.strip()
    if Path(name).is_dir():  # cale către un model descărcat deja
        return name
    try:
        from faster_whisper.utils import _MODELS
        repo = _MODELS.get(name, name)
    except Exception:
        repo = name
    if "/" not in repo:
        repo = f"Systran/faster-whisper-{repo}"
    from huggingface_hub import snapshot_download

    return snapshot_download(repo, allow_patterns=WHISPER_FILES)


def download_model() -> None:
    """`python main.py --download-whisper`: descarcă modelul dinainte, cu bară de progres."""
    if whisper_off():
        print("Whisper e oprit în worker/.env (WHISPER_MODEL=off).")
        return
    print(f"Descarc modelul Whisper „{config.WHISPER_MODEL}” (medium ~1,5 GB, small ~0,5 GB). Se reia de unde a rămas.")
    print(f"Gata: {model_path()}")


def _whisper():
    global _model
    if _model is None:
        from faster_whisper import WhisperModel  # import târziu: e greu și poate lipsi

        print(f"   încarc modelul Whisper „{config.WHISPER_MODEL}” (prima dată se descarcă: medium ~1,5 GB, small ~0,5 GB)…")
        _model = WhisperModel(model_path(), device=config.WHISPER_DEVICE, compute_type=config.WHISPER_COMPUTE)
    return _model


def transcribe_words(path: Path, start: float | None = None, length: float | None = None) -> list[dict]:
    """Cuvintele recunoscute de faster-whisper, cu timpi relativi la `start`. Gol dacă Whisper lipsește."""
    key = hashlib.md5(f"{Path(path).resolve()}|{Path(path).stat().st_mtime}|{start}|{length}|{config.WHISPER_MODEL}".encode()).hexdigest()
    cache = config.OUTPUT_DIR / "cache" / f"whisper_{key}.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    global _warned
    if whisper_off():
        if not _warned:
            print("   (Whisper oprit din .env: fără subtitrări din vorbire; versurile merg cu timpi LRC)")
            _warned = True
        return []
    try:
        model = _whisper()
    except Exception as exc:  # faster-whisper nu e instalat sau modelul nu se poate încărca
        if not _warned:
            print(f"   (fără faster-whisper: {type(exc).__name__}) fără subtitrări din vorbire; versurile merg cu timpi LRC")
            _warned = True
        return []
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "audio.wav"
        cmd = [media.FFMPEG, "-y", "-loglevel", "error"]
        if start:
            cmd += ["-ss", f"{start:.3f}"]
        cmd += ["-i", str(path)]
        if length:
            cmd += ["-t", f"{length:.3f}"]
        media.run(cmd + ["-vn", "-ac", "1", "-ar", "16000", str(wav)])
        segments, _ = model.transcribe(str(wav), language=config.WHISPER_LANGUAGE or None, word_timestamps=True, vad_filter=True)
        words = [
            {"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
            for seg in segments for w in (seg.words or []) if w.word.strip()
        ]
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    return words


def _align(official: list[str], heard: list[dict]) -> list[dict]:
    """Pune timpii lui Whisper pe cuvintele oficiale; cuvintele nepotrivite primesc timpi interpolați."""
    a = [normalize(w) for w in official]
    b = [normalize(w["w"]) for w in heard]
    times: list[tuple[float, float] | None] = [None] * len(official)
    for block in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(block.size):
            h = heard[block.b + k]
            times[block.a + k] = (h["start"], h["end"])
    known = [i for i, t in enumerate(times) if t]
    if not known:
        return []
    result = []
    for i, word in enumerate(official):
        if times[i] is None:
            prev = max((k for k in known if k < i), default=None)
            nxt = min((k for k in known if k > i), default=None)
            if prev is None or nxt is None:
                continue  # înainte de primul sau după ultimul cuvânt auzit: nu ghicim
            t0, t1 = times[prev][1], times[nxt][0]
            span = (t1 - t0) / (nxt - prev)
            times[i] = (t0 + span * (i - prev - 1), t0 + span * (i - prev))
        result.append({"w": word, "start": round(times[i][0], 3), "end": round(max(times[i][1], times[i][0] + 0.08), 3)})
    return result


def word_timings(song: Path | None, lyrics: str | None) -> list[dict]:
    """Toate cuvintele versurilor, cu timpi în secunde de la începutul piesei."""
    if lyrics and any(LRC_LINE.match(line) for line in lyrics.splitlines()):
        return _from_lrc(lyrics)
    if song is None or not Path(song).exists() or not lyrics:
        return []
    official = _official_words(lyrics)
    heard = transcribe_words(song)
    return _align(official, heard) if official and heard else []


def words_between(words: list[dict], start: float, end: float) -> list[dict]:
    """Cuvintele din fereastra [start, end), mutate pe timpul clipului (0 = începutul ferestrei)."""
    out = []
    for w in words:
        if w["start"] >= start - 0.05 and w["start"] < end - 0.2:
            out.append({"w": w["w"], "start": max(0.0, w["start"] - start), "end": min(end, w["end"]) - start})
    return out
