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


def build(path: Path, clip_len: float, hook: str | None = None, title: str | None = None,
          lyrics_words: list[dict] | None = None, speech_words: list[dict] | None = None,
          ai_label: bool | None = None) -> bool:
    """Scrie fișierul ASS. Returnează False dacă n-ar fi niciun text pe clip."""
    events = []
    if hook:
        events.append(_event(0.0, min(HOOK_UNTIL, clip_len), "Hook", _clean(hook), layer=2))
    if title:
        events.append(_event(0.15, min(TITLE_UNTIL, clip_len), "Title", _clean(title), layer=1))
    if lyrics_words:
        # versurile încep după hook, ca să nu se suprapună cu el în primele 2 secunde
        events += karaoke_events([w for w in lyrics_words if w["start"] >= 0.0], clip_len)
    if speech_words:
        events += speech_events(speech_words, clip_len)
    if config.AI_LABEL_ON_VIDEO if ai_label is None else ai_label:
        events.append(_event(0.0, clip_len, "Label", "Editat cu AI", layer=3))
    if not events:
        return False
    Path(path).write_text(_header() + "\n" + "\n".join(events) + "\n", encoding="utf-8")
    return True
