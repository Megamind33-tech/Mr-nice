"""Football video analysis worker.

    python -m worker.run --video match.mp4 --weights weights.pt --out tracking.json

Pipeline (all open source, permissive licences):
  RF-DETR detector (our own fine-tune)  ->  ByteTrack (Roboflow `trackers`, Apache-2.0)  ->
  team split by SigLIP+UMAP+KMeans (roboflow/sports)  ->  tracking JSON.

The JSON is in image pixels. Pitch metres (speed, distance, spaces, pressing) come
from a later calibration step that adds a homography; nothing here depends on it.
"""
from __future__ import annotations

import argparse
import collections
import json
import sys
import time
import warnings

import cv2
import numpy as np
import supervision as sv
from trackers import ByteTrackTracker

warnings.filterwarnings("ignore")

# Roboflow COCO export: id 0 is the dataset supercategory, 1..4 are the classes
# (alphabetical). Verified on real frames: players dominate id 3, ball is id 1.
BALL, GOALKEEPER, PLAYER, REFEREE = 1, 2, 3, 4
ROLE = {GOALKEEPER: "goalkeeper", PLAYER: "player", REFEREE: "referee"}
SCHEMA_VERSION = 1


def emit(kind: str, **data) -> None:
    """Progress lines on stdout so a parent process can follow along."""
    print(json.dumps({"event": kind, **data}), flush=True)


MODELS = {"nano": "RFDETRNano", "small": "RFDETRSmall", "medium": "RFDETRMedium"}


def load_detector(weights: str, resolution: int | None, model: str = "medium"):
    """The weights must have been trained for the same size. Nano and small are the CPU-friendly ones."""
    import rfdetr

    kw = {"pretrain_weights": weights, "num_classes": 4}
    if resolution:
        kw["resolution"] = resolution
    return getattr(rfdetr, MODELS[model])(**kw)


def torso_crop(frame: np.ndarray, box: np.ndarray) -> np.ndarray:
    """Upper-body crop: shirts separate teams better than shorts or legs."""
    x1, y1, x2, y2 = [int(round(v)) for v in box]
    h = y2 - y1
    y2 = y1 + int(h * 0.55)
    H, W = frame.shape[:2]
    x1, x2 = max(0, x1), min(W, x2)
    y1, y2 = max(0, y1), min(H, y2)
    return frame[y1:y2, x1:x2]


