"""Camera calibration: a homography from image pixels to pitch metres, from four or more marked pitch points."""
from __future__ import annotations

import numpy as np

# Pitch frame: x along the length (0 = one goal line), y across (0 = one touchline), metres.
GOAL_HALF_WIDTH = 7.32 / 2
PENALTY_DEPTH, PENALTY_HALF_WIDTH = 16.5, 40.32 / 2


def fit_homography(image_pts: list[tuple[float, float]], pitch_pts: list[tuple[float, float]]) -> np.ndarray:
    """Direct linear transform (least squares over all points). Needs four or more points, no three in a line."""
    if len(image_pts) != len(pitch_pts) or len(image_pts) < 4:
        raise ValueError("calibration needs at least four matching points")
    a = []
    for (x, y), (u, v) in zip(image_pts, pitch_pts):
        a.append([-x, -y, -1, 0, 0, 0, u * x, u * y, u])
        a.append([0, 0, 0, -x, -y, -1, v * x, v * y, v])
    _, s, vt = np.linalg.svd(np.asarray(a, dtype=float))
    if s[-2] < 1e-9:
        raise ValueError("calibration points are degenerate (three or more in a line?)")
    h = vt[-1].reshape(3, 3)
    return h / h[2, 2]


def to_pitch(h: np.ndarray, pt: tuple[float, float]) -> tuple[float, float]:
    x, y, w = h @ np.array([pt[0], pt[1], 1.0])
    return float(x / w), float(y / w)


def reprojection_error_m(h: np.ndarray, image_pts, pitch_pts) -> float:
    """Mean distance in metres between where calibration points land and where they should be."""
    return float(np.mean([np.hypot(*(np.subtract(to_pitch(h, i), p))) for i, p in zip(image_pts, pitch_pts)]))


class Pitch:
    def __init__(self, length: float = 105.0, width: float = 68.0):
        self.length, self.width = length, width
        self.goals = ((0.0, width / 2), (length, width / 2))
        self.corners = ((0.0, 0.0), (0.0, width), (length, 0.0), (length, width))

    def goal_line_x(self, side: int) -> float:
        return 0.0 if side == 0 else self.length

    def in_penalty_area(self, p: tuple[float, float]) -> int | None:
        """Which end's penalty area (0 or 1) the point is in, if any."""
        if abs(p[1] - self.width / 2) > PENALTY_HALF_WIDTH:
            return None
        if 0 <= p[0] <= PENALTY_DEPTH:
            return 0
        if self.length - PENALTY_DEPTH <= p[0] <= self.length:
            return 1
        return None

    def inside(self, p: tuple[float, float], margin: float = 0.0) -> bool:
        return -margin <= p[0] <= self.length + margin and -margin <= p[1] <= self.width + margin
