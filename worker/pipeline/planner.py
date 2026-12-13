"""Ce clipuri facem din filmare: tipul, scenele, snippetul, faza din calendar și ora de postare.

Biblioteca de clipuri (plan/cercetare.md) și limitele de durată (plan/algoritmi.md, regula 3):
- teaser (înainte): 8–12 s pe hook, montaj rapid pe beat, hook-ul „Iese pe …”
- lipsync (lansare): 15–22 s pe refren, montaj din duble sincronizate → buzele se potrivesc cu piesa
- challenge (lansare): 8–14 s pe hook, scenele cu dans
- pov (după): 15–20 s pe strofă
- countdown (înainte, cu o zi înainte): 7–10 s
- bts (înainte) și blooper (după): sunetul original, fără piesă

Potrivirea scenă ↔ snippet (README: energie mare → refren sau drop, close-up → strofa lentă):
pentru fiecare bucată din fereastra snippetului alegem o dublă în care artistul cântă EXACT secunda
aceea din piesă (`scenes.song_offset_s`, de la sincronizarea audio), preferând tipul de scenă potrivit
clipului și energia mare. Scenele fără sincronizare intră doar ca b-roll, unde nu se văd buzele.
"""

from datetime import date, datetime, time, timedelta, timezone

from . import beats as beats_mod

KINDS = {
    "teaser":    {"phase": "before",  "audio": "song", "snippets": ["hook", "chorus", "drop", "verse"],
                  "prefer": ["dance", "closeup"], "len": (8, 12), "shot": 2.2},
    "lipsync":   {"phase": "release", "audio": "song", "snippets": ["chorus", "hook", "verse", "drop"],
                  "prefer": ["closeup", "dance"], "len": (15, 22), "shot": 3.6},
    "challenge": {"phase": "release", "audio": "song", "snippets": ["hook", "chorus", "drop"],
                  "prefer": ["dance", "closeup"], "len": (8, 14), "shot": 2.8},
    "pov":       {"phase": "after",   "audio": "song", "snippets": ["verse", "chorus", "hook"],
                  "prefer": ["closeup", "other", "dance"], "len": (15, 20), "shot": 4.5},
    "countdown": {"phase": "before",  "audio": "song", "snippets": ["drop", "hook", "chorus"],
                  "prefer": ["dance", "closeup"], "len": (7, 10), "shot": 2.0},
    "bts":       {"phase": "before",  "audio": "original", "types": ["bts"], "len": (20, 45)},
    "blooper":   {"phase": "after",   "audio": "original", "types": ["blooper"], "len": (5, 20)},
}
# Ordinea în care alegem clipurile: primele 6 acoperă înainte, lansarea și după
ORDER = ["teaser", "lipsync", "bts", "challenge", "pov", "blooper", "countdown"]
# Variantele în plus, pentru fan page-uri: scurte, pe refren și hook, fiecare cu alt stil (effects.py)
FAN_ORDER = ["teaser", "challenge", "lipsync", "teaser", "challenge", "countdown", "lipsync", "teaser",
             "challenge", "pov", "teaser", "challenge"]


def _f(x, default=0.0) -> float:
    return default if x is None else float(x)


def _scene_len(s: dict) -> float:
    return _f(s["end_s"]) - _f(s["start_s"])


def _covers(scene: dict, a: float, b: float, margin: float = 0.04) -> bool:
    off = scene.get("song_offset_s")
    if off is None:
        return False
    off = float(off)
    return off <= a + margin and off + _scene_len(scene) >= b - margin


def coverage(scenes: list[dict], start: float, end: float, step: float = 0.25) -> float:
    """Ce parte din fereastra [start, end) a piesei e acoperită de cel puțin o dublă sincronizată."""
    synced = [s for s in scenes if s.get("song_offset_s") is not None]
    if end <= start or not synced:
        return 0.0
    points = [start + i * step for i in range(int((end - start) / step))]
    hit = sum(1 for t in points if any(_covers(s, t, t + step) for s in synced))
    return hit / max(1, len(points))


def _window(rule: dict, snippets: list[dict], scenes: list[dict], song_len: float) -> tuple[dict | None, float, float]:
    """Alege snippetul (după preferințe și cât e acoperit de duble) și fereastra exactă din piesă."""
    lo, hi = rule["len"]
    options = []
    for rank, wanted in enumerate(rule["snippets"]):
        for snip in (s for s in snippets if s.get("type") == wanted):
            start = _f(snip["start_s"])
            length = min(hi, max(lo, _f(snip["end_s"]) - start))
            if song_len:
                start = max(0.0, min(start, song_len - length))
            score = coverage(scenes, start, start + length) * 10 - rank * 2
            options.append((score, snip, start, length))
    if not options:  # campanie fără snippeturi: fereastra cea mai bine acoperită de duble
        length = (lo + hi) / 2
        best_start, best_cov = 0.0, -1.0
        last = max(0.0, (song_len or length) - length)
        for i in range(int(last) + 1):
            cov = coverage(scenes, float(i), i + length, step=0.5)
            if cov > best_cov:
                best_start, best_cov = float(i), cov
        return None, best_start, length
    score, snip, start, length = max(options, key=lambda o: o[0])
    return snip, start, length


