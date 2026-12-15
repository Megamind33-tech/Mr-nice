"""Physical and shape metrics from the projected tracks, computed with floodlight (MIT, floodlight-sports).

floodlight is the sports-analytics toolkit used by research labs for tracking data. We use its kinematics, kinetics and
geometry models, so speeds, accelerations, metabolic power and team shape follow published, tested definitions instead of
our own approximations. Input is the per-sample positions the projector already produced; output goes into analysis.json.
"""
from __future__ import annotations

import numpy as np

# Speed bands in m/s, the usual five used by performance staff.
BANDS = [("walk", 0.0, 2.0), ("jog", 2.0, 4.0), ("run", 4.0, 5.5), ("high", 5.5, 7.0), ("sprint", 7.0, 99.0)]
ACCEL_EFFORT = 3.0  # m/s^2, the common threshold for an acceleration or deceleration effort


def _grid(pos_by_frame: list[dict[int, tuple[float, float]]], ids: list[int]) -> np.ndarray:
    xy = np.full((len(pos_by_frame), 2 * len(ids)), np.nan)
    col = {t: k for k, t in enumerate(ids)}
    for i, cur in enumerate(pos_by_frame):
        for t, (x, y) in cur.items():
            k = col.get(t)
            if k is not None:
                xy[i, 2 * k], xy[i, 2 * k + 1] = x, y
    return xy


def compute(pos_by_frame: list[dict[int, tuple[float, float]]], team: dict[int, int], hz: float) -> dict:
    """pos_by_frame[i] maps track id -> (x, y) metres at sample i. Returns player and team-shape series."""
    from floodlight import XY
    from floodlight.models.geometry import CentroidModel
    from floodlight.models.kinematics import AccelerationModel, VelocityModel
    from floodlight.models.kinetics import MetabolicPowerModel

    out: dict = {"players": {}, "teams": {"0": {"cx": [], "cy": [], "area": []}, "1": {"cx": [], "cy": [], "area": []}}}
    rate = max(1, int(round(hz)))
    ids = sorted({t for cur in pos_by_frame for t in cur})
    if len(ids) < 2 or len(pos_by_frame) < 6:
        return out
    frag = XY(_grid(pos_by_frame, ids), framerate=rate)
    vel = VelocityModel(); vel.fit(frag, difference="central")
    v = np.asarray(vel.velocity().property if hasattr(vel.velocity(), "property") else vel.velocity())
    acc = AccelerationModel(); acc.fit(frag, difference="central")
    a = np.asarray(acc.acceleration().property if hasattr(acc.acceleration(), "property") else acc.acceleration())
    mp = MetabolicPowerModel(); mp.fit(frag)
    w = np.asarray(mp.metabolic_power().property if hasattr(mp.metabolic_power(), "property") else mp.metabolic_power())
    dt = 1.0 / rate
    for k, t in enumerate(ids):
        sp = np.where(np.isfinite(v[:, k]) & (v[:, k] < 12.0), v[:, k], np.nan)  # >12 m/s is a tracking jump
        ok = np.isfinite(sp)
        if ok.sum() < 3:
            continue
        bands = {n: round(float(np.nansum(np.where((sp >= lo) & (sp < hi), sp, 0.0)) * dt), 1) for n, lo, hi in BANDS}
        ak = a[:, k]
        eff = np.isfinite(ak) & (np.abs(ak) >= ACCEL_EFFORT)
        edges = np.diff(eff.astype(int), prepend=0)
        wk = w[:, k]
        out["players"][str(t)] = {
            "bands_m": bands,
            "high_intensity_m": round(bands["high"] + bands["sprint"], 1),
            "accelerations": int(((ak >= ACCEL_EFFORT) & (edges == 1)).sum()),
            "decelerations": int(((ak <= -ACCEL_EFFORT) & (edges == 1)).sum()),
            "avg_power_wkg": round(float(np.nanmean(wk)), 1) if np.isfinite(wk).any() else 0.0,
        }
    # Team shape per sample: centroid and convex-hull area (compactness).
    for tm in (0, 1):
        tids = [t for t in ids if team.get(t) == tm]
        if len(tids) < 3:
            continue
        sub = XY(_grid(pos_by_frame, tids), framerate=rate)
        cen = CentroidModel(); cen.fit(sub)
        c = np.asarray(cen.centroid().xy if hasattr(cen.centroid(), "xy") else cen.centroid())
        out["teams"][str(tm)]["cx"] = [None if not np.isfinite(x) else round(float(x), 2) for x in c[:, 0]]
        out["teams"][str(tm)]["cy"] = [None if not np.isfinite(x) else round(float(x), 2) for x in c[:, 1]]
        areas = []
        from scipy.spatial import ConvexHull
        for i in range(len(pos_by_frame)):
            pts = np.array([pos_by_frame[i][t] for t in tids if t in pos_by_frame[i]])
            try:
                areas.append(round(float(ConvexHull(pts).volume), 0) if len(pts) >= 4 else None)
            except Exception:
                areas.append(None)
        out["teams"][str(tm)]["area"] = areas
    return out
