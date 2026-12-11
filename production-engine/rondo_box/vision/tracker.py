"""
Tracking. Players: a small ByteTrack-style tracker (two-stage IoU matching: confident detections first, then weak
ones keep existing tracks alive). The ball: one track in pitch metres, gated by plausible speed.
Written here rather than vendored, so it carries no third-party licence terms.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .detector import Detection


def iou(a, b) -> float:
    x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


@dataclass
class Track:
    id: int
    box: tuple[float, float, float, float]
    score: float
    vel: tuple[float, float, float, float] = (0, 0, 0, 0)
    hits: int = 1
    missed: int = 0

    def predict(self):
        return tuple(b + v for b, v in zip(self.box, self.vel))

    def update(self, d: Detection):
        new = d.box
        self.vel = tuple(0.6 * v + 0.4 * (n - b) for v, n, b in zip(self.vel, new, self.box))
        self.box, self.score, self.hits, self.missed = new, d.score, self.hits + 1, 0


@dataclass
class PlayerTracker:
    high: float = 0.5
    low: float = 0.2
    match_iou: float = 0.3
    max_missed: int = 15
    min_hits: int = 3
    tracks: list[Track] = field(default_factory=list)
    _next: int = 1

    def _match(self, tracks: list[Track], dets: list[Detection]):
        pairs = sorted(((iou(t.predict(), d.box), ti, di) for ti, t in enumerate(tracks) for di, d in enumerate(dets)), reverse=True)
        used_t, used_d, matches = set(), set(), []
        for score, ti, di in pairs:
            if score < self.match_iou:
                break
            if ti in used_t or di in used_d:
                continue
            used_t.add(ti); used_d.add(di); matches.append((ti, di))
        return matches, [t for i, t in enumerate(tracks) if i not in used_t], [d for i, d in enumerate(dets) if i not in used_d]

    def update(self, dets: list[Detection]) -> list[Track]:
        people = [d for d in dets if d.cls == "person"]
        strong = [d for d in people if d.score >= self.high]
        weak = [d for d in people if self.low <= d.score < self.high]
        matches, left, new = self._match(self.tracks, strong)
        for ti, di in matches:
            self.tracks[ti].update(strong[di])
        m2, lost, _ = self._match(left, weak)
        for ti, di in m2:
            left[ti].update(weak[di])
        for t in lost:
            t.missed += 1
            t.box = t.predict()
        for d in new:
            self.tracks.append(Track(self._next, d.box, d.score))
            self._next += 1
        self.tracks = [t for t in self.tracks if t.missed <= self.max_missed]
        return [t for t in self.tracks if t.hits >= self.min_hits and t.missed == 0]


@dataclass
class BallTracker:
    """Keeps one ball position in pitch metres. Ignores detections that would mean an impossible speed."""
    max_speed: float = 45.0    # m/s, a little above the hardest shots
    hold_ms: int = 600         # keep predicting this long without a detection
    pos: tuple[float, float] | None = None
    vel: tuple[float, float] = (0.0, 0.0)
    t_ms: int | None = None
    seen_ms: int | None = None

    def update(self, t_ms: int, candidates: list[tuple[tuple[float, float], float]]) -> tuple[float, float] | None:
        """candidates: (pitch position, score). Returns the ball position now, or None when lost."""
        dt = (t_ms - self.t_ms) / 1000 if self.t_ms is not None else 0.0
        pred = (self.pos[0] + self.vel[0] * dt, self.pos[1] + self.vel[1] * dt) if self.pos else None
        best = None
        for p, s in candidates:
            if pred is not None and self.seen_ms is not None:
                gap = max(dt, (t_ms - self.seen_ms) / 1000)
                if ((p[0] - pred[0]) ** 2 + (p[1] - pred[1]) ** 2) ** 0.5 > self.max_speed * gap + 2:
                    continue
            key = s if pred is None else s - 0.05 * ((p[0] - pred[0]) ** 2 + (p[1] - pred[1]) ** 2) ** 0.5
            if best is None or key > best[0]:
                best = (key, p)
        if best:
            p = best[1]
            if self.pos is not None and dt > 0:
                inst = ((p[0] - self.pos[0]) / dt, (p[1] - self.pos[1]) / dt)
                self.vel = (0.5 * self.vel[0] + 0.5 * inst[0], 0.5 * self.vel[1] + 0.5 * inst[1])
            self.pos, self.seen_ms = p, t_ms
        elif pred is not None and self.seen_ms is not None and t_ms - self.seen_ms <= self.hold_ms:
            self.pos = pred
        else:
            self.pos, self.vel = None, (0.0, 0.0)
        self.t_ms = t_ms
        return self.pos

    @property
    def speed(self) -> float:
        return (self.vel[0] ** 2 + self.vel[1] ** 2) ** 0.5
