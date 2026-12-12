"""Filmări și piesă FICTIVE, ca să testezi worker-ul fără material real (regulament, Art. 9.5).

    python make_test_media.py                      # scrie în input/test/ (separat de filmările reale)
    python make_test_media.py --artist Zodier --title "Piesă demo"

Ce face:
- piesa.mp3: o piesă sintetizată (136 s, 120 BPM): tobe, bas, acorduri și o melodie pe care o „cântă” artistul
- take_01…04.mp4: duble pe playback (piesa se aude în filmare, cu zgomot de cameră), cu tăieturi de cadru:
  dans (cadru larg, multă mișcare) și close-up (fața mare, gura se mișcă pe melodie)
- bts_01.mp4 (vorbit, fără piesă), blooper_01.mp4 (piesa pornește și se oprește, râsete), broll_01.mp4 (atmosferă)
- campaign.json: datele campaniei pentru `python main.py --local` (versuri cu timpi, snippeturi ca în seed)
Pe fiecare cadru scrie „DEMO FICTIV” și secunda din piesă, ca să verifici lip-sync-ul pe clipurile finale.
"""

import argparse
import json
import subprocess
import tempfile
import wave
from datetime import date, timedelta
from pathlib import Path

import cv2
import numpy as np

from pipeline import config

SR = 44100
BPM = 120
SONG_LEN = 136.0
W, H, FPS = 1280, 720, 30
TEST_CAMPAIGN = "test"  # nu se amestecă cu filmările reale din input/<id campanie>/

LYRICS = """[00:15.00] Orașul doarme, noi nu
[00:19.00] Luminile ne țin de mână
[00:23.00] Pașii noștri bat pe ritm
[00:27.00] Și noaptea abia începe
[00:31.00] Nu mă întreba unde mergem
[00:45.00] Hai, mai stai un pic
[00:49.00] Totul sună ca prima oară
[00:53.00] Hai, mai stai un pic
[00:57.00] Până se aprinde ziua
[01:02.00] Ridică mâna sus
[01:06.00] Și lasă-te dus
[02:00.00] Încă o dată, încă o dată
[02:04.00] Tot orașul cântă cu noi"""

SNIPPETS = [
    {"type": "verse", "start_s": 15.0, "end_s": 30.0, "label": "Strofa 1"},
    {"type": "chorus", "start_s": 45.0, "end_s": 60.0, "label": "Refren"},
    {"type": "hook", "start_s": 62.0, "end_s": 70.0, "label": "Hook: gestul"},
    {"type": "drop", "start_s": 120.0, "end_s": 128.0, "label": "Drop"},
]

# fișier, de unde începe piesa în filmare (None = fără piesă), durata, cadrele: (început, tip, culoare BGR, poziția feței)
TAKES = [
    ("take_01.mp4", 42.0, 32.0, [(0, "dance", (60, 30, 20), 0.5), (8, "closeup", (40, 70, 30), 0.38),
                                 (16, "dance", (90, 40, 90), 0.5), (24, "closeup", (30, 30, 80), 0.62)]),
    ("take_02.mp4", 12.0, 30.0, [(0, "closeup", (70, 50, 20), 0.42), (10, "wide", (20, 60, 60), 0.5),
                                 (20, "closeup", (50, 20, 50), 0.58)]),
    ("take_03.mp4", 104.0, 26.0, [(0, "dance", (20, 20, 90), 0.5), (9, "dance", (90, 60, 10), 0.5),
                                  (18, "dance", (40, 90, 40), 0.5)]),
    ("take_04.mp4", 44.5, 20.0, [(0, "closeup", (80, 40, 40), 0.65), (10, "dance", (30, 80, 90), 0.5)]),
    ("bts_01.mp4", None, 28.0, [(0, "talk", (50, 50, 50), 0.45), (14, "talk", (35, 55, 70), 0.55)]),
    ("blooper_01.mp4", 45.0, 9.0, [(0, "laugh", (60, 40, 70), 0.5)]),
    ("broll_01.mp4", None, 10.0, [(0, "broll", (15, 15, 25), 0.5)]),
]