def analyse(args) -> dict:
    cap = cv2.VideoCapture(args.video)
    if not cap.isOpened():
        raise SystemExit(f"cannot open video: {args.video}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    stride = max(1, args.stride)
    limit = args.max_frames or total or 10**9

    model = load_detector(args.weights, args.resolution, getattr(args, "model", "medium"))
    tracker = ByteTrackTracker(
        lost_track_buffer=max(1, int(args.lost_seconds * fps / stride)),
        frame_rate=max(1.0, fps / stride),
        track_activation_threshold=args.conf,
        high_conf_det_threshold=max(args.conf, 0.5),
    )

    frames: list[dict] = []
    crops: dict[int, list[np.ndarray]] = collections.defaultdict(list)
    cls_votes: dict[int, collections.Counter] = collections.defaultdict(collections.Counter)
    t0 = time.time()
    idx = -1
    while idx + 1 < limit:
        ok, bgr = cap.read()
        if not ok:
            break
        idx += 1
        if idx % stride:
            continue
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        det = model.predict(rgb, threshold=args.conf)

        ball = None
        is_ball = det.class_id == BALL
        if is_ball.any():
            b = det[is_ball]
            k = int(np.argmax(b.confidence))
            x1, y1, x2, y2 = b.xyxy[k]
            ball = [round(float((x1 + x2) / 2), 1), round(float((y1 + y2) / 2), 1), round(float(b.confidence[k]), 3)]

        people = det[~is_ball]
        # One box per physical person: drop duplicates across classes.
        people = people.with_nms(threshold=0.6, class_agnostic=True)
        tracked = tracker.update(people)

        rows = []
        for i in range(len(tracked)):
            tid = int(tracked.tracker_id[i])
            if tid < 0:  # ByteTrack has not confirmed this one yet; keeping it would give every unconfirmed box the id -1
                continue
            cid = int(tracked.class_id[i])
            cls_votes[tid][cid] += 1
            box = tracked.xyxy[i]
            rows.append([tid, cid, *[round(float(v), 1) for v in box], round(float(tracked.confidence[i]), 3)])
            if cid == PLAYER and len(crops[tid]) < args.crops_per_track and idx % (stride * 6) == 0:
                c = torso_crop(bgr, box)
                if c.size and c.shape[0] >= 12 and c.shape[1] >= 8:
                    crops[tid].append(c)
        frames.append({"f": idx, "t": round(idx / fps, 3), "tracks": rows, "ball": ball})

        if len(frames) % 10 == 0:
            emit("progress", frame=idx, total=total, fps=round(len(frames) / (time.time() - t0), 2))
    cap.release()

    # Team split: fit on every collected player crop, then vote per track.
    team_of: dict[int, int] = {}
    if crops and sum(len(v) for v in crops.values()) >= 8:
        from sports.common.team import TeamClassifier

        clf = TeamClassifier(device=args.device)
        flat = [c for v in crops.values() for c in v]
        clf.fit(flat)
        owners = [tid for tid, cs in crops.items() for _ in cs]
        labels = clf.predict(flat)
        per_track: dict[int, list[int]] = collections.defaultdict(list)
        for tid, lab in zip(owners, labels):
            per_track[tid].append(int(lab))
        for tid, labs in per_track.items():
            team_of[tid] = int(np.bincount(labs).argmax())
        emit("teams", tracks=len(team_of))

    # Tracks keep one stable role (majority class) so a flickering box cannot change team.
    tracks_out = {}
    for tid, votes in cls_votes.items():
        cid = votes.most_common(1)[0][0]
        tracks_out[str(tid)] = {
            "role": ROLE.get(cid, "player"),
            "team": team_of.get(tid) if cid == PLAYER else None,
            "frames": int(sum(votes.values())),
        }

    # Ball gaps: linear fill for short gaps only, flagged so the UI can show it as estimated.
    fill_max = int(args.ball_fill_seconds * fps / stride)
    last = None
    for i, fr in enumerate(frames):
        if fr["ball"]:
            if last is not None and 1 < i - last <= fill_max:
                a, b = frames[last]["ball"], fr["ball"]
                for j in range(last + 1, i):
                    w = (j - last) / (i - last)
                    frames[j]["ball"] = [round(a[0] + (b[0] - a[0]) * w, 1), round(a[1] + (b[1] - a[1]) * w, 1), 0.0]
            last = i

    return {
        "schema": SCHEMA_VERSION,
        "video": {"fps": fps, "width": width, "height": height, "frames": total, "stride": stride},
        "model": {"weights": args.weights.rsplit("/", 1)[-1], "classes": {"1": "ball", "2": "goalkeeper", "3": "player", "4": "referee"}, "conf": args.conf},
        "track_fields": ["id", "class", "x1", "y1", "x2", "y2", "conf"],
        "tracks": tracks_out,
        "frames": frames,
        "stats": {"processed": len(frames), "seconds": round(time.time() - t0, 1)},
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--video", required=True)
    p.add_argument("--weights", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--stride", type=int, default=5, help="analyse every Nth frame (CPU: 5+, GPU: 1-2)")
    p.add_argument("--max-frames", type=int, default=0)
    p.add_argument("--conf", type=float, default=0.35)
    p.add_argument("--resolution", type=int, default=None, help="inference size; must be a multiple of 32")
    p.add_argument("--device", default="cpu")
    p.add_argument("--model", choices=sorted(MODELS), default="medium", help="detector size the weights were trained for")
    p.add_argument("--threads", type=int, default=0, help="CPU threads to use (0 = all); lower it to run several workers on one machine")
    p.add_argument("--crops-per-track", type=int, default=6)
    p.add_argument("--lost-seconds", type=float, default=1.5)
    p.add_argument("--ball-fill-seconds", type=float, default=0.6)
    args = p.parse_args()
    if args.threads:
        import torch
        torch.set_num_threads(args.threads)
    result = analyse(args)
    with open(args.out, "w") as f:
        json.dump(result, f, separators=(",", ":"))
    emit("done", out=args.out, **result["stats"], tracks=len(result["tracks"]))


if __name__ == "__main__":
    sys.exit(main())
