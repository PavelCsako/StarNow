"""Tot ce ține de LLM: etichetele scenelor și textele clipurilor.

Formatul răspunsurilor e fix, ca restul pipeline-ului să nu se schimbe între mock și LLM-ul real:
- label_scene(frames, key, hints) -> {"type": closeup|dance|bts|blooper|other, "energy": 1-5, "description": str}
- write_texts(scene, snippet, artist, song, kind, ...) -> {"caption": str, "hashtags": [str, ...], "hooks": [str, str, str]}

LLM_PROVIDER:
- mock: fără cheie. Etichetele vin din analiza imaginii și a sunetului (mișcare, față, dacă se aude piesa),
  textele din șabloane. Merge oricând, inclusiv la demo, dacă pică internetul.
- anthropic / openai: LLM-ul real, prin HTTP (pachetul `requests`). Dacă apelul eșuează,
  worker-ul trece singur pe mock pentru scena sau clipul respectiv, ca jobul să nu pice.

Reguli pentru texte (plan/algoritmi.md): primul rând conține artistul și titlul piesei,
maximum 5 hashtag-uri specifice (fără #fyp, #reels), întrebări naturale, nu „dă like dacă…”,
eticheta „Editat cu AI” în descriere.
"""

import base64
import hashlib
import json
import re
import time
from datetime import date
from pathlib import Path

from . import config

PROVIDER = config.LLM_PROVIDER
SCENE_TYPES = ["closeup", "dance", "bts", "blooper", "other"]
BANNED_TAGS = {"#fyp", "#foryou", "#foryoupage", "#fy", "#reels", "#viral", "#trending", "#explore", "#pentrutine"}
MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august",
          "septembrie", "octombrie", "noiembrie", "decembrie"]
AI_LINE = "Editat cu AI"


# ─────────────────────────── Etichetele scenelor ───────────────────────────

def label_scene(frames, key: str, hints: dict | None = None) -> dict:
    """`key` identifică scena (fișier + secunda de start). `hints`: analiza cadrelor și a sunetului."""
    hints = hints or {}
    if PROVIDER in {"anthropic", "openai"} and frames:
        try:
            return _validate_label(_ask_label(frames, hints))
        except Exception as exc:  # LLM-ul nu răspunde sau răspunde greșit: mergem mai departe pe mock
            print(f"   (LLM indisponibil pentru {key}: {type(exc).__name__}: {str(exc)[:120]}) folosesc eticheta automată")
    return _heuristic_label(key, hints)


def _heuristic_label(key: str, h: dict) -> dict:
    name = key.split(":")[0].lower()
    motion = float(h.get("motion") or 0)
    face = float(h.get("face_size") or 0)
    length = float(h.get("duration") or 0)
    synced = h.get("song_offset_s") is not None
    jitter = int(hashlib.md5(key.encode()).hexdigest(), 16) % 2  # mică variație stabilă între scene

    if "blooper" in name or "gafa" in name:
        kind, text = "blooper", "Dublă ratată, se râde"
    elif "bts" in name or "culise" in name or "backstage" in name:
        kind, text = "bts", "În culise: pregătiri și discuții între duble"
    elif "broll" in name or "b-roll" in name:
        kind, text = "other", "Cadru de atmosferă (b-roll)"
    elif synced and motion >= 0.018:
        kind, text = "dance", "Mișcare pe piesă, artistul dansează"
    elif synced and (face >= 0.22 or (not h.get("face_detector", True) and motion < 0.012)):
        kind, text = "closeup", "Close-up, artistul cântă în cameră"
    elif synced:
        kind, text = ("closeup" if face > 0 else "other"), "Artistul cântă pe piesă, cadru mediu"
    elif length >= 8:
        kind, text = "bts", "Fără piesă pe fundal: probabil culise sau vorbit"
    else:
        kind, text = "other", "Cadru scurt fără piesă (b-roll)"

    energy = 1 + min(4, int(motion / 0.008))
    if kind == "closeup":
        energy = max(energy, 3 + jitter)
    if kind == "dance":
        energy = max(energy, 4)
    if kind in {"bts", "other"}:
        energy = min(energy, 3)
    if float(h.get("brightness") or 0.5) < 0.12:  # cadru foarte întunecat
        energy = max(1, energy - 1)
    return {"type": kind, "energy": int(max(1, min(5, energy))), "description": f"{text} (etichetă automată)"}


def _validate_label(data: dict) -> dict:
    kind = str(data.get("type", "other")).strip().lower()
    if kind not in SCENE_TYPES:
        kind = "other"
    try:
        energy = int(round(float(data.get("energy", 3))))
    except (TypeError, ValueError):
        energy = 3
    description = str(data.get("description") or "").strip()[:200] or "Scenă fără descriere"
    return {"type": kind, "energy": max(1, min(5, energy)), "description": description}


