"""
Football events from the ball's path (and players) in pitch metres. Rule-based and explainable, so the reviewer
sees why each suggestion was made. Each event has a confidence; per-kind thresholds decide what reaches the
review queue. All of it is a suggestion: a person accepts or rejects every event.

Kinds: dangerous_attack, shot, goal, save, near_miss, corner, foul.
Limits (one camera, 2-D): the ball's height is unknown, so a ball over the bar can look like a goal; fouls are
inferred from a stoppage after a contest and are the weakest signal. Thresholds start conservative.
"""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field

from .geometry import GOAL_HALF_WIDTH, Pitch

KINDS = ("dangerous_attack", "shot", "goal", "save", "near_miss", "corner", "foul")
DEFAULT_THRESHOLDS = {"dangerous_attack": 0.6, "shot": 0.55, "goal": 0.5, "save": 0.5, "near_miss": 0.5, "corner": 0.6, "foul": 0.65}
COOLDOWN_MS = {"dangerous_attack": 20_000, "shot": 3_000, "goal": 30_000, "save": 5_000, "near_miss": 5_000, "corner": 20_000, "foul": 15_000}


@dataclass
class Event:
    kind: str
    t_ms: int
    confidence: float
    why: str
    pos: tuple[float, float] | None = None


@dataclass
class EventEngine:
    pitch: Pitch = field(default_factory=Pitch)
    thresholds: dict = field(default_factory=lambda: dict(DEFAULT_THRESHOLDS))
    shot_speed: float = 12.0          # m/s
    shot_range: float = 35.0          # m from the goal line
    hist: deque = field(default_factory=lambda: deque(maxlen=200))
    last: dict = field(default_factory=dict)
    shot: dict | None = None          # open shot waiting for its outcome
    went_out: dict | None = None      # ball crossed a goal line wide: a corner or goal kick may follow
    still_since: int | None = None
    contest_ms: int | None = None
    contesters: int = 0
    vis: deque = field(default_factory=lambda: deque(maxlen=50))

    def _emit(self, out: list, kind: str, t: int, conf: float, why: str, pos=None):
        conf = round(max(0.0, min(conf, 0.99)) * self._visibility(), 3)
        if conf < self.thresholds.get(kind, 1.0) or t - self.last.get(kind, -10**12) < COOLDOWN_MS[kind]:
            return
        self.last[kind] = t
        out.append(Event(kind, t, conf, why, pos))

    def _visibility(self) -> float:
        """Confidence shrinks when the ball has been hard to see lately."""
        return 0.6 + 0.4 * (sum(self.vis) / len(self.vis)) if self.vis else 1.0

    def _velocity(self, window_ms: int = 400):
        pts = [(t, p) for t, p in self.hist if p is not None and self.hist[-1][0] - t <= window_ms]
        if len(pts) < 2 or pts[-1][0] == pts[0][0]:
            return None
        (t0, a), (t1, b) = pts[0], pts[-1]
        dt = (t1 - t0) / 1000
        return ((b[0] - a[0]) / dt, (b[1] - a[1]) / dt)

    def step(self, t: int, ball: tuple[float, float] | None, players: list[tuple[float, float]] = ()) -> list[Event]:
        out: list[Event] = []
        self.vis.append(1 if ball is not None else 0)
        seen = next(((t0, p) for t0, p in reversed(self.hist) if p is not None), None)
        missing_ms = t - seen[0] if seen else 0
        lost_run = self.hist and self.hist[-1][1] is None and t - next((t0 for t0, p in reversed(self.hist) if p is not None), t) > 300
        if ball is not None and seen is not None and (missing_ms > 500 or lost_run):
            # The ball was lost for a while (or play restarted elsewhere): do not measure speed or crossings across the gap.
            self.hist.clear()
            seen = None
        prev = seen[1] if seen else None
        self.hist.append((t, ball))
        if ball is None:
            self._resolve_shot_timeout(t, out)
            return out
        v = self._velocity()
        speed = (v[0] ** 2 + v[1] ** 2) ** 0.5 if v else 0.0
        if speed > 45:  # faster than any kicked ball: a tracking jump, not play
            self.hist = [(t, ball)]
            v, speed = None, 0.0
        mid = self.pitch.width / 2

        # Ball crossing a goal line.
        if prev is not None:
            for side in (0, 1):
                gx = self.pitch.goal_line_x(side)
                crossed = (prev[0] - gx) * (ball[0] - gx) < 0 or (ball[0] == gx and prev[0] != gx)
                if not crossed:
                    continue
                frac = (gx - prev[0]) / (ball[0] - prev[0]) if ball[0] != prev[0] else 1.0
                y = prev[1] + frac * (ball[1] - prev[1])
                off = abs(y - mid)
                if off <= GOAL_HALF_WIDTH + 0.2:
                    margin = min(1.0, (GOAL_HALF_WIDTH + 0.2 - off) / 1.5)
                    self._emit(out, "goal", t, (0.55 if self.shot else 0.4) + 0.3 * margin, f"ball crossed the goal line {off:.1f} m from the centre of the goal" + (" after a shot" if self.shot else ""), (gx, y))
                    self.shot = None
                else:
                    if self.shot and off <= GOAL_HALF_WIDTH + 3.0:
                        self._emit(out, "near_miss", t, 0.75 - 0.1 * (off - GOAL_HALF_WIDTH), f"shot crossed the goal line {off - GOAL_HALF_WIDTH:.1f} m wide of the post", (gx, y))
                    self.shot = None
                    self.went_out = {"t": t, "side": side}

        # A shot: fast and heading for the goal mouth from within range.
        if v and speed >= self.shot_speed and self.shot is None:
            for side in (0, 1):
                gx = self.pitch.goal_line_x(side)
                toward = (gx - ball[0]) * v[0] > 0
                dist = abs(gx - ball[0])
                if not toward or dist > self.shot_range:
                    continue
                y_at = ball[1] + v[1] * (gx - ball[0]) / v[0]
                aim = abs(y_at - mid)
                if aim <= GOAL_HALF_WIDTH + 6:
                    conf = 0.45 + 0.25 * min(1, (speed - self.shot_speed) / 10) + 0.25 * (1 - aim / (GOAL_HALF_WIDTH + 6))
                    self._emit(out, "shot", t, conf, f"ball at {speed:.0f} m/s toward goal from {dist:.0f} m, on line {aim:.1f} m from centre", ball)
                    self.shot = {"t": t, "side": side, "vx_sign": 1 if v[0] > 0 else -1}

        # Save: an open shot stops or turns back before the line.
        if self.shot and v and t - self.shot["t"] > 150:
            back = v[0] * self.shot["vx_sign"] < -2
            stopped = speed < 2.0
            near_goal = abs(self.pitch.goal_line_x(self.shot["side"]) - ball[0]) < 12
            keeper = any(abs(p[0] - ball[0]) < 2 and abs(p[1] - ball[1]) < 2 for p in players)
            if (back or stopped) and near_goal:
                self._emit(out, "save", t, 0.5 + (0.25 if keeper else 0) + (0.1 if back else 0), "shot " + ("turned back" if back else "stopped") + f" {abs(self.pitch.goal_line_x(self.shot['side']) - ball[0]):.0f} m from goal" + (" with a player at the ball" if keeper else ""), ball)
                self.shot = None
        self._resolve_shot_timeout(t, out)

        # Dangerous attack: the ball enters a penalty area moving toward that goal.
        side = self.pitch.in_penalty_area(ball)
        if side is not None and self.shot is None and prev is not None and self.pitch.in_penalty_area(prev) is None and v:
            toward = (self.pitch.goal_line_x(side) - ball[0]) * v[0] > 0
            if toward and speed > 3:
                attackers = sum(1 for p in players if self.pitch.in_penalty_area(p) == side)
                self._emit(out, "dangerous_attack", t, 0.55 + min(0.3, speed / 50) + min(0.1, attackers * 0.02), f"ball entered the penalty area at {speed:.0f} m/s", ball)

        # Stillness: corners and stoppages.
        if speed < 0.5:
            self.still_since = self.still_since or t
        else:
            self.still_since = None
            near = sum(1 for p in players if abs(p[0] - ball[0]) < 3 and abs(p[1] - ball[1]) < 3)
            if near >= 2:
                self.contest_ms, self.contesters = t, near
        if self.still_since and t - self.still_since >= 1500:
            corner = min(self.pitch.corners, key=lambda c: (c[0] - ball[0]) ** 2 + (c[1] - ball[1]) ** 2)
            dist = ((corner[0] - ball[0]) ** 2 + (corner[1] - ball[1]) ** 2) ** 0.5
            if dist < 2.5 and self.went_out and t - self.went_out["t"] < 60_000 and self.pitch.goal_line_x(self.went_out["side"]) == corner[0]:
                self._emit(out, "corner", self.still_since, 0.7 + 0.2 * (1 - dist / 2.5), f"ball went out over the goal line, then placed {dist:.1f} m from the corner flag", ball)
                self.went_out = None
            elif (t - self.still_since >= 4000 and self.contest_ms and self.still_since - self.contest_ms < 3000
                  and self.pitch.inside(ball, -1) and dist > 5 and abs(ball[0] - self.pitch.length / 2) > 2):
                stop_s = (self.still_since - self.contest_ms) / 1000
                conf = 0.6 + 0.05 * min(3, self.contesters - 2) + 0.15 * (1 - stop_s / 3)
                self._emit(out, "foul", self.contest_ms, conf, f"{self.contesters} players contested the ball, then play stopped within {stop_s:.1f} s and stayed stopped for 4 s", ball)
                self.contest_ms = None
        return out

    def _resolve_shot_timeout(self, t: int, out: list):
        if self.shot and t - self.shot["t"] > 3000:
            self.shot = None