def _cut_points(start: float, length: float, shot: float, beat_list: list[float]) -> list[float]:
    """Tăieturile montajului, la ~`shot` secunde, mutate pe beat-ul cel mai apropiat."""
    cuts = [start]
    t = start + shot
    while t < start + length - shot * 0.6:
        snapped = beats_mod.snap(t, beat_list, tolerance=min(0.4, shot / 3))
        if snapped - cuts[-1] >= 1.0:
            cuts.append(snapped)
        t = snapped + shot
    cuts.append(start + length)
    return cuts


def _fill(scenes, a, b, prefer, last_id, last_file, used, min_piece=0.4) -> list[dict] | None:
    """Acoperă bucata [a, b) din piesă cu duble sincronizate, schimbând dubla la nevoie.

    Returnează bucățile (fiecare cu secunda exactă din filmare) sau None dacă nu există duble pentru toată bucata.
    """
    out, t = [], a
    while t < b - 0.05:
        best, best_score = None, None
        for sc in scenes:
            off = sc.get("song_offset_s")
            if off is None:
                continue
            off, end = float(off), float(off) + _scene_len(sc)
            if off > t + 0.04 or end < t + min(min_piece, b - t):
                continue
            score = (3 - prefer.index(sc["type"])) if sc.get("type") in prefer else 0.0
            score += 0.6 * int(sc.get("energy") or 3)
            score -= 4 if sc["id"] == last_id else 0
            score -= 1 if sc["source_file"] == last_file else 0
            score -= 0.7 * used.get(sc["id"], 0)
            score += 0.3 * (min(end, b) - t)  # o dublă care acoperă toată bucata e mai bună
            if best_score is None or score > best_score:
                best, best_score = sc, score
        if best is None:
            return None
        off = float(best["song_offset_s"])
        seg_end = min(b, off + _scene_len(best))
        src = max(_f(best["start_s"]), _f(best["start_s"]) + (t - off))
        out.append({"scene": best, "src_start": round(src, 3), "dur": round(seg_end - t, 3), "song_t": t, "synced": True})
        last_id, last_file, t = best["id"], best["source_file"], seg_end
    return out


def _broll(scenes, length, used, avoid_types=("bts", "blooper")) -> dict | None:
    """O scenă fără sincronizare pentru o bucată unde nu se văd buzele (atmosferă, detalii)."""
    options = [s for s in scenes if s.get("song_offset_s") is None and s.get("type") not in avoid_types
               and _scene_len(s) >= length - 0.05]
    options.sort(key=lambda s: (used.get(s["id"], 0), -int(s.get("energy") or 0)))
    return options[0] if options else None


def variant_rule(kind: str, variant: int) -> dict:
    """Regula tipului pentru a `variant`-a variantă: repetările (pentru fan page-uri) iau alt snippet,
    sunt mai scurte (7–11 s, bune de pus în buclă) și au tăieturi mai dese."""
    rule = dict(KINDS[kind])
    if variant and rule["audio"] == "song":
        snips = list(rule["snippets"])
        k = variant % len(snips)
        rule["snippets"] = snips[k:] + snips[:k]
        lo, hi = rule["len"]
        # lip-sync și POV au nevoie de minimum 15 s; restul devin bucle scurte
        rule["len"] = (lo, lo + 1) if kind in ("lipsync", "pov") else (7, max(9, min(hi, 11)))
        rule["shot"] = round(rule["shot"] * 0.7, 2)
    return rule