# ─────────────────────────── Piesa ───────────────────────────

def _env(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / decay)


def make_song(seed: int = 7) -> tuple[np.ndarray, np.ndarray]:
    """Piesa (stereo) și anvelopa melodiei (cât de „deschisă” e gura, la 100 Hz)."""
    rng = np.random.default_rng(seed)
    n = int(SONG_LEN * SR)
    mix = np.zeros(n, dtype=np.float64)
    lead_env = np.zeros(n, dtype=np.float64)
    beat = 60.0 / BPM
    chords = [(110.0, 130.81, 164.81), (87.31, 110.0, 130.81), (130.81, 164.81, 196.0), (98.0, 123.47, 146.83)]
    scale = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33]

    for i in range(int(SONG_LEN / beat)):
        t0 = i * beat
        s = int(t0 * SR)
        section = "intro" if t0 < 15 else "drop" if 120 <= t0 < 128 else "chorus" if 45 <= t0 < 70 else "verse"
        # tobe
        k = int(0.25 * SR)
        tt = np.arange(k) / SR
        kick = np.sin(2 * np.pi * (45 + 70 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14)
        mix[s:s + k] += (1.0 if section != "drop" else 1.4) * kick[: max(0, min(k, n - s))]
        if i % 2 == 1:
            m = int(0.12 * SR)
            mix[s:s + m] += 0.35 * rng.standard_normal(m)[: max(0, min(m, n - s))] * _env(m, 0.001, 0.04)[: max(0, min(m, n - s))]
        h = int((t0 + beat / 2) * SR)
        m = int(0.04 * SR)
        if h + m < n:
            mix[h:h + m] += 0.12 * np.diff(rng.standard_normal(m + 1)) * _env(m, 0.0005, 0.01)
        # bas și acorduri (un acord pe măsură)
        root, third, fifth = chords[(i // 4) % 4]
        seg = int(beat * SR)
        tt = np.arange(seg) / SR
        if s + seg <= n:
            mix[s:s + seg] += 0.30 * np.sign(np.sin(2 * np.pi * root / 2 * tt)) * _env(seg, 0.005, 0.3) * 0.6
            pad = sum(np.sin(2 * np.pi * f * tt) for f in (root, third, fifth)) / 3
            mix[s:s + seg] += 0.10 * pad
        # melodia „cântată” (o notă aleatoare pe beat: fiecare bucată din piesă e unică)
        if section != "intro" and s + seg <= n:
            f = scale[rng.integers(len(scale))] * (2 if section == "chorus" else 1)
            vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * tt)
            env = _env(seg, 0.02, 0.25)
            voice = (np.sin(2 * np.pi * f * vib * tt) + 0.4 * np.sin(4 * np.pi * f * vib * tt)) * env
            mix[s:s + seg] += (0.32 if section == "chorus" else 0.22) * voice
            lead_env[s:s + seg] = np.maximum(lead_env[s:s + seg], env)

    mix /= np.max(np.abs(mix)) * 1.12
    stereo = np.stack([mix, np.roll(mix, 30)], axis=1)
    hop = SR // 100
    env100 = lead_env[: len(lead_env) // hop * hop].reshape(-1, hop).mean(axis=1)
    return stereo, env100


def write_wav(path: Path, audio: np.ndarray) -> None:
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ─────────────────────────── Sunetul din filmări ───────────────────────────

def room_audio(song: np.ndarray | None, start: float | None, length: float, kind: str, rng) -> np.ndarray:
    n = int(length * SR)
    out = 0.01 * rng.standard_normal((n, 2))  # zgomotul camerei
    if song is not None and start is not None:
        a = int(start * SR)
        part = song[a:a + n].copy()
        if kind == "laugh":  # bloopers: piesa se oprește după 3 secunde
            part[int(3 * SR):] = 0
        part = 0.55 * part + 0.18 * np.roll(part, int(0.045 * SR), axis=0)  # boxe + ecou de cameră
        out[: len(part)] += part
    if kind in {"talk", "laugh"}:  # vorbit / râsete: zgomot modulat în silabe
        t = np.arange(n) / SR
        syll = np.clip(np.sin(2 * np.pi * (4.0 if kind == "talk" else 6.5) * t + 2 * np.sin(2 * np.pi * 0.3 * t)), 0, 1) ** 2
        tone = np.sin(2 * np.pi * (180 + 40 * np.sin(2 * np.pi * 0.7 * t)) * t)
        voice = (0.5 * tone + 0.5 * np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same")) * syll
        start_voice = int(3 * SR) if kind == "laugh" else 0
        out[start_voice:] += 0.3 * voice[start_voice:, None]
    if kind == "broll":
        out += 0.03 * np.convolve(rng.standard_normal(n), np.ones(200) / 200, "same")[:, None] * 6
    return out


# ─────────────────────────── Imaginea ───────────────────────────

def draw_face(img, cx: int, cy: int, r: int, mouth: float) -> None:
    cv2.ellipse(img, (cx, cy), (int(r * 0.8), r), 0, 0, 360, (150, 175, 215), -1, cv2.LINE_AA)  # fața
    cv2.ellipse(img, (cx, cy - int(r * 0.55)), (int(r * 0.82), int(r * 0.5)), 0, 180, 360, (30, 30, 40), -1, cv2.LINE_AA)  # părul
    for side in (-1, 1):
        ex = cx + side * int(r * 0.32)
        cv2.ellipse(img, (ex, cy - int(r * 0.12)), (int(r * 0.15), int(r * 0.08)), 0, 0, 360, (250, 250, 250), -1, cv2.LINE_AA)
        cv2.circle(img, (ex, cy - int(r * 0.12)), int(r * 0.07), (40, 30, 20), -1, cv2.LINE_AA)
        cv2.line(img, (ex - int(r * 0.17), cy - int(r * 0.3)), (ex + int(r * 0.17), cy - int(r * 0.32)), (30, 30, 40), max(2, r // 25), cv2.LINE_AA)
    cv2.line(img, (cx, cy - int(r * 0.05)), (cx - int(r * 0.06), cy + int(r * 0.22)), (110, 130, 170), max(2, r // 30), cv2.LINE_AA)
    cv2.ellipse(img, (cx, cy + int(r * 0.48)), (int(r * 0.26), max(2, int(r * 0.22 * mouth))), 0, 0, 360, (40, 30, 120), -1, cv2.LINE_AA)


def draw_frame(kind: str, color, face_pos: float, t_shot: float, song_t: float | None, mouth: float, rng_seed: int) -> np.ndarray:
    img = np.empty((H, W, 3), np.uint8)
    img[:] = color
    for i in range(6):  # lumini în fundal, care se mișcă încet
        x = int((i * 230 + 40 * t_shot * (1 + i % 3)) % (W + 200)) - 100
        cv2.circle(img, (x, 150 + 70 * (i % 3)), 50 + 10 * (i % 4), tuple(min(255, c + 60) for c in color), -1, cv2.LINE_AA)
    if kind in {"dance", "wide", "talk", "laugh"}:
        bounce = {"dance": 90, "wide": 10, "talk": 6, "laugh": 25}[kind]
        cx = int(W * face_pos + bounce * np.sin(2 * np.pi * (BPM / 60) * t_shot / 2))
        cy = int(H * 0.58 + (bounce / 3) * abs(np.sin(2 * np.pi * (BPM / 60) * t_shot)))
        if kind == "laugh":
            cx += int(rng_seed % 7 - 3) * 4
        cv2.rectangle(img, (cx - 70, cy), (cx + 70, cy + 260), (90, 60, 160), -1, cv2.LINE_AA)
        arm = 60 * np.sin(2 * np.pi * (BPM / 60) * t_shot) if kind == "dance" else 10
        cv2.line(img, (cx - 70, cy + 30), (cx - 150, int(cy - 40 + arm)), (150, 175, 215), 22, cv2.LINE_AA)
        cv2.line(img, (cx + 70, cy + 30), (cx + 150, int(cy - 40 - arm)), (150, 175, 215), 22, cv2.LINE_AA)
        draw_face(img, cx, cy - 75, 72, mouth)
    elif kind == "closeup":
        draw_face(img, int(W * face_pos + 6 * np.sin(t_shot)), int(H * 0.52), 250, mouth)
    elif kind == "broll":
        for i in range(25):
            x = int((i * 97 + 25 * t_shot * (1 + i % 4)) % W)
            cv2.circle(img, (x, 80 + (i * 53) % (H - 160)), 8 + i % 12, (60 + i * 7 % 150, 120, 220), -1, cv2.LINE_AA)
    cv2.putText(img, "DEMO FICTIV", (W // 2 - 150, 60), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 255), 2, cv2.LINE_AA)
    if song_t is not None:
        cv2.putText(img, f"piesa {song_t:6.2f} s", (W // 2 - 150, H - 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2, cv2.LINE_AA)
    return img


def make_video(path: Path, song: np.ndarray, env100: np.ndarray, start: float | None, length: float, shots, rng) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        kind_first = shots[0][1]
        write_wav(wav, room_audio(song if start is not None else None, start, length, kind_first, rng))
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
               "-r", str(FPS), "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264",
               "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
               "-shortest", "-movflags", "+faststart", str(path)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        frames = int(length * FPS)
        for f in range(frames):
            t = f / FPS
            shot = max((s for s in shots if s[0] <= t), key=lambda s: s[0])
            song_t = start + t if start is not None and not (shot[1] == "laugh" and t > 3) else None
            if song_t is not None:
                mouth = float(env100[min(len(env100) - 1, int(song_t * 100))])
            elif shot[1] in {"talk", "laugh"}:
                mouth = 0.5 + 0.5 * np.sin(2 * np.pi * 4 * t) ** 2
            else:
                mouth = 0.1
            proc.stdin.write(draw_frame(shot[1], shot[2], shot[3], t - shot[0], song_t, 0.15 + 0.85 * mouth, f).tobytes())
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError(f"FFmpeg n-a putut scrie {path.name}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--campaign", default=TEST_CAMPAIGN)
    parser.add_argument("--artist", default="Zodier")
    parser.add_argument("--title", default="Piesă demo")
    args = parser.parse_args()

    folder = config.INPUT_DIR / args.campaign
    folder.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(11)
    print("Piesa…")
    song, env100 = make_song()
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "piesa.wav"
        write_wav(wav, song)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libmp3lame", "-b:a", "192k",
                        str(folder / "piesa.mp3")], check=True)
    for name, start, length, shots in TAKES:
        print(f"{name}…")
        make_video(folder / name, song, env100, start, length, shots, rng)

    campaign = {
        "_nota": "Date FICTIVE pentru teste (regulament, Art. 9.5). Piesa și filmările sunt generate de make_test_media.py.",
        "campaign_id": args.campaign,
        "artist": args.artist,
        "song_title": args.title,
        "song_path": "piesa.mp3",
        "lyrics": LYRICS,
        "release_date": str(date.today() + timedelta(days=5)),
        "days_before": 10,
        "days_after": 10,
        "snippets": SNIPPETS,
        "fan_pages": ["@fanpage.demo.a", "@fanpage.demo.b", "@fanpage.demo.c"],
    }
    (folder / "campaign.json").write_text(json.dumps(campaign, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Gata: {folder}")


if __name__ == "__main__":
    main()
