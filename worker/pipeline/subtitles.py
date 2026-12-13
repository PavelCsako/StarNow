"""Textele de pe clip, ca fișier ASS (libass, prin filtrul `subtitles` din FFmpeg).

Ce apare pe clip (plan/algoritmi.md, regulile 2, 5 și 6):
- hook-ul, în primele ~2 secunde, sus
- artistul și titlul piesei, devreme, sub hook
- versurile karaoke (2–3 cuvinte pe ecran, cuvântul cântat se colorează), jos
- subtitrări din vorbire pentru behind the scenes, jos
- eticheta „Editat cu AI”, mică, sus în stânga
Tot textul stă în zona sigură: x 80–940, y 220–1500 (pe 1080×1920).
"""

from pathlib import Path

from . import config

GREEN = "&H0071B33C"   # #3CB371, culoarea secundară StarNow (ASS: &HAABBGGRR)
WHITE = "&H00FFFFFF"
BLACK = "&H00000000"
DARK_BOX = "&H60000000"  # negru semitransparent: la BorderStyle 3 e culoarea casetei din spatele textului

HOOK_UNTIL = 1.9      # hook-ul trebuie să fie citit în primele 2 secunde
TITLE_UNTIL = 3.6


def _ts(t: float) -> str:
    t = max(0.0, t)
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _clean(text: str) -> str:
    """Scoate ce ar strica ASS-ul (acoladele sunt comenzi) și emoji-urile (Arial nu le are)."""
    text = (text or "").replace("{", "(").replace("}", ")").replace("\\", "/").replace("\n", " ").strip()
    return "".join(ch for ch in text if ord(ch) < 0x2190 or 0x2E00 <= ord(ch) < 0x2E80)


def _header() -> str:
    f = config.FONT
    ml, mr = config.SAFE_LEFT, config.SAFE_RIGHT
    mv = config.SAFE_BOTTOM_MARGIN
    # Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic,
    # Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
    styles = [
        f"Style: Hook,{f},78,{WHITE},{WHITE},{DARK_BOX},{DARK_BOX},-1,0,0,0,100,100,0,0,3,14,0,8,{ml},{mr},{config.SAFE_TOP + 60},1",
        f"Style: Title,{f},46,{WHITE},{WHITE},{BLACK},{DARK_BOX},-1,0,0,0,100,100,1,0,1,4,2,8,{ml},{mr},{config.SAFE_TOP + 300},1",
        f"Style: Karaoke,{f},84,{GREEN},{WHITE},{BLACK},{DARK_BOX},-1,0,0,0,100,100,0,0,1,6,3,2,{ml},{mr},{mv},1",
        f"Style: Speech,{f},58,{WHITE},{WHITE},{DARK_BOX},{DARK_BOX},-1,0,0,0,100,100,0,0,3,10,0,2,{ml},{mr},{mv},1",
        f"Style: Label,{f},36,&H20FFFFFF,&H20FFFFFF,&H60000000,&H00000000,-1,0,0,0,100,100,1,0,1,2,0,7,{ml},{mr},{config.SAFE_TOP},1",
        # versurile animate (pop, 3d) și cuvântul uriaș de la explozii: poziția vine din \pos
        f"Style: Pop,{f},118,{WHITE},{WHITE},{BLACK},&H80000000,-1,0,0,0,100,100,2,0,1,8,5,5,0,0,0,1",
        f"Style: Depth,{f},124,{WHITE},{WHITE},{BLACK},{BLACK},-1,0,0,0,100,100,2,0,1,3,0,5,0,0,0,1",
        f"Style: Impact,{f},170,{WHITE},{WHITE},{BLACK},&H80000000,-1,0,0,0,100,100,4,0,1,10,6,5,0,0,0,1",
    ]
    return "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {config.WIDTH}",
        f"PlayResY: {config.HEIGHT}",
        "WrapStyle: 0",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
        "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        *styles,
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ])


def _event(start: float, end: float, style: str, text: str, layer: int = 0) -> str:
    return f"Dialogue: {layer},{_ts(start)},{_ts(end)},{style},,0,0,0,,{text}"


def group_words(words: list[dict], max_words: int = 3, max_gap: float = 0.6, max_len: float = 2.4) -> list[list[dict]]:
    """Grupuri de 2–3 cuvinte care stau împreună pe ecran (rupte la pauze)."""
    groups, current = [], []
    for w in words:
        if current and (
            len(current) >= max_words
            or w["start"] - current[-1]["end"] > max_gap
            or w["end"] - current[0]["start"] > max_len
        ):
            groups.append(current)
            current = []
        current.append(w)
    if current:
        groups.append(current)
    return groups


def karaoke_events(words: list[dict], clip_len: float) -> list[str]:
    events = []
    groups = group_words(words)
    for i, group in enumerate(groups):
        start = group[0]["start"]
        nxt = groups[i + 1][0]["start"] if i + 1 < len(groups) else clip_len
        end = min(clip_len, max(group[-1]["end"] + 0.25, start + 0.6), nxt)
        parts, cursor = [], start
        for w in group:
            if w["start"] > cursor + 0.01:  # pauză înaintea cuvântului: nu se colorează nimic
                parts.append(f"{{\\k{int(round((w['start'] - cursor) * 100))}}}")
            dur = max(8, int(round((w["end"] - w["start"]) * 100)))
            parts.append(f"{{\\kf{dur}}}{_clean(w['w'])} ")
            cursor = max(cursor, w["start"]) + dur / 100
        if end - start >= 0.2:
            events.append(_event(start, end, "Karaoke", "".join(parts).rstrip()))
    return events