def song_montage(kind: str, scenes: list[dict], snippets: list[dict], beat_list: list[float],
                 song_len: float, used: dict, variant: int = 0) -> dict | None:
    rule = variant_rule(kind, variant)
    snip, start, length = _window(rule, snippets, scenes, song_len)
    # începutul și sfârșitul pe beat: clipul se reia fără să se simtă tăietura (bucla)
    start = beats_mod.snap(start, beat_list, tolerance=0.3)
    end = beats_mod.snap(start + length, beat_list, tolerance=0.4)
    if song_len:
        end = min(end, song_len)
    length = round(end - start, 3)
    if length < 3:
        return None
    segments, prev = [], None
    cuts = _cut_points(start, length, rule["shot"], beat_list)
    for a, b in zip(cuts[:-1], cuts[1:]):
        pieces = _fill(scenes, a, b, rule["prefer"], prev and prev["scene"]["id"], prev and prev["scene"]["source_file"], used)
        if pieces is None:  # nicio dublă nu acoperă bucata: b-roll, unde nu se văd buzele
            scene = _broll(scenes, b - a, used)
            if scene is None:
                return None
            pieces = [{"scene": scene, "src_start": _f(scene["start_s"]), "dur": round(b - a, 3), "song_t": a, "synced": False}]
        for seg in pieces:
            # bucăți consecutive din aceeași dublă, continue în timp: un singur cadru
            if prev and prev["scene"]["id"] == seg["scene"]["id"] and seg["synced"] and prev["synced"] \
                    and abs(prev["src_start"] + prev["dur"] - seg["src_start"]) < 0.05:
                prev["dur"] = round(prev["dur"] + seg["dur"], 3)
                continue
            segments.append(seg)
            prev = seg
    if not segments:
        return None
    synced_time = sum(s["dur"] for s in segments if s["synced"])
    if kind == "lipsync" and synced_time < 0.6 * length:
        return None  # un lip-sync cu buzele nepotrivite arată prost: mai bine nu-l facem
    return {"kind": kind, "phase": rule["phase"], "audio": "song", "snippet": snip,
            "song_start": round(start, 3), "length": round(length, 3), "segments": segments,
            "lipsync_ratio": round(synced_time / length, 2)}


def free_montage(kind: str, scenes: list[dict], snippets: list[dict], song_len: float, used: dict,
                 variant: int = 0) -> dict | None:
    """Rezervă când nicio dublă nu e sincronizată (sau lipsește piesa): cele mai bune scene, piesa peste."""
    rule = variant_rule(kind, variant)
    snip, start, length = _window(rule, snippets, [], song_len)
    pool = [s for s in scenes if s.get("type") not in ("bts", "blooper")] or list(scenes)
    def rank(s):
        return rule["prefer"].index(s["type"]) if s.get("type") in rule["prefer"] else 9

    pool.sort(key=lambda s: (used.get(s["id"], 0), rank(s), -int(s.get("energy") or 0)))
    # Din aceeași scenă putem lua mai multe bucăți (filmări puține și lungi, de exemplu cineva care vorbește):
    # mergem prin scene pe rând și luăm bucata următoare din fiecare; variantele pornesc din alt loc.
    offsets = {s["id"]: (variant * 2.7) % max(1.0, _scene_len(s)) for s in pool}
    segments, total, i, misses = [], 0.0, 0, 0
    shot = rule["shot"] * 1.5
    while pool and total < length - 0.05 and misses < 2 * len(pool) + 2:
        s = pool[i % len(pool)]
        i += 1
        off = offsets[s["id"]]
        if _scene_len(s) - off < 1.0:
            offsets[s["id"]] = off = 0.0  # scena s-a terminat: o luăm de la capăt
        dur = min(_scene_len(s) - off, shot, length - total)
        if dur < 1.0:
            misses += 1
            continue
        segments.append({"scene": s, "src_start": round(_f(s["start_s"]) + off, 3), "dur": round(dur, 3),
                         "song_t": start + total, "synced": False})
        offsets[s["id"]] = off + dur
        total += dur
    if total < rule["len"][0] * 0.8:
        return None
    return {"kind": kind, "phase": rule["phase"], "audio": "song", "snippet": snip,
            "song_start": round(start, 3), "length": round(total, 3), "segments": segments, "lipsync_ratio": 0.0}


def original_audio(kind: str, scenes: list[dict], used: dict) -> dict | None:
    """Behind the scenes și bloopers: scenele în ordinea filmării, cu sunetul lor."""
    rule = KINDS[kind]
    lo, hi = rule["len"]
    pool = [s for s in scenes if s.get("type") in rule["types"]]
    pool.sort(key=lambda s: (used.get(s["id"], 0), s["source_file"], _f(s["start_s"])))
    segments, total = [], 0.0
    for s in pool:
        if total >= lo:
            break
        dur = min(_scene_len(s), hi - total)
        if dur < 1.5:
            continue
        segments.append({"scene": s, "src_start": _f(s["start_s"]), "dur": round(dur, 3), "song_t": None, "synced": False})
        total += dur
    if total < lo * 0.5:
        return None
    segments.sort(key=lambda g: (g["scene"]["source_file"], g["src_start"]))
    return {"kind": kind, "phase": rule["phase"], "audio": "original", "snippet": None,
            "song_start": None, "length": round(total, 3), "segments": segments, "lipsync_ratio": None}


