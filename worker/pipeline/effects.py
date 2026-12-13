"""Stilurile vizuale ale clipurilor: efecte pe beat, flash-uri și explozii de lumină, totul din FFmpeg.

Nu folosim modele grele și nici fișiere descărcate: exploziile sunt generate din cod (filtrul `geq`),
deci nu avem licențe de verificat. Textele (versuri pop, 3D, cuvântul-cheie uriaș) sunt în subtitles.py.

| Stil     | Pentru         | Ce face                                                                 |
|----------|----------------|-------------------------------------------------------------------------|
| curat    | artist         | zoom discret pe măsură, un flash la intrarea refrenului, versuri karaoke |
| pop      | artist         | zoom discret pe beat, versuri cuvânt cu cuvânt care „sar”                |
| beat     | fan page       | zoom puternic pe fiecare beat, flash alb la fiecare tăietură, versuri 3D |
| glitch   | fan page       | RGB split și purici pe beat, tremur, versuri pop                         |
| boom     | fan page       | explozii de lumină pe începutul măsurilor, flash, tremur, cuvânt uriaș   |
| velocity | fan page       | tremur, blur de viteză și zoom pe beat, versuri pop                      |
| natural  | behind the scenes, bloopers | fără efecte, sunetul original                              |

Toate expresiile primesc timpul clipului (0 = începutul clipului). Beat-urile vin din beats.py.
"""

from . import config

# Stilurile pentru clipurile artistului (prima variantă din fiecare tip) și rotația pentru fan page-uri
ARTIST_STYLE = {"lipsync": "curat", "pov": "curat", "teaser": "pop", "challenge": "pop", "countdown": "pop"}
FAN_STYLES = ["boom", "glitch", "beat", "velocity"]

# Cât de „lustruit” e stilul: intră în scorul de potențial (contul artistului vrea clipuri curate)
POLISH = {"curat": 8, "pop": 6, "natural": 5, "beat": 3, "velocity": 2, "glitch": 0, "boom": 0}

# Ce versuri pune stilul pe ecran (subtitles.py)
LYRICS = {"curat": "karaoke", "pop": "pop", "beat": "3d", "glitch": "pop", "boom": "karaoke",
          "velocity": "pop", "natural": "karaoke"}

LABEL = {"curat": "curat", "pop": "versuri pop", "beat": "pe beat", "glitch": "glitch", "boom": "explozii",
         "velocity": "velocity", "natural": "natural"}


def assign_styles(plans: list[dict]) -> None:
    """Pune `style` pe fiecare plan: prima variantă din fiecare tip e pentru artist, repetările primesc stiluri de fan page."""
    seen: set = set()
    fan = 0
    for plan in plans:
        if plan["audio"] != "song":
            plan["style"] = "natural"
        elif plan["kind"] not in seen:
            plan["style"] = ARTIST_STYLE.get(plan["kind"], "curat")
        else:
            plan["style"] = FAN_STYLES[fan % len(FAN_STYLES)]
            fan += 1
        seen.add(plan["kind"])


def relative_beats(beat_list: list[float], song_start: float | None, length: float) -> list[float]:
    if song_start is None:
        return []
    return [round(b - song_start, 3) for b in beat_list if 0.05 <= b - song_start <= length - 0.1]


