"""Stilurile vizuale ale clipurilor: efecte pe beat, tranziții, explozii de lumină, totul din FFmpeg.

Nu folosim modele grele și nici fișiere descărcate: exploziile sunt generate din cod (filtrul `geq`),
deci nu avem licențe de verificat. Textele (versuri pop, 3D, cuvântul uriaș, „REC”) sunt în subtitles.py.

| Stil      | Pentru              | Ce face                                                                       |
|-----------|---------------------|-------------------------------------------------------------------------------|
| curat     | artist              | zoom discret pe măsură, tranziții „morph” (dizolvare), versuri karaoke         |
| pop       | artist              | zoom pe beat, tranziții care alunecă, versuri cuvânt cu cuvânt care „sar”      |
| cinematic | artist (POV)        | împingere lentă în cadru, benzi de film, culori teal & orange, grăunte, vinietă |
| beat      | fan page            | zoom puternic pe fiecare beat, flash la tăieturi, tranziții zoom, versuri 3D   |
| glitch    | fan page            | RGB split și purici pe beat, tremur, tranziții pixelate                        |
| boom      | fan page            | explozii de lumină pe începutul măsurilor, flash, tremur, cuvântul uriaș       |
| velocity  | fan page            | tremur, blur de viteză, tranziții cu blur de mișcare                           |
| drop      | fan page            | „așteaptă”: întunecat și blurat, 3-2-1 pe beat, apoi drop cu explozie și strobe |
| dream     | fan page            | urme de lumină, strălucire, culori calde, tranziții radiale și dizolvări       |
| vhs       | behind the scenes   | cameră video: REC, timecode, colțuri, culori și linii de VHS                   |
| natural   | rezervă             | fără efecte                                                                   |

Tranzițiile (`xfade`) cad pe tăieturi, care sunt pe beat; durata totală și sincronizarea cu piesa rămân
neschimbate (vezi editor.py). Toate expresiile primesc timpul clipului (0 = începutul clipului).
"""

from . import config

# Stilurile pentru clipurile artistului (prima variantă din fiecare tip) și rotația pentru fan page-uri
ARTIST_STYLE = {"lipsync": "curat", "pov": "cinematic", "teaser": "pop", "challenge": "pop", "countdown": "curat"}
FAN_STYLES = ["spotlight", "drop", "boom", "glitch", "dream", "beat", "velocity"]
# Stilurile lustruite (contul artistului) și cele cu efecte puternice (fan page-uri)
ARTIST_LOOK = {"curat", "pop", "cinematic", "vhs", "natural"}
ORIGINAL_STYLES = {"vhs", "natural", "cinematic"}  # merg și fără beat-uri (sunetul original)

# Cât de „lustruit” e stilul: intră în scorul de potențial (contul artistului vrea clipuri curate)
POLISH = {"curat": 8, "cinematic": 8, "pop": 6, "natural": 4, "vhs": 5, "dream": 4, "beat": 3, "drop": 3,
          "velocity": 2, "glitch": 0, "boom": 0, "spotlight": 5}

# Ce versuri pune stilul pe ecran (subtitles.py)
LYRICS = {"curat": "karaoke", "pop": "pop", "cinematic": "karaoke", "beat": "3d", "glitch": "pop",
          "boom": "karaoke", "velocity": "pop", "drop": "3d", "dream": "pop", "vhs": "karaoke", "natural": "karaoke",
          "spotlight": "pop"}

LABEL = {"curat": "curat", "pop": "versuri pop", "cinematic": "cinematic", "beat": "pe beat", "glitch": "glitch",
         "boom": "explozii", "velocity": "velocity", "drop": "drop", "dream": "dream", "vhs": "cameră VHS",
         "natural": "natural", "spotlight": "alb-negru → culoare"}

