# Analysis worker

Turns an uploaded match video into a tracking file the interactive viewer reads.
It is a separate Python process (needs a GPU for real match lengths); the Next.js app never imports it.

```
video -> RF-DETR detector (our fine-tune) -> ByteTrack -> team split -> tracking.json
```

| Stage | Open-source project | Licence |
|---|---|---|
| Detector | `roboflow/rf-detr`, fine-tuned by us on football data | Apache-2.0 |
| Tracking | `roboflow/trackers` (ByteTrack; BoT-SORT / OC-SORT available) | Apache-2.0 |
| Team split | `roboflow/sports` `TeamClassifier` (SigLIP + UMAP + KMeans) | MIT |
| Detections, NMS | `roboflow/supervision` | MIT |

Excluded on licence grounds: Ultralytics/YOLO and BoxMOT (AGPL), sn-gamestate and PnLCalib (GPL).

## Run

```bash
python -m venv venv && . venv/bin/activate
pip install -r requirements.txt
pip install -e /path/to/roboflow/sports        # not on PyPI
python -m worker.run --video match.mp4 --weights weights.pt --out tracking.json --stride 5
```

`--stride` analyses every Nth frame: use 5 or more on CPU (about 1 s per analysed frame), 1 or 2 on a GPU.
Progress is printed as JSON lines (`progress`, `teams`, `done`).

Weights are not in the repo. Our current checkpoint is the Roboflow-trained RF-DETR medium
(test mAP@50: player 97, goalkeeper 96, referee 93, **ball 56**). Class ids: 1 ball, 2 goalkeeper, 3 player, 4 referee.

## Output (`schema` 1)

- `video`: fps, size, frame count, stride.
- `tracks`: per track id, a fixed `role` (majority class), `team` (0 or 1, players only) and frame count.
- `frames[]`: `{f, t, tracks: [[id, class, x1, y1, x2, y2, conf]], ball: [x, y, conf] | null}`.
  Ball gaps up to 0.6 s are interpolated and carry `conf` 0.0 so the viewer can mark them as estimated.

Coordinates are image pixels. Speed, distance, spaces and pressing need pitch calibration (a homography
per camera shot), which is the next stage. The ball is the weak class: expect gaps.