def _ask_label(frames: list[Path], hints: dict) -> dict:
    synced = hints.get("song_offset_s") is not None
    sound = ("Piesa se aude în scenă (artistul cântă pe playback)." if synced
             else "Piesa NU se aude în scenă (poate fi vorbit, culise sau b-roll).")
    prompt = (
        "Ești editor video pentru o casă de discuri. Primești 3 cadre dintr-o scenă de "
        f"{float(hints.get('duration') or 0):.1f} secunde, filmată pentru o piesă nouă. {sound}\n"
        "Răspunde DOAR cu un obiect JSON, fără alt text:\n"
        '{"type": "closeup|dance|bts|blooper|other", "energy": 1-5, "description": "..."}\n'
        "type: closeup = artistul cântă aproape de cameră; dance = coregrafie sau mișcare pe ritm; "
        "bts = culise, pregătiri, discuții; blooper = greșeli, râsete, dubla ratată; "
        "other = b-roll, detalii, cadre largi.\n"
        "energy: cât de bine ar ține atenția în primele 2 secunde ale unui TikTok (5 = foarte bine).\n"
        "description: o propoziție în română, maximum 12 cuvinte, despre ce se vede. Nu numi persoane."
    )
    return _parse_json(_chat(prompt, images=frames, max_tokens=200))


# ─────────────────────────── Textele clipurilor ───────────────────────────

def _date_ro(d: date | str | None) -> str:
    if not d:
        return ""
    if isinstance(d, str):
        d = date.fromisoformat(d[:10])
    return f"{d.day} {MONTHS[d.month - 1]}"


def _ascii(text: str) -> str:
    """Fără diacritice: fanii scriu hashtag-urile fără ele (#PiesaDemo, nu #PiesăDemo)."""
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))


def _tag(text: str) -> str:
    words = re.findall(r"[\w]+", _ascii(text or ""), flags=re.UNICODE)
    return "#" + "".join(w[:1].upper() + w[1:] for w in words) if words else ""


def write_texts(scene: dict | None, snippet: dict | None, artist: str, song: str, kind: str = "teaser",
                phase: str = "before", release_date=None, lyrics_line: str | None = None) -> dict:
    """Descrierea, hashtag-urile și 3 variante de hook pentru clip."""
    base = _template_texts(kind, artist, song, release_date)
    if PROVIDER in {"anthropic", "openai"}:
        try:
            data = _ask_texts(scene, snippet, artist, song, kind, phase, release_date, lyrics_line)
            return _finish_texts(data, artist, song, fallback=base)
        except Exception as exc:
            print(f"   (LLM indisponibil pentru textele {kind}: {type(exc).__name__}) folosesc șabloanele")
    return _finish_texts(base, artist, song, fallback=base)


def _template_texts(kind: str, artist: str, song: str, release_date) -> dict:
    when = _date_ro(release_date)
    when_txt = f"pe {when}" if when else "în curând"
    tags = [_tag(artist), _tag(song), "#muzicanoua", "#muzicaromaneasca"]
    by_kind = {
        "teaser": (f"{artist} — {song}. Iese {when_txt}. Ce vers ți-a rămas în cap?",
                   [f"Iese {when_txt}", "N-ai mai auzit piesa asta", "Ascultă până la refren"]),
        "countdown": (f"{artist} — {song}. Mâine e ziua. Cu cine o asculți prima dată?",
                      ["Mâine iese", "Mai e o zi", "Pune alarma pentru mâine"]),
        "lipsync": (f"{artist} — {song}. A ieșit. Refrenul ăsta cu cine îl cânți?",
                    ["Refrenul ăsta nu mai iese din cap", "Cântă cu mine", "A ieșit piesa"]),
        "challenge": (f"{artist} — {song}. Gestul de pe hook: îl faci cu noi? Folosește sunetul oficial.",
                      ["Fă gestul de pe hook", "Încearcă și tu", "Te provoc"]),
        "pov": (f"{artist} — {song}. Cui îi trimiți piesa asta?",
                ["POV: piesa asta e despre tine", "Pentru cine e strofa asta?", "Trimite-o cuiva"]),
        "bts": (f"{artist} — {song}. Cum s-a filmat. Ce vrei să mai vezi din culise?",
                [f"Cum am filmat {song}", "Din culise", "Ce nu s-a văzut în clip"]),
        "blooper": (f"{artist} — {song}. Dublele care n-au intrat în clip. A câta a fost cea bună?",
                    ["Dubla asta n-a intrat", "Ce n-ai văzut în clip", "Am râs prea mult"]),
    }
    caption, hooks = by_kind.get(kind, by_kind["teaser"])
    return {"caption": caption, "hashtags": [t for t in tags if t], "hooks": hooks}


