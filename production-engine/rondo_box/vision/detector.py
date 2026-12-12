"""
Detector abstraction. A detector turns an RGB frame into boxes for players and the ball. Swapping models is a
config change: any ONNX model in the register with a supported output format works.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from importlib import resources
from pathlib import Path
from typing import Protocol

import numpy as np


@dataclass(frozen=True)
class Detection:
    cls: str            # "person" | "ball"
    box: tuple[float, float, float, float]  # x1, y1, x2, y2 in frame pixels
    score: float

    @property
    def foot(self) -> tuple[float, float]:
        """Ground contact point: bottom centre for a player, centre for the ball."""
        x1, y1, x2, y2 = self.box
        return ((x1 + x2) / 2, y2 if self.cls == "person" else (y1 + y2) / 2)


class Detector(Protocol):
    model_id: str

    def detect(self, frame: np.ndarray) -> list[Detection]: ...


class NullDetector:
    """Detects nothing. Lets the pipeline run (and be tested) without a model."""
    model_id = "none"

    def detect(self, frame: np.ndarray) -> list[Detection]:
        return []


class ModelNotApproved(Exception):
    pass


def register() -> dict:
    return json.loads(resources.files("rondo_box.vision").joinpath("models.json").read_text())


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def approved_entry(model_id: str, path: Path, reg: dict | None = None) -> dict:
    """The register entry for a model file, refusing anything unlisted, unapproved or altered."""
    entry = next((m for m in (reg or register())["models"] if m["id"] == model_id), None)
    if not entry:
        raise ModelNotApproved(f"{model_id} is not in the model register (rondo_box/vision/models.json)")
    if not entry.get("approved"):
        raise ModelNotApproved(f"{model_id} is in the register but not approved for use")
    if sha256_file(path) != entry["sha256"]:
        raise ModelNotApproved(f"{path} does not match the registered SHA-256 for {model_id}")
    return entry


def letterbox(frame: np.ndarray, size: int) -> tuple[np.ndarray, float, tuple[int, int]]:
    """Resizes keeping the aspect ratio onto a size x size canvas (nearest neighbour; numpy only)."""
    h, w = frame.shape[:2]
    scale = size / max(h, w)
    nh, nw = max(1, round(h * scale)), max(1, round(w * scale))
    ys = (np.arange(nh) / scale).astype(int).clip(0, h - 1)
    xs = (np.arange(nw) / scale).astype(int).clip(0, w - 1)
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    top, left = (size - nh) // 2, (size - nw) // 2
    canvas[top:top + nh, left:left + nw] = frame[ys][:, xs]
    return canvas, scale, (left, top)


def decode_detr(logits: np.ndarray, boxes: np.ndarray, classes: dict[str, int], min_score: float,
                size: int, scale: float, pad: tuple[int, int]) -> list[Detection]:
    """DETR-style outputs (queries x classes logits, normalised cx,cy,w,h) to detections in frame pixels."""
    probs = 1 / (1 + np.exp(-logits))
    out = []
    for name, idx in classes.items():
        for q in np.nonzero(probs[:, idx] >= min_score)[0]:
            cx, cy, bw, bh = boxes[q] * size
            x1, y1 = (cx - bw / 2 - pad[0]) / scale, (cy - bh / 2 - pad[1]) / scale
            x2, y2 = (cx + bw / 2 - pad[0]) / scale, (cy + bh / 2 - pad[1]) / scale
            out.append(Detection(name, (float(x1), float(y1), float(x2), float(y2)), float(probs[q, idx])))
    return out


class OnnxDetector:
    """Runs a registered ONNX model with ONNX Runtime (CPU, or CUDA/TensorRT when installed and available)."""

    def __init__(self, model_id: str, path: str | Path, min_score: float = 0.25, providers: list[str] | None = None):
        import onnxruntime as ort  # optional dependency
        path = Path(path)
        self.entry = approved_entry(model_id, path)
        if self.entry["format"] != "detr":
            raise ModelNotApproved(f"unsupported output format {self.entry['format']}")
        avail = ort.get_available_providers()
        wanted = providers or ["TensorrtExecutionProvider", "CUDAExecutionProvider", "CPUExecutionProvider"]
        self.session = ort.InferenceSession(str(path), providers=[p for p in wanted if p in avail])
        self.input = self.session.get_inputs()[0].name
        self.model_id, self.size, self.min_score = model_id, int(self.entry["inputSize"]), min_score
        self.classes = self.entry["classes"]

    def detect(self, frame: np.ndarray) -> list[Detection]:
        img, scale, pad = letterbox(frame, self.size)
        x = (img.astype(np.float32) / 255.0).transpose(2, 0, 1)[None]
        logits, boxes = self.session.run(None, {self.input: x})
        return decode_detr(logits[0], boxes[0], self.classes, self.min_score, self.size, scale, pad)