# Tranzițiile dintre cadre (xfade) și durata lor, pe stil. „dissolve” și „fade” seamănă cu Morph din PowerPoint.
TRANSITIONS = {
    "curat": (["dissolve", "fade"], 0.30),
    "pop": (["smoothup", "smoothleft", "smoothright"], 0.25),
    "cinematic": (["fadeblack", "dissolve"], 0.40),
    "beat": (["zoomin"], 0.18),
    "glitch": (["pixelize", "hrslice", "hlslice"], 0.20),
    "boom": (["fadewhite", "circleopen"], 0.20),
    "velocity": (["hblur", "squeezeh", "wipeup"], 0.16),
    "drop": (["zoomin", "fadewhite"], 0.15),
    "dream": (["radial", "dissolve", "circleopen"], 0.45),
    "vhs": (["fadegrays", "hrslice"], 0.25),
    "natural": ([], 0.0),
    "spotlight": (["fadewhite", "circleopen"], 0.20),
}


def assign_styles(plans: list[dict]) -> None:
    """Pune `style` pe fiecare plan: prima variantă din fiecare tip e pentru artist, repetările primesc stiluri de fan page."""
    fan = 0
    for plan in plans:
        if plan["audio"] != "song":
            plan["style"] = "vhs"  # behind the scenes și bloopers: arată ca filmat cu camera de pe platou
        elif plan.get("role", "artist") == "artist":
            plan["style"] = ARTIST_STYLE.get(plan["kind"], "curat")
        else:
            plan["style"] = FAN_STYLES[fan % len(FAN_STYLES)]
            fan += 1


def transition(style: str, index: int) -> tuple[str | None, float]:
    names, dur = TRANSITIONS.get(style, ([], 0.0))
    return (names[index % len(names)], dur) if names else (None, 0.0)


def relative_beats(beat_list: list[float], song_start: float | None, length: float) -> list[float]:
    if song_start is None:
        return []
    return [round(b - song_start, 3) for b in beat_list if 0.05 <= b - song_start <= length - 0.1]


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
                base_zoom: float = 1.0, push: float = 0.0, length: float = 10.0) -> str:
    """Zoom punch-in (și tremur) cu `zoompan`, un cadru de ieșire pe fiecare cadru de intrare.

    `push`: cât crește zoom-ul lent, de la începutul la sfârșitul clipului (împingere în cadru, ca la film).
    """
    t = f"(on/{config.FPS})"
    z = f"{base_zoom}+{zoom_amp}*min(1,{_pulse(t, zoom_times, 9)})"
    if push:
        z += f"+{push}*min(1,{t}/{max(1.0, length):.2f})"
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


def _bursts(graph: list[str], current: str, times: list[float], prefix: str) -> str:
    for i, at in enumerate(times):
        graph.append(_burst_source(f"{prefix}b{i}", at))
        nxt = f"{prefix}o{i}"
        graph.append(f"[{current}][{prefix}b{i}]overlay=eof_action=pass:format=auto[{nxt}]")
        current = nxt
    return current


def _camcorder() -> list[str]:
    """Colțurile de vizor ale camerei video (VHS), ca linii albe în colțuri."""
    W, H, m, L, T = config.WIDTH, config.HEIGHT, 70, 110, 6
    boxes = []
    for x, y, dx, dy in ((m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)):
        bx = x if dx > 0 else x - L
        by = y if dy > 0 else y - T
        boxes.append(f"drawbox=x={bx}:y={by}:w={L}:h={T}:color=white@0.85:t=fill")
        bx = x if dx > 0 else x - T
        by = y if dy > 0 else y - L
        boxes.append(f"drawbox=x={bx}:y={by}:w={T}:h={L}:color=white@0.85:t=fill")
    return boxes


def _ass_event(start: float, end: float, text: str, layer: int = 5) -> str:
    from . import subtitles  # import aici, ca modulele să nu se importe unul pe altul la pornire
    return subtitles._event(start, end, "Impact", text, layer=layer)