def _finish_texts(data: dict, artist: str, song: str, fallback: dict) -> dict:
    caption = str(data.get("caption") or fallback["caption"]).strip()
    first = caption.splitlines()[0] if caption else ""
    if artist.lower() not in first.lower() or song.lower() not in first.lower():
        caption = f"{artist} — {song}\n{caption}"
    if AI_LINE.lower() not in caption.lower():
        caption = f"{caption}\n{AI_LINE}"

    tags, seen = [], set()
    for t in list(data.get("hashtags") or []) + fallback["hashtags"]:
        t = "#" + _ascii(str(t)).strip().lstrip("#").replace(" ", "")
        if len(t) > 1 and t.lower() not in BANNED_TAGS and t.lower() not in seen:
            seen.add(t.lower())
            tags.append(t)
    artist_tag = _tag(artist)
    if artist_tag and artist_tag.lower() not in seen:
        tags.insert(0, artist_tag)

    hooks = [str(h).strip() for h in (data.get("hooks") or []) if str(h).strip()]
    hooks = [h[:42] for h in hooks][:3]
    for h in fallback["hooks"]:
        if len(hooks) >= 3:
            break
        if h not in hooks:
            hooks.append(h)
    return {"caption": caption[:2200], "hashtags": tags[:5], "hooks": hooks}


def _ask_texts(scene, snippet, artist, song, kind, phase, release_date, lyrics_line) -> dict:
    moment = {"before": "înainte de lansare", "release": "în ziua lansării", "after": "după lansare"}.get(phase, phase)
    prompt = (
        f"Scrii textele pentru un clip scurt (TikTok, Reels) al artistului {artist}, piesa „{song}”.\n"
        f"Tipul clipului: {kind}. Se postează {moment}. Data lansării: {_date_ro(release_date) or 'necunoscută'}.\n"
        f"Ce se vede: {(scene or {}).get('description') or 'montaj din filmări'}.\n"
        + (f"Versul din clip: „{lyrics_line}”.\n" if lyrics_line else "")
        + "Reguli: totul în română, ton natural, ca de la artist. Primul rând din descriere conține "
        "numele artistului și titlul piesei. Descrierea are maximum 3 rânduri și o întrebare naturală "
        "(nu „dă like dacă…”). Maximum 5 hashtag-uri specifice (fără #fyp, #foryou, #reels, #viral). "
        "3 variante de hook: maximum 6 cuvinte fiecare, fără emoji, se citesc în primele 2 secunde. "
        "Nu inventa date sau informații care nu sunt aici.\n"
        'Răspunde DOAR cu JSON: {"caption": "...", "hashtags": ["#..."], "hooks": ["...", "...", "..."]}'
    )
    return _parse_json(_chat(prompt, max_tokens=500))


# ─────────────────────────── Apelurile HTTP ───────────────────────────

def _parse_json(text: str) -> dict:
    match = re.search(r"\{.*\}", text or "", flags=re.DOTALL)
    if not match:
        raise ValueError(f"Răspuns fără JSON: {text[:120]!r}")
    return json.loads(match.group(0))


def _chat(prompt: str, images: list[Path] | None = None, max_tokens: int = 300) -> str:
    import requests  # import târziu: mock-ul nu are nevoie de el

    images = [Path(p) for p in (images or [])]
    encoded = [base64.b64encode(p.read_bytes()).decode() for p in images]
    if PROVIDER == "anthropic":
        if not config.ANTHROPIC_API_KEY:
            raise RuntimeError("lipsește ANTHROPIC_API_KEY în worker/.env")
        content = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": d}} for d in encoded]
        content.append({"type": "text", "text": prompt})
        url = "https://api.anthropic.com/v1/messages"
        headers = {"x-api-key": config.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01",
                   "content-type": "application/json"}
        body = {"model": config.LLM_MODEL, "max_tokens": max_tokens,
                "messages": [{"role": "user", "content": content}]}
    elif PROVIDER == "openai":
        if not config.OPENAI_API_KEY:
            raise RuntimeError("lipsește OPENAI_API_KEY în worker/.env")
        content = [{"type": "text", "text": prompt}]
        content += [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{d}"}} for d in encoded]
        url = "https://api.openai.com/v1/chat/completions"
        headers = {"Authorization": f"Bearer {config.OPENAI_API_KEY}", "content-type": "application/json"}
        body = {"model": config.LLM_MODEL, "max_tokens": max_tokens,
                "messages": [{"role": "user", "content": content}]}
    else:
        raise RuntimeError(f"LLM_PROVIDER necunoscut: {PROVIDER}")

    for attempt in range(3):
        resp = requests.post(url, headers=headers, json=body, timeout=60)
        if resp.status_code in {429, 500, 502, 503, 529} and attempt < 2:
            time.sleep(2 * (attempt + 1))
            continue
        resp.raise_for_status()
        data = resp.json()
        if PROVIDER == "anthropic":
            return "".join(block.get("text", "") for block in data.get("content", []))
        return data["choices"][0]["message"]["content"]
    raise RuntimeError("LLM-ul n-a răspuns după 3 încercări")
