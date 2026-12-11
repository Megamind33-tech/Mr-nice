"""
The detector process: reads frames from the box's MediaMTX, finds players and the ball, tracks them, maps them onto
the pitch with the camera's calibration, and writes event suggestions to the box database for a person to review.
Run beside the agent: python -m rondo_box detect --config box.json
"""
from __future__ import annotations

import logging
import subprocess
import time
import uuid
from pathlib import Path

import numpy as np

from ..store import Store
from .detector import NullDetector, OnnxDetector
from .events import DEFAULT_THRESHOLDS, EventEngine
from .geometry import Pitch, fit_homography, reprojection_error_m, to_pitch
from .tracker import BallTracker, PlayerTracker

log = logging.getLogger("rondo_box.detect")


def frames(url: str, width: int, fps: float):
    """Yields (wall-clock ms, RGB frame) from an RTSP stream, sampled at fps and scaled to width (FFmpeg pipe)."""
    probe = subprocess.run(["ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                            "-of", "csv=p=0", url], capture_output=True, text=True, timeout=20).stdout.strip().splitlines()
    w0, h0 = (int(v) for v in probe[0].split(",")[:2])
    height = round(h0 * width / w0 / 2) * 2
    p = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-i", url, "-vf", f"fps={fps},scale={width}:{height}",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    size = width * height * 3
    step = 1000 / fps
    anchor, n = None, 0
    try:
        while True:
            buf = p.stdout.read(size)  # type: ignore[union-attr]
            if len(buf) < size:
                return
            # The fps filter emits a constant-rate stream, so frame n is n/fps after the first. Frames reach this pipe
            # in bursts; timing them by arrival would distort speeds. Re-anchor if the stream falls 2 s behind.
            now = time.time() * 1000
            if anchor is None or now - (anchor + n * step) > 2000:
                anchor, n = now, 0
            yield int(anchor + n * step), np.frombuffer(buf, dtype=np.uint8).reshape(height, width, 3)
            n += 1
    finally:
        p.kill()


class Pipeline:
    def __init__(self, cfg: dict, store: Store, detector=None):
        d = cfg.get("detector", {})
        self.cfg, self.store = cfg, store
        self.stream = d.get("camera", "main")
        cal = cfg.get("calibration", {}).get(self.stream)
        if not cal:
            raise SystemExit(f"no calibration for camera {self.stream}: add calibration.{self.stream} to box.json (see README)")
        self.width = int(d.get("frameWidth", 1280))
        scale = self.width / float(cal.get("imageWidth", self.width))
        img = [(x * scale, y * scale) for x, y in cal["image"]]
        self.h = fit_homography(img, [tuple(p) for p in cal["pitch"]])
        err = reprojection_error_m(self.h, img, cal["pitch"])
        log.info("calibration for %s: %d points, mean error %.2f m", self.stream, len(img), err)
        if err > 1.5:
            log.warning("calibration error above 1.5 m: check the marked points")
        self.pitch = Pitch(*cal.get("pitchSize", (105, 68)))
        self.detector = detector or (OnnxDetector(d["model"], d["modelPath"], float(d.get("minScore", 0.25))) if d.get("model") else NullDetector())
        self.players, self.ball = PlayerTracker(), BallTracker()
        self.engine = EventEngine(pitch=self.pitch, thresholds=self.thresholds())
        self.latency_ms = int(d.get("latencyMs", 300))
        self.stats = {"frames": 0, "infer_ms": 0.0}

    def thresholds(self) -> dict:
        """Box config, then the organiser's settings from the platform (kept by the agent), over the defaults."""
        t = {**DEFAULT_THRESHOLDS, **self.cfg.get("detector", {}).get("thresholds", {})}
        return {**t, **(self.store.get("thresholds") or {})}

    def camera_id(self) -> str | None:
        return next((c["id"] for c in self.store.get("cameras", []) if c["streamPath"] == self.stream), None)

    def process(self, t_ms: int, frame: np.ndarray) -> list:
        t0 = time.perf_counter()
        dets = self.detector.detect(frame)
        self.stats["infer_ms"] += (time.perf_counter() - t0) * 1000
        self.stats["frames"] += 1
        tracks = self.players.update(dets)
        people = [to_pitch(self.h, (((t.box[0] + t.box[2]) / 2), t.box[3])) for t in tracks]
        balls = [(to_pitch(self.h, d.foot), d.score) for d in dets if d.cls == "ball"]
        ball = self.ball.update(t_ms, [(p, s) for p, s in balls if self.pitch.inside(p, 3)])
        events = self.engine.step(t_ms, ball, [p for p in people if self.pitch.inside(p, 2)])
        for e in events:
            session = self.store.get("session")
            self.store.add_suggestion(id=str(uuid.uuid4()), kind=e.kind, confidence=e.confidence, at_ms=e.t_ms, camera_id=self.camera_id(),
                                      session_id=(session or {}).get("id"), model=self.detector.model_id, why=e.why, created_ms=int(time.time() * 1000))
            log.info("suggestion: %s %.0f%% (%s)", e.kind, e.confidence * 100, e.why)
        return events

    def run(self) -> None:
        url = f"{self.cfg.get('mediamtxRtsp', 'rtsp://127.0.0.1:8554')}/{self.stream}"
        fps = float(self.cfg.get("detector", {}).get("fps", 8))
        last_report = time.time()
        while True:
            try:
                for t_ms, frame in frames(url, self.width, fps):
                    self.process(t_ms - self.latency_ms, frame)
                    if time.time() - last_report > 60:
                        self.engine.thresholds = self.thresholds()
                        n = max(1, self.stats["frames"])
                        log.info("detector: %d frames, %.0f ms per frame (%s)", n, self.stats["infer_ms"] / n, self.detector.model_id)
                        self.stats, last_report = {"frames": 0, "infer_ms": 0.0}, time.time()
            except (OSError, ValueError, IndexError, subprocess.SubprocessError) as e:
                log.warning("camera %s unavailable for detection (%s), retrying", self.stream, e)
            time.sleep(2)


def main(cfg: dict) -> None:
    Pipeline(cfg, Store(Path(cfg.get("dataDir", "./box-data")).resolve())).run()