def video_graph(style: str, beats: list[float], cuts: list[float], length: float, src: str = "vc",
                out: str = "vfx") -> tuple[list[str], dict]:
    """Filtrele stilului, de la eticheta `src` la `out`. Returnează (filtre, ce s-a pus pe clip).

    `info["ass"]`: rânduri ASS în plus (REC, timecode, 3-2-1), pe care editor.py le dă la subtitles.build.
    """
    style = style if style in POLISH else "curat"
    cut_times = [c for c in cuts if 0.2 < c < length - 0.2]
    info: dict = {"style": style, "bursts": [], "effects": [], "ass": []}
    chain: list[str] = []

    if not beats and style not in ORIGINAL_STYLES and style != "boom":
        beats = cut_times  # fără beat-uri (fără piesă): efectele merg pe tăieturi
    if style == "natural" or (not beats and style not in ORIGINAL_STYLES and style != "boom"):
        return [f"[{src}]null[{out}]"], info

    if style == "curat":
        chain.append(_zoom_shake(beats[::4], 0.035, [], 0, push=0.04, length=length))
        first = [c for c in cut_times if c >= 1.9][:1]
        chain.append(_flash(first, 0.25, 0.18))
        info["effects"] = ["tranziții morph", "zoom discret pe măsură", "flash la refren"]
    elif style == "pop":
        chain.append(_zoom_shake(beats[::2], 0.05, [], 0))
        info["effects"] = ["zoom pe beat", "tranziții care alunecă"]
    elif style == "spotlight":
        reveal = next((b for b in beats if b >= 1.5), min(1.8, length / 3))
        chain.append(_zoom_shake(beats[::2], 0.065, [], 0, push=0.04, length=length))
        chain.append(f"hue=s=0:enable='lt(t,{reveal:.3f})'")
        chain.append("eq=contrast=1.10:saturation=1.15")
        chain.append(_flash([reveal], 0.42, 0.14))
        info["effects"] = ["intro alb-negru", "culoare pe beat", "flash la schimbare"]
    elif style == "cinematic":
        chain.append(_zoom_shake([], 0, [], 0, base_zoom=1.0, push=0.12, length=length))
        chain.append("colorbalance=rs=-0.06:gs=-0.01:bs=0.09:rh=0.09:gh=0.02:bh=-0.07")
        chain.append("eq=contrast=1.08:saturation=1.12")
        chain.append("vignette=angle=PI/5")
        chain.append("noise=alls=7:allf=t")
        bar = 150
        chain.append(f"drawbox=x=0:y=0:w=iw:h={bar}:color=black:t=fill")
        chain.append(f"drawbox=x=0:y=ih-{bar}:w=iw:h={bar}:color=black:t=fill")
        info["effects"] = ["împingere lentă în cadru", "benzi de film", "culori de film", "tranziții lente"]
    elif style == "beat":
        chain.append(_zoom_shake(beats, 0.11, [], 0))
        chain.append(_flash(cut_times, 0.5, 0.12))
        info["effects"] = ["zoom puternic pe fiecare beat", "flash la tăieturi", "tranziții zoom", "versuri 3D"]
    elif style == "glitch":
        chain.append(_zoom_shake(beats[::2], 0.06, beats, 16, base_zoom=1.06))
        win = _windows("t", beats, 0.11)
        chain.append(f"rgbashift=rh=-16:bh=16:gv=6:enable='{win}'")
        chain.append(f"noise=alls=28:allf=t+u:enable='{win}'")
        info["effects"] = ["RGB split pe beat", "purici", "tremur", "tranziții pixelate"]
    elif style == "velocity":
        chain.append(_zoom_shake(beats, 0.09, beats, 22, base_zoom=1.07))
        chain.append(f"gblur=sigma=14:steps=1:enable='{_windows('t', beats, 0.07)}'")
        chain.append(_flash(cut_times[::2], 0.3, 0.1))
        info["effects"] = ["blur de viteză pe beat", "tremur", "tranziții cu blur de mișcare"]
    elif style == "vhs":
        chain.append("chromashift=cbh=5:crh=-5")
        chain.append("eq=saturation=1.3:contrast=1.06:brightness=0.02")
        chain.append("noise=alls=14:allf=t")
        chain.append("drawgrid=w=iw:h=6:t=2:c=black@0.22")
        chain += _camcorder()
        events = []
        for k in range(int(length) + 1):  # „● REC” care clipește și timecode-ul care curge
            a, b = float(k), min(length, k + 1.0)
            if b - a < 0.05:
                continue
            dot = "{\\1c&H002020FF&}●" if k % 2 == 0 else "{\\alpha&HFF&}●{\\alpha&H00&}"
            events.append(_ass_event(a, b, f"{{\\an7\\pos(120,110)\\fs50\\bord2}}{dot} {{\\1c&H00FFFFFF&}}REC", 6))
            events.append(_ass_event(a, b, f"{{\\an9\\pos(960,1770)\\fs44\\bord2}}00:00:{k:02d}", 6))
        info["ass"] = events
        info["effects"] = ["cameră VHS", "REC și timecode", "linii de VHS"]
    elif style == "dream":
        chain.append(_zoom_shake(beats[::4], 0.04, [], 0, push=0.06, length=length))
        chain.append("eq=saturation=1.25:gamma=1.05")
        chain.append("colorbalance=rh=0.07:bh=-0.02:rs=0.03")
        chain.append("lagfun=decay=0.8")
        info["effects"] = ["urme de lumină", "strălucire", "tranziții radiale"]
        # strălucirea: blur pe o copie micșorată (rapid), mărită la loc și pusă peste cu „screen”
        graph = [f"[{src}]{','.join(chain)},format=yuv420p,split=2[dra][drb]",
                 f"[drb]scale=270:480,gblur=sigma=6,scale={config.WIDTH}:{config.HEIGHT}[drg]",
                 f"[dra][drg]blend=all_mode=screen:all_opacity=0.35,format=yuv420p[{out}]"]
        return graph, info
    elif style in ("boom", "drop"):
        if style == "drop":
            after = [b for b in beats if b >= 2.4] or beats
            drop_t = (accents(beats, after=2.4, limit=1) or after[:1] or [length / 2])[0]
            before = [b for b in beats if b < drop_t][-3:]
            post = [b for b in beats if b > drop_t][:6]
            bursts = [drop_t]
            chain.append(_zoom_shake(post[::2] + [drop_t], 0.12, [drop_t] + post[:2], 28, base_zoom=1.06,
                                     push=0.0))
            chain.append(f"eq=brightness=-0.16:saturation=0.35:enable='lt(t,{drop_t:.3f})'")
            chain.append(f"gblur=sigma=7:enable='lt(t,{drop_t:.3f})'")
            chain.append(_flash([drop_t], 0.7, 0.2))
            chain.append(f"negate=enable='{_windows('t', post[1::2], 0.06)}'")
            events = []
            for i, b in enumerate(before):  # 3, 2, 1 pe ultimele beat-uri dinaintea drop-ului
                n = len(before) - i
                end = before[i + 1] if i + 1 < len(before) else drop_t
                events.append(_ass_event(b, end, "{\\an5\\pos(540,960)\\fscx160\\fscy160"
                                         "\\t(0,120,\\fscx100\\fscy100)\\1c&H00FFFFFF&\\3c&H00D84FFF&}" + str(n)))
            info["ass"] = events
            info["drop"] = drop_t
            info["effects"] = ["așteptare întunecată", "3-2-1 pe beat", "drop cu explozie", "strobe"]
        else:
            bursts = accents(beats) if beats else [c for c in cut_times if c >= 1.9][:3]
            chain.append(_zoom_shake(bursts, 0.12, bursts, 26, base_zoom=1.06))
            chain.append(_flash(bursts, 0.55, 0.16))
            info["effects"] = ["explozii de lumină", "flash", "tremur"]
        info["bursts"] = bursts
        graph = [f"[{src}]{','.join(c for c in chain if c)},format=yuv420p[fxa]"]
        current = _bursts(graph, "fxa", bursts, "x")
        graph.append(f"[{current}]format=yuv420p[{out}]")
        return graph, info

    chain = [c for c in chain if c]
    if not chain:
        return [f"[{src}]null[{out}]"], info
    return [f"[{src}]{','.join(chain)},format=yuv420p[{out}]"], info
