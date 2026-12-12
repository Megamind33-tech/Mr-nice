"""
Accuracy against manually annotated footage: precision and recall per kind, matching a detected event to a true
one of the same kind within a time tolerance (each true event matched once).
"""
from __future__ import annotations


def evaluate(truth: list[dict], found: list[dict], tolerance_ms: int = 3000) -> dict:
    """truth/found: [{"kind": str, "t_ms": int}]. Returns {kind: {tp, fp, fn, precision, recall, mean_offset_ms}}."""
    kinds = sorted({e["kind"] for e in truth} | {e["kind"] for e in found})
    report = {}
    for k in kinds:
        t = sorted(e["t_ms"] for e in truth if e["kind"] == k)
        f = sorted(e["t_ms"] for e in found if e["kind"] == k)
        pairs = sorted((abs(a - b), i, j) for i, a in enumerate(t) for j, b in enumerate(f) if abs(a - b) <= tolerance_ms)
        used_t, used_f, offsets = set(), set(), []
        for d, i, j in pairs:
            if i in used_t or j in used_f:
                continue
            used_t.add(i); used_f.add(j); offsets.append(f[j] - t[i])
        tp = len(offsets)
        report[k] = {"tp": tp, "fp": len(f) - tp, "fn": len(t) - tp,
                     "precision": round(tp / len(f), 3) if f else None, "recall": round(tp / len(t), 3) if t else None,
                     "mean_offset_ms": round(sum(offsets) / tp) if tp else None}
    return report