def plan_clips(scenes: list[dict], snippets: list[dict], beat_list: list[float], song_len: float,
               has_song: bool, max_clips: int = 6, kinds: list[str] | None = None,
               artist_count: int | None = None) -> list[dict]:
    """Întâi clipurile pentru contul artistului (`artist_count`, câte unul din fiecare tip, montaj curat),
    apoi variantele pentru fan page-uri (bucle scurte, alt snippet, alt hook, efecte), până la `max_clips`.
    Fiecare plan primește `role`: artist | fan (effects.assign_styles alege stilul după el)."""
    base = [k for k in (kinds or ORDER) if k in KINDS]
    artist_count = max_clips if artist_count is None else max(1, min(artist_count, max_clips))
    order = [(k, "artist") for k in base] + [(k, "fan") for k in ([] if kinds else FAN_ORDER)]
    used: dict = {}
    made: dict = {}  # câte variante am făcut din fiecare tip
    plans = []
    any_synced = any(s.get("song_offset_s") is not None for s in scenes)
    for kind, role in order:
        if len(plans) >= max_clips:
            break
        if role == "artist" and sum(1 for p in plans if p["role"] == "artist") >= artist_count:
            continue
        rule = KINDS[kind]
        if rule["audio"] == "original":
            if kind in {p["kind"] for p in plans}:
                continue
            plan = original_audio(kind, scenes, used)
        elif not has_song:
            continue
        else:
            variant = made.get(kind, 0)
            if any_synced:
                plan = song_montage(kind, scenes, snippets, beat_list, song_len, used, variant)
                if plan is None and kind != "lipsync":
                    plan = free_montage(kind, scenes, snippets, song_len, used, variant)
            else:
                plan = None if kind == "lipsync" else free_montage(kind, scenes, snippets, song_len, used, variant)
        if plan is None:
            continue
        plan["variant"] = made.get(kind, 0)
        plan["role"] = role if rule["audio"] == "song" else "artist"  # behind the scenes: pe contul artistului
        made[kind] = made.get(kind, 0) + 1
        for seg in plan["segments"]:
            used[seg["scene"]["id"]] = used.get(seg["scene"]["id"], 0) + 1
        plans.append(plan)
    return plans


def main_scene_id(plan: dict):
    """Scena cea mai folosită din clip (pentru `clips.scene_id`)."""
    totals: dict = {}
    for seg in plan["segments"]:
        totals[seg["scene"]["id"]] = totals.get(seg["scene"]["id"], 0) + seg["dur"]
    return max(totals, key=totals.get) if totals else None


# ─────────────────────────── Calendarul ───────────────────────────

def _tz():
    try:
        from zoneinfo import ZoneInfo

        from . import config
        return ZoneInfo(config.TIMEZONE)
    except Exception:  # pe Windows fără pachetul tzdata: ora României iarna
        return timezone(timedelta(hours=2))


def schedule(plans: list[dict], release_date, days_before: int = 10, days_after: int = 10) -> None:
    """Pune `scheduled_at` pe fiecare clip: înainte de lansare, în ziua lansării și după."""
    if not release_date:
        return
    release = release_date if isinstance(release_date, date) else date.fromisoformat(str(release_date)[:10])
    tz = _tz()
    by_phase: dict[str, list[dict]] = {"before": [], "release": [], "after": []}
    for p in plans:
        by_phase.setdefault(p["phase"], []).append(p)

    def spread(items, first, last):
        n = len(items)
        for i, p in enumerate(items):
            day = first if n == 1 else round(first + (last - first) * i / (n - 1))
            p["day_offset"] = int(day)

    # înainte: behind the scenes primul, apoi teaserul, countdown-ul în ultima zi
    before = sorted(by_phase["before"], key=lambda p: {"bts": 0, "teaser": 1, "countdown": 2}.get(p["kind"], 1))
    spread(before, -min(days_before, 7), -1)
    for p in by_phase["release"]:
        p["day_offset"] = 0
    spread(by_phase["after"], 1, min(days_after, 7))

    hours = {0: [time(10, 0), time(19, 0), time(21, 0)]}
    taken: dict[int, int] = {}
    for p in plans:
        day = p.get("day_offset", 0)
        slot = taken.get(day, 0)
        taken[day] = slot + 1
        at = hours.get(day, [time(19, 0), time(20, 30), time(17, 30)])[slot % 3]
        p["scheduled_at"] = datetime.combine(release + timedelta(days=day), at, tzinfo=tz).isoformat()