def speech_events(words: list[dict], clip_len: float) -> list[str]:
    events = []
    for group in group_words(words, max_words=5, max_gap=0.8, max_len=2.8):
        start, end = group[0]["start"], min(clip_len, group[-1]["end"] + 0.2)
        if end - start >= 0.2:
            events.append(_event(start, end, "Speech", _clean(" ".join(w["w"] for w in group))))
    return events


# Culorile versurilor animate (ASS: &HAABBGGRR): alb, galben, roz, turcoaz
POP_COLORS = ["&H00FFFFFF", "&H004DE1FF", "&H00D84FFF", "&H00FFE84D"]
LYRIC_X, LYRIC_Y = 540, 1180  # centrul zonei sigure, sub față


def _word_spans(words: list[dict], clip_len: float, hold: float = 0.35) -> list[tuple[float, float, str]]:
    spans = []
    for i, w in enumerate(words):
        start = max(0.0, w["start"])
        nxt = words[i + 1]["start"] if i + 1 < len(words) else clip_len
        end = min(clip_len, nxt, max(w["end"], start + 0.18) + hold)
        text = _clean(w["w"]).upper()
        if text and end - start >= 0.08:
            spans.append((start, end, text))
    return spans


def pop_events(words: list[dict], clip_len: float) -> list[str]:
    """Versuri cuvânt cu cuvânt, în centru: fiecare cuvânt „sare” (crește și revine), culori și înclinări alternante."""
    events = []
    for i, (start, end, text) in enumerate(_word_spans(words, clip_len)):
        rot = (-5, 4, -2, 6)[i % 4]
        color = POP_COLORS[i % len(POP_COLORS)]
        tags = (f"{{\\an5\\pos({LYRIC_X},{LYRIC_Y})\\frz{rot}\\1c{color}\\fscx45\\fscy45"
                f"\\t(0,90,\\fscx118\\fscy118)\\t(90,170,\\fscx100\\fscy100)}}")
        events.append(_event(start, end, "Pop", tags + text, layer=2))
    return events


def depth_events(words: list[dict], clip_len: float, depth: int = 7) -> list[str]:
    """Versuri 3D: textul înclinat în perspectivă, cu „grosime” din straturi decalate în spate."""
    events = []
    for i, (start, end, text) in enumerate(_word_spans(words, clip_len)):
        fry = (-16, 14)[i % 2]
        anim = f"\\frx14\\fry{fry}\\fscx40\\fscy40\\t(0,110,\\fscx106\\fscy106)\\t(110,180,\\fscx100\\fscy100)"
        for k in range(depth, 0, -1):  # straturile din spate, tot mai închise
            shade = 0x30 + (depth - k) * 0x10
            back = f"&H00{shade // 3:02X}{shade // 6:02X}{shade:02X}"
            tags = f"{{\\an5\\pos({LYRIC_X + 3 * k},{LYRIC_Y + 3 * k})\\1c{back}\\3c{back}\\bord2\\shad0{anim}}}"
            events.append(_event(start, end, "Depth", tags + text, layer=1))
        front = f"{{\\an5\\pos({LYRIC_X},{LYRIC_Y}){anim}\\1c&H00FFFFFF&\\3c&H004DE1FF&\\bord3}}"
        events.append(_event(start, end, "Depth", front + text, layer=2))
    return events


def impact_events(impacts: list[tuple[float, str]], clip_len: float) -> list[str]:
    """Cuvântul-cheie uriaș, la explozie: intră mare și se strânge, apoi dispare."""
    events = []
    for at, word in impacts:
        text = _clean(word).upper()
        if not text or at >= clip_len - 0.2:
            continue
        tags = ("{\\an5\\pos(540,900)\\fscx190\\fscy190\\blur1\\t(0,140,\\fscx100\\fscy100)"
                "\\1c&H00FFFFFF&\\3c&H000070FF&\\fad(0,180)}")
        events.append(_event(at, min(clip_len, at + 0.7), "Impact", tags + text, layer=4))
    return events


def build(path: Path, clip_len: float, hook: str | None = None, title: str | None = None,
          lyrics_words: list[dict] | None = None, speech_words: list[dict] | None = None,
          ai_label: bool | None = None, lyric_style: str = "karaoke",
          impacts: list[tuple[float, str]] | None = None, extras: list[str] | None = None) -> bool:
    """Scrie fișierul ASS. Returnează False dacă n-ar fi niciun text pe clip.

    `lyric_style`: karaoke (jos, cuvântul cântat se colorează) | pop (cuvânt cu cuvânt, în centru) | 3d.
    `impacts`: [(secunda, cuvântul)] pentru cuvintele uriașe de la explozii (stilul boom).
    """
    events = []
    if hook:
        events.append(_event(0.0, min(HOOK_UNTIL, clip_len), "Hook", _clean(hook), layer=2))
    if title:
        events.append(_event(0.15, min(TITLE_UNTIL, clip_len), "Title", _clean(title), layer=1))
    if lyrics_words:
        words = [w for w in lyrics_words if w["start"] >= 0.0]
        if lyric_style == "pop":
            events += pop_events(words, clip_len)
        elif lyric_style == "3d":
            events += depth_events(words, clip_len)
        else:
            events += karaoke_events(words, clip_len)
    if impacts:
        events += impact_events(impacts, clip_len)
    if extras:  # rânduri gata făcute de effects.py (REC, timecode, 3-2-1)
        events += extras
    if speech_words:
        events += speech_events(speech_words, clip_len)
    if config.AI_LABEL_ON_VIDEO if ai_label is None else ai_label:
        events.append(_event(0.0, clip_len, "Label", "Editat cu AI", layer=3))
    if not events:
        return False
    Path(path).write_text(_header() + "\n" + "\n".join(events) + "\n", encoding="utf-8")
    return True
