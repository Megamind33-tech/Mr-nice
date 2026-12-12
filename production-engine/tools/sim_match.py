"""
Simulation harness for the AI pipeline (not a model test). A synthetic broadcast camera plays a scripted passage of
play; a colour test detector stands in for the neural network, so everything around the model (frames from MediaMTX,
calibration, tracking, event rules, review queue, sync, replays) runs for real and can be scored against known truth.

  python tools/sim_match.py camera --rtsp rtsp://127.0.0.1:8554/main --start-file start.txt
  python tools/sim_match.py detect --config box.json
  python tools/sim_match.py truth --start-file start.txt > truth.json
  python tools/sim_match.py calibration            # the calibration block for box.json
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rondo_box.vision.detector import Detection  # noqa: E402
from rondo_box.vision.geometry import fit_homography, to_pitch  # noqa: E402

W, H, FPS, LOOP = 1280, 720, 25, 60.0
# Camera on the halfway line looking at the right-hand half: pitch metres -> image pixels.
CAL_PITCH = [(52.5, 0), (105, 0), (105, 68), (52.5, 68), (88.5, 13.84), (88.5, 54.16)]
VIEW = fit_homography([(52.5, 0), (105, 0), (105, 68), (52.5, 68)], [(80, 690), (1240, 690), (1000, 120), (260, 120)])
CAL_IMAGE = [to_pitch(VIEW, p) for p in CAL_PITCH]

# (seconds, x, y): the ball's path through one loop.
PATH = [(0, 60, 34), (6, 75, 30), (9, 90, 31), (9.7, 105.6, 34), (14, 105.6, 34), (14.01, 52.5, 34), (20, 60, 34), (24, 85, 36),
        (24.9, 105.8, 40), (26, 106.5, 41), (34, 104.6, 67.2), (40, 104.6, 67.2), (40.01, 95, 45), (43, 95, 40),
        (43.7, 103, 35), (44.4, 97, 30), (50, 75, 30), (51, 72, 31), (57, 72, 31), (60, 60, 34)]
TRUTH = [("dangerous_attack", 8.7), ("shot", 9.0), ("goal", 9.65), ("shot", 24.0), ("near_miss", 24.85), ("corner", 34.0), ("shot", 43.0), ("save", 43.8), ("foul", 51.0)]
# (from, to, offset from the ball in metres, colour): players near the ball. Two of them contest it before the foul.
PLAYERS = [(48.5, 57, (-1.4, 0.3), (220, 30, 30)), (48.5, 57, (1.2, -0.6), (30, 30, 220))]


def ball_at(t: float) -> tuple[float, float]:
    t %= LOOP
    for (t0, x0, y0), (t1, x1, y1) in zip(PATH, PATH[1:]):
        if t0 <= t <= t1:
            f = (t - t0) / (t1 - t0)
            return x0 + f * (x1 - x0), y0 + f * (y1 - y0)
    return PATH[-1][1:]


def render(t: float, yy, xx) -> np.ndarray:
    f = np.empty((H, W, 3), np.uint8)
    f[:] = (35, 120, 45)
    for a, b in [((52.5, 0), (105, 0)), ((105, 0), (105, 68)), ((105, 68), (52.5, 68)), ((52.5, 68), (52.5, 0)),
                 ((88.5, 13.84), (88.5, 54.16)), ((88.5, 13.84), (105, 13.84)), ((88.5, 54.16), (105, 54.16))]:
        for s in np.linspace(0, 1, 400):
            x, y = to_pitch(VIEW, (a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])))
            if 0 <= x < W and 0 <= y < H:
                f[int(y), int(x)] = (200, 200, 200)
    bx, by = to_pitch(VIEW, ball_at(t))
    r = 4 + 4 * by / H
    f[(xx - bx) ** 2 + (yy - by) ** 2 <= r * r] = (255, 255, 255)
    for t0, t1, (dx, dy), colour in PLAYERS:
        if t0 <= t % LOOP <= t1:
            x, y = ball_at(t)
            px, py = to_pitch(VIEW, (x + dx, y + dy))  # the player's feet
            h = 18 + 30 * py / H
            f[int(py - h):int(py), int(px - h / 5):int(px + h / 5)] = colour
    return f


def camera(rtsp: str, start_file: str) -> None:
    yy, xx = np.mgrid[:H, :W]
    p = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-g", str(FPS), "-f", "rtsp", rtsp], stdin=subprocess.PIPE)
    start = time.time()
    Path(start_file).write_text(str(start))
    n = 0
    while True:
        t = n / FPS
        delay = start + t - time.time()
        if delay > 0:
            time.sleep(delay)
        p.stdin.write(render(t, yy, xx).tobytes())  # type: ignore[union-attr]
        n += 1


class BlobDetector:
    """Test double for a neural detector: finds the bright white ball by colour. Not for real footage."""
    model_id = "test-colour-blob"

    def detect(self, frame: np.ndarray) -> list[Detection]:
        mask = (frame[:, :, 0] > 235) & (frame[:, :, 1] > 235) & (frame[:, :, 2] > 235)
        ys, xs = np.nonzero(mask)
        out = []
        if len(xs) >= 6:
            out.append(Detection("ball", (float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max())), 0.9))
        for colour in {c for *_, c in PLAYERS}:
            ys, xs = np.nonzero(np.all(np.abs(frame.astype(np.int16) - colour) < 60, axis=2))  # video compression shifts colours
            if len(xs) >= 20:
                out.append(Detection("person", (float(xs.min()), float(ys.min()), float(xs.max()) + 1, float(ys.max()) + 1), 0.9))
        return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["camera", "detect", "truth", "calibration"])
    ap.add_argument("--rtsp", default="rtsp://127.0.0.1:8554/main")
    ap.add_argument("--start-file", default="start.txt")
    ap.add_argument("--config", default="box.json")
    ap.add_argument("--loops", type=int, default=1)
    a = ap.parse_args()
    if a.cmd == "camera":
        camera(a.rtsp, a.start_file)
    elif a.cmd == "calibration":
        print(json.dumps({"image": [[round(x, 1), round(y, 1)] for x, y in CAL_IMAGE], "pitch": CAL_PITCH, "imageWidth": W}))
    elif a.cmd == "truth":
        start = float(Path(a.start_file).read_text()) * 1000
        print(json.dumps([{"kind": k, "t_ms": round(start + (s + i * LOOP) * 1000)} for i in range(a.loops) for k, s in TRUTH]))
    else:
        import logging
        from rondo_box.store import Store
        from rondo_box.vision.runner import Pipeline
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
        cfg = json.loads(Path(a.config).read_text())
        Pipeline(cfg, Store(Path(cfg.get("dataDir", "./box-data")).resolve()), detector=BlobDetector()).run()


if __name__ == "__main__":
    main()
