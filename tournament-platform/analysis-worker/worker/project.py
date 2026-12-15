"""Stage 2: pitch calibration -> metres -> football metrics.

    python -m worker.project --tracking tracking.json --calibration calibration.json --out analysis.json

`calibration.json` holds keyframes. Each keyframe is a frame number plus 4 or more landmark pairs: pitch point `v`
(1..32, the numbering of roboflow/sports `SoccerPitchConfiguration`) and where it sits in the image `x`,`y`.
A fixed camera needs one keyframe. A panning camera needs one every few seconds; homographies are blended between them.

Projection uses `sports.common.view.ViewTransformer` (MIT). Everything else is plain numpy.
Pitch axes: x along the length 0..120 m, y across 0..70 m (the nominal pitch of sports' configuration).
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from collections import defaultdict

import numpy as np

PITCH_L, PITCH_W = 120.0, 70.0
MAX_SPEED = 12.0          # m/s: faster than this is a calibration or ID-switch artefact, not a player
SPRINT_KMH = 25.0
POSSESSION_RADIUS = 3.0   # m: nearest player to the ball within this "has" it
PRESS_RADIUS = 6.0        # m: opponents this close to the carrier are pressing
GRID = (24, 14)           # cells for the space-control map
GK, PLAYER, REFEREE = 2, 3, 4


def vertices_m() -> np.ndarray:
    from sports.configs.soccer import SoccerPitchConfiguration

    return np.array(SoccerPitchConfiguration().vertices, dtype=np.float64) / 100.0


def fit_homography(points: list[dict]) -> np.ndarray | None:
    """Image -> pitch (metres) matrix from landmark pairs, or None if fewer than 4 usable."""
    import cv2

    v = vertices_m()
    pairs = [(p, v[int(p["v"]) - 1]) for p in points if 1 <= int(p.get("v", 0)) <= 32]
    if len(pairs) < 4:
        return None
    src = np.array([[p["x"], p["y"]] for p, _ in pairs], dtype=np.float32)
    dst = np.array([q for _, q in pairs], dtype=np.float32)
    m, _ = cv2.findHomography(src, dst, cv2.RANSAC if len(pairs) > 6 else 0, 0.5)
    return None if m is None else m / m[2, 2]


def homography_at(keys: list[tuple[int, np.ndarray]], frame: int) -> np.ndarray:
    """Blend the two nearest keyframe homographies by frame distance (single keyframe = fixed camera)."""
    if len(keys) == 1 or frame <= keys[0][0]:
        return keys[0][1]
    if frame >= keys[-1][0]:
        return keys[-1][1]
    for (f0, h0), (f1, h1) in zip(keys, keys[1:]):
        if f0 <= frame <= f1:
            w = (frame - f0) / max(1, f1 - f0)
            return h0 * (1 - w) + h1 * w
    return keys[-1][1]


def apply_h(h: np.ndarray, pts: np.ndarray) -> np.ndarray:
    p = np.c_[pts, np.ones(len(pts))] @ h.T
    return p[:, :2] / p[:, 2:3]


def smooth(xy: np.ndarray, win: int) -> np.ndarray:
    if len(xy) < 3 or win < 2:
        return xy
    k = min(win, len(xy))
    pad = np.pad(xy, ((k // 2, k - 1 - k // 2), (0, 0)), mode="edge")
    c = np.cumsum(np.vstack([np.zeros((1, 2)), pad]), axis=0)
    return (c[k:] - c[:-k]) / k


def project(tracking: dict, calibration: dict) -> dict:
    keys = []
    for kf in sorted(calibration.get("keyframes", []), key=lambda k: k["frame"]):
        h = fit_homography(kf.get("points", []))
        if h is not None:
            keys.append((int(kf["frame"]), h))
    if not keys:
        raise ValueError("calibration needs a keyframe with at least 4 pitch landmarks")

    vid = tracking["video"]
    dt = vid["stride"] / vid["fps"]
    frames = tracking["frames"]
    roles = tracking["tracks"]

    # 1. Foot points to metres, per track, in time order.
    series: dict[int, list[tuple[int, float, float]]] = defaultdict(list)  # id -> (frame idx, X, Y)
    ball_xy: dict[int, tuple[float, float]] = {}
    for i, fr in enumerate(frames):
        h = homography_at(keys, fr["f"])
        rows = fr["tracks"]
        if rows:
            feet = np.array([[(r[2] + r[4]) / 2, r[5]] for r in rows], dtype=np.float64)
            m = apply_h(h, feet)
            for r, (X, Y) in zip(rows, m):
                if -4 <= X <= PITCH_L + 4 and -4 <= Y <= PITCH_W + 4:
                    series[int(r[0])].append((i, float(X), float(Y)))
        if fr["ball"]:
            bx, by = apply_h(h, np.array([[fr["ball"][0], fr["ball"][1]]]))[0]
            if -4 <= bx <= PITCH_L + 4 and -4 <= by <= PITCH_W + 4:
                ball_xy[i] = (float(bx), float(by))

    # 2. Smooth, speed, distance.
    win = max(2, int(round(0.6 / dt)))
    pos: dict[int, dict[int, tuple[float, float, float]]] = defaultdict(dict)  # frame idx -> id -> (X, Y, km/h)
    stats: dict[str, dict] = {}
    for tid, s in series.items():
        if len(s) < 3:
            continue
        idx = [a for a, _, _ in s]
        xy = smooth(np.array([[x, y] for _, x, y in s]), win)
        dist, top, sprints, in_sprint = 0.0, 0.0, 0, False
        heat = np.zeros((GRID[1], GRID[0]), dtype=np.int32)
        for n, i in enumerate(idx):
            sp = 0.0
            if n > 0:
                gap = (i - idx[n - 1]) * dt
                step = float(np.hypot(*(xy[n] - xy[n - 1])))
                v = step / gap if gap > 0 else 0.0
                if v <= MAX_SPEED:
                    sp = v
                    dist += step
            kmh = sp * 3.6
            top = max(top, kmh)
            if kmh >= SPRINT_KMH and not in_sprint:
                sprints += 1
            in_sprint = kmh >= SPRINT_KMH
            pos[i][tid] = (float(xy[n][0]), float(xy[n][1]), kmh)
            gx = min(GRID[0] - 1, max(0, int(xy[n][0] / PITCH_L * GRID[0])))
            gy = min(GRID[1] - 1, max(0, int(xy[n][1] / PITCH_W * GRID[1])))
            heat[gy, gx] += 1
        stats[str(tid)] = {
            "distance_m": round(dist, 1), "top_speed_kmh": round(top, 1), "sprints": sprints,
            "seconds": round(len(idx) * dt, 1), "avg": [round(float(xy[:, 0].mean()), 1), round(float(xy[:, 1].mean()), 1)],
            "heat": heat.tolist(),
        }

    # 3. Goalkeepers (no team from the split) join the team whose outfield players share their half.
    team = {int(t): v["team"] for t, v in roles.items() if v["role"] == "player" and v["team"] is not None}
    team_x = {tm: float(np.mean([stats[str(t)]["avg"][0] for t, tm2 in team.items() if tm2 == tm and str(t) in stats] or [PITCH_L / 2])) for tm in (0, 1)}
    for t, v in roles.items():
        if v["role"] == "goalkeeper" and str(t) in stats:
            x = stats[str(t)]["avg"][0]
            team[int(t)] = min((0, 1), key=lambda tm: abs(team_x[tm] - x))

    # 4. Per frame: possession, pressing, space control.
    cells = np.stack(np.meshgrid((np.arange(GRID[0]) + 0.5) / GRID[0] * PITCH_L, (np.arange(GRID[1]) + 0.5) / GRID[1] * PITCH_W), -1).reshape(-1, 2)
    out_frames, events = [], []
    prev_team, run, carrier_prev = None, 0, None
    poss = {0: 0, 1: 0}
    for i, fr in enumerate(frames):
        cur = {t: p for t, p in pos.get(i, {}).items() if t in team}
        ids = list(cur)
        carrier = None
        if i in ball_xy and ids:
            b = np.array(ball_xy[i])
            d = [float(np.hypot(cur[t][0] - b[0], cur[t][1] - b[1])) for t in ids]
            k = int(np.argmin(d))
            if d[k] <= POSSESSION_RADIUS:
                carrier = ids[k]
        press = 0
        if carrier is not None:
            ct = team[carrier]
            cx, cy = cur[carrier][0], cur[carrier][1]
            press = sum(1 for t in ids if team[t] != ct and math.hypot(cur[t][0] - cx, cur[t][1] - cy) <= PRESS_RADIUS)
            poss[ct] += 1
        space = None
        if len(ids) >= 4 and {team[t] for t in ids} == {0, 1}:
            P = np.array([[cur[t][0], cur[t][1]] for t in ids])
            near = np.argmin(((cells[:, None, :] - P[None]) ** 2).sum(-1), axis=1)
            tm = np.array([team[t] for t in ids])[near]
            space = round(float((tm == 0).mean()), 3)  # team 0's share of the pitch; team 1 has the rest
        # Possession change = recovery. Needs two consecutive samples so one stray frame is not a turnover.
        if carrier is not None:
            ct = team[carrier]
            if ct == prev_team:
                run += 1
            else:
                run = 1
            if run == 2 and prev_team is not None and carrier_prev is not None and team.get(carrier_prev) != ct:
                x, y = cur[carrier][0], cur[carrier][1]
                events.append({"t": fr["t"], "kind": "recovery", "team": ct, "track": carrier, "x": round(x, 1), "y": round(y, 1)})
            if run == 2:
                carrier_prev = carrier
            prev_team = ct
        if press >= 2 and carrier is not None:
            if not events or events[-1]["kind"] != "press" or fr["t"] - events[-1]["t"] > 3.0:
                events.append({"t": fr["t"], "kind": "press", "team": 1 - team[carrier], "track": carrier, "x": round(cur[carrier][0], 1), "y": round(cur[carrier][1], 1), "n": press})
        out_frames.append({
            "p": [[t, round(v[0], 2), round(v[1], 2), round(v[2], 1)] for t, v in cur.items()],
            "b": [round(ball_xy[i][0], 2), round(ball_xy[i][1], 2)] if i in ball_xy else None,
            "c": carrier, "pr": press, "sp": space,
        })

    # 4. Physical load and team shape through floodlight (MIT). A failure here must not lose the whole analysis.
    try:
        from .physical import compute as physical
        by_frame = [{t: (v[0], v[1]) for t, v in pos.get(i, {}).items()} for i in range(len(frames))]
        phys = physical(by_frame, team, vid["fps"] / vid["stride"])
    except Exception as e:  # noqa: BLE001
        phys = {"players": {}, "teams": {}, "error": str(e)[:200]}

    n_poss = max(1, poss[0] + poss[1])
    return {
        **tracking,
        "pitch": {
            "length": PITCH_L, "width": PITCH_W, "grid": list(GRID),
            "teams": {str(t): v for t, v in team.items()},
            "frames": out_frames, "stats": stats, "events": events,
            "possession": [round(poss[0] / n_poss, 3), round(poss[1] / n_poss, 3)],
            "keyframes": len(keys), "physical": phys,
        },
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--tracking", required=True)
    p.add_argument("--calibration", required=True)
    p.add_argument("--out", required=True)
    a = p.parse_args()
    result = project(json.load(open(a.tracking)), json.load(open(a.calibration)))
    json.dump(result, open(a.out, "w"), separators=(",", ":"))
    print(json.dumps({"event": "done", "out": a.out, "events": len(result["pitch"]["events"])}), flush=True)


if __name__ == "__main__":
    sys.exit(main())
