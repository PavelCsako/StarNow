"""Împărțirea filmărilor în scene, extragerea cadrelor și analiza lor (fața, mișcarea, lumina).

PySceneDetect e varianta principală. Dacă lipsește, folosim un detector simplu pe OpenCV
(diferența de histogramă între cadre), ca worker-ul să meargă oricum.
"""

import tempfile
from pathlib import Path

import numpy as np

from . import media

try:  # PySceneDetect (din requirements.txt)
    from scenedetect import ContentDetector
    from scenedetect import detect as _sd_detect
except ImportError:  # pragma: no cover - rezerva pe OpenCV
    _sd_detect = None

try:
    import cv2
except ImportError:  # pragma: no cover
    cv2 = None


def duration(path: Path) -> float:
    return media.duration(path)


def detect(path: Path, min_len_s: float = 1.0, max_len_s: float = 12.0) -> list[tuple[float, float]]:
    """(start, end) în secunde pentru fiecare scenă.

    Scenele foarte lungi (de exemplu camera lăsată pornită între duble) se taie în bucăți de
    maximum `max_len_s`, ca etichetarea și potrivirea să aibă unde alege.
    """
    if _sd_detect is not None:
        found = [(s.get_seconds(), e.get_seconds()) for s, e in _sd_detect(str(path), ContentDetector())]
    else:
        found = _detect_opencv(path)
    if not found:  # fără tăieturi: tot fișierul e o singură scenă
        found = [(0.0, media.duration(path))]

    result = []
    for start, end in found:
        length = end - start
        pieces = max(1, int(np.ceil(length / max_len_s)))
        step = length / pieces
        for i in range(pieces):
            result.append((start + i * step, start + (i + 1) * step))
    return [(round(s, 2), round(e, 2)) for s, e in result if e - s >= min_len_s]


def _detect_opencv(path: Path, sample_fps: float = 5.0, threshold: float = 0.55) -> list[tuple[float, float]]:
    """Detector de rezervă: o tăietură acolo unde histograma de culoare se schimbă brusc."""
    if cv2 is None:
        return []
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(fps / sample_fps)))
    cuts, prev, index = [0.0], None, 0
    while cap.grab():
        if index % step == 0:
            ok, frame = cap.retrieve()
            if not ok:
                break
            hsv = cv2.cvtColor(cv2.resize(frame, (160, 90)), cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [32, 32], [0, 180, 0, 256])
            cv2.normalize(hist, hist)
            if prev is not None and cv2.compareHist(prev, hist, cv2.HISTCMP_CORREL) < threshold:
                cuts.append(index / fps)
            prev = hist
        index += 1
    cap.release()
    total = index / fps if index else media.duration(path)
    cuts.append(total)
    return [(a, b) for a, b in zip(cuts, cuts[1:]) if b - a > 0.2]


_cascade = None


def _face_detector():
    """Detectorul de fețe Haar din OpenCV 4.x. Fără el, crop-ul rămâne pe centru."""
    global _cascade
    if _cascade is None:
        folder = getattr(getattr(cv2, "data", None), "haarcascades", "")
        detector = cv2.CascadeClassifier(str(Path(folder) / "haarcascade_frontalface_default.xml")) if folder else None
        if detector is None or detector.empty():
            print("   (nu găsesc detectorul de fețe din OpenCV: crop pe centru; vezi opencv-python<5 în requirements.txt)")
            _cascade = False
        else:
            _cascade = detector
    return _cascade or None


def extract_frames(path: Path, start: float, end: float, count: int = 3, folder: Path | None = None) -> list[Path]:
    """Scoate `count` cadre JPG egal distanțate în scenă, micșorate la 768 px lățime (pentru LLM)."""
    folder = Path(folder or tempfile.mkdtemp(prefix="starnow_frames_"))
    folder.mkdir(parents=True, exist_ok=True)
    frames = []
    for i in range(count):
        t = start + (end - start) * (i + 1) / (count + 1)
        out = folder / f"{Path(path).stem}_{start:.2f}_{i}.jpg"
        if not out.exists():
            media.run([media.FFMPEG, "-y", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", str(path),
                       "-frames:v", "1", "-vf", "scale=768:-2", "-q:v", "4", str(out)])
        if out.exists():
            frames.append(out)
    return frames


def motion(path: Path, start: float, end: float, points: int = 3, gap_s: float = 0.2) -> float:
    """Cât se mișcă imaginea (0–1): diferența medie dintre cadre aflate la 0,2 s distanță."""
    if cv2 is None:
        return 0.0
    cap = cv2.VideoCapture(str(path))
    diffs = []
    for i in range(points):
        t = start + (end - start) * (i + 1) / (points + 1)
        pair = []
        for when in (t, t + gap_s):
            cap.set(cv2.CAP_PROP_POS_MSEC, when * 1000)
            ok, frame = cap.read()
            if ok:
                pair.append(cv2.resize(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY), (192, 108)).astype(np.float32))
        if len(pair) == 2:
            diffs.append(float(np.mean(np.abs(pair[0] - pair[1]))) / 255.0)
    cap.release()
    return float(np.mean(diffs)) if diffs else 0.0


def analyze_frames(frames: list[Path]) -> dict:
    """Ce se poate afla din cadre fără LLM: fața (poziția și mărimea), mișcarea, lumina, claritatea.

    Rezultatul ajută la crop (fața) și la etichetele de rezervă când LLM-ul e pe mock.
    """
    result = {"face_x": None, "face_size": 0.0, "motion": 0.0, "brightness": 0.0, "sharpness": 0.0}
    if cv2 is None or not frames:
        return result
    images = [img for img in (cv2.imread(str(f)) for f in frames) if img is not None]
    if not images:
        return result

    grays = [cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) for img in images]
    small = [cv2.resize(g, (192, 108)).astype(np.float32) for g in grays]
    if len(small) > 1:
        result["motion"] = float(np.mean([np.mean(np.abs(a - b)) for a, b in zip(small, small[1:])]) / 255.0)
    result["brightness"] = float(np.mean([g.mean() for g in grays]) / 255.0)
    result["sharpness"] = float(np.mean([cv2.Laplacian(g, cv2.CV_64F).var() for g in grays]))

    cascade = _face_detector()
    result["face_detector"] = cascade is not None
    if cascade is None:
        return result
    xs, sizes = [], []
    for gray in grays:
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
        if len(faces):
            x, y, w, h = max(faces, key=lambda r: r[2] * r[3])
            xs.append((x + w / 2) / gray.shape[1])
            sizes.append(h / gray.shape[0])
    if xs:
        result["face_x"] = float(np.median(xs))
        result["face_size"] = float(np.median(sizes))
    return result