def _period(beats: list[float]) -> float:
    if len(beats) < 2:
        return 0.5
    gaps = sorted(b - a for a, b in zip(beats[:-1], beats[1:]))
    return max(0.25, min(1.2, gaps[len(gaps) // 2]))


def accents(beats: list[float], every: int = 4, after: float = 1.9, limit: int = 4) -> list[float]:
    """Începuturile de măsură (din `every` în `every` beat-uri), după hook: aici pun exploziile."""
    if not beats:
        return []
    picked = [b for i, b in enumerate(beats) if i % every == 0 and b >= after]
    if not picked:
        picked = [b for b in beats if b >= after][:1]
    return picked[:limit]


def _pulse(var: str, times: list[float], decay: float) -> str:
    """Suma de impulsuri care scad exponențial după fiecare moment din `times` (1 în moment, ~0 după 1/decay s)."""
    if not times:
        return "0"
    return "+".join(f"gte({var},{t:.3f})*exp(-{decay}*({var}-{t:.3f}))" for t in times)


def _windows(var: str, times: list[float], width: float) -> str:
    if not times:
        return "0"
    return "+".join(f"between({var},{t:.3f},{t + width:.3f})" for t in times)


def _zoom_shake(zoom_times: list[float], zoom_amp: float, shake_times: list[float], shake_px: float,
                base_zoom: float = 1.0) -> str:
    """Zoom punch-in (și tremur) cu `zoompan`, un cadru de ieșire pe fiecare cadru de intrare."""
    t = f"(on/{config.FPS})"
    z = f"{base_zoom}+{zoom_amp}*min(1,{_pulse(t, zoom_times, 9)})"
    if shake_times:
        s = f"{shake_px}*min(1,{_pulse(t, shake_times, 7)})"
        x = f"iw/2-(iw/zoom/2)+{s}*sin(on*2.1)"
        y = f"ih/2-(ih/zoom/2)+{s}*cos(on*1.7)"
    else:
        x, y = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    return f"zoompan=z='{z}':x='{x}':y='{y}':d=1:s={config.WIDTH}x{config.HEIGHT}:fps={config.FPS}"


def _flash(times: list[float], strength: float = 0.45, width: float = 0.14) -> str:
    if not times:
        return ""
    expr = "+".join(f"between(t,{c:.3f},{c + width:.3f})*(1-(t-{c:.3f})/{width})" for c in times)
    return f"eq=brightness='{strength}*min(1,{expr})':eval=frame"


def _burst_source(label: str, at: float) -> str:
    """O explozie de lumină (inel care se extinde, miez alb, scântei), generată la rezoluție mică și mărită."""
    dur = 0.8
    d = "(hypot(X-W/2,Y-H*0.45)/(W*0.5))"
    ring = f"exp(-pow(({d}-T*2.6)*5,2))*(1-T/{dur})"
    core = f"exp(-{d}*{d}*6)*exp(-T*7)"
    spark = f"gt(random(1),0.992)*lt({d},T*2.8)*(1-T/{dur})"

    def ch(r, c, s):
        return f"255*min(1,{r}*{ring}+{c}*{core}+{s}*{spark})"

    return (
        f"color=c=black:s=270x480:r={config.FPS}:d={dur},format=rgba,"
        f"geq=r='{ch(1, 1, 1)}':g='{ch(0.55, 1, 0.8)}':b='{ch(0.15, 0.85, 0.5)}':a='{ch(1, 1, 1)}',"
        f"scale={config.WIDTH}:{config.HEIGHT}:flags=bicubic,gblur=sigma=3,"
        f"setpts=PTS-STARTPTS+{at:.3f}/TB[{label}]"
    )


def video_graph(style: str, beats: list[float], cuts: list[float], length: float, src: str = "vc",
                out: str = "vfx") -> tuple[list[str], dict]:
    """Filtrele stilului, de la eticheta `src` la `out`. Returnează (filtre, ce s-a pus pe clip)."""
    style = style if style in POLISH else "curat"
    cut_times = [c for c in cuts if 0.2 < c < length - 0.2]
    info = {"style": style, "bursts": [], "effects": []}
    chain: list[str] = []
    extra: list[str] = []

    if style == "natural" or not beats and style != "boom":
        if style in ("beat", "glitch", "velocity") and cut_times:  # fără beat-uri: efectele merg pe tăieturi
            beats = cut_times
        else:
            return [f"[{src}]null[{out}]"], info

    if style == "curat":
        chain.append(_zoom_shake(beats[::4], 0.035, [], 0))
        first = [c for c in cut_times if c >= 1.9][:1]
        if first:
            chain.append(_flash(first, 0.25, 0.18))
        info["effects"] = ["zoom discret pe măsură", "flash la refren"]
    elif style == "pop":
        chain.append(_zoom_shake(beats[::2], 0.05, [], 0))
        info["effects"] = ["zoom pe beat"]
    elif style == "beat":
        chain.append(_zoom_shake(beats, 0.11, [], 0))
        chain.append(_flash(cut_times, 0.5, 0.12))
        info["effects"] = ["zoom puternic pe fiecare beat", "flash la fiecare tăietură"]
    elif style == "glitch":
        chain.append(_zoom_shake(beats[::2], 0.06, beats, 16, base_zoom=1.06))
        win = _windows("t", beats, 0.11)
        chain.append(f"rgbashift=rh=-16:bh=16:gv=6:enable='{win}'")
        chain.append(f"noise=alls=28:allf=t+u:enable='{win}'")
        info["effects"] = ["RGB split pe beat", "purici", "tremur"]
    elif style == "velocity":
        chain.append(_zoom_shake(beats, 0.09, beats, 22, base_zoom=1.07))
        chain.append(f"gblur=sigma=14:steps=1:enable='{_windows('t', beats, 0.07)}'")
        chain.append(_flash(cut_times[::2], 0.3, 0.1))
        info["effects"] = ["blur de viteză pe beat", "tremur", "zoom"]
    elif style == "boom":
        bursts = accents(beats) if beats else [c for c in cut_times if c >= 1.9][:3]
        info["bursts"] = bursts
        chain.append(_zoom_shake(bursts, 0.12, bursts, 26, base_zoom=1.06))
        if bursts:
            chain.append(_flash(bursts, 0.55, 0.16))
        info["effects"] = ["explozii de lumină", "flash", "tremur"]
        current = "fxa"
        graph = [f"[{src}]{','.join(c for c in chain if c)},format=yuv420p[{current}]"]
        for i, at in enumerate(bursts):
            graph.append(_burst_source(f"bo{i}", at))
            nxt = f"fxb{i}"
            graph.append(f"[{current}][bo{i}]overlay=eof_action=pass:format=auto[{nxt}]")
            current = nxt
        graph.append(f"[{current}]format=yuv420p[{out}]")
        return graph, info

    chain = [c for c in chain if c]
    if not chain:
        return [f"[{src}]null[{out}]"], info
    extra.append(f"[{src}]{','.join(chain)},format=yuv420p[{out}]")
    return extra, info
