# Analysis worker

Turns an uploaded match video into a tracking file the interactive viewer reads.
It is a separate Python process (runs on an ordinary CPU; a GPU only makes it faster); the Next.js app never imports it.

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

`--stride` analyses every Nth frame. In the app the club picks Quick look (every 10th), Standard (5th) or Detailed (2nd) at upload and the platform sends that stride with the job.

### Running on CPU only

Measured on a 4-core CPU with no GPU, detector only, 1080p frame, pretrained COCO weights, before tracking and team split:
RF-DETR nano 0.13 s, small 0.18 s, base 0.29 s per analysed frame. A 90-minute match at standard (every 5th frame) is about 27,000 frames,
so roughly one to two hours of one 4-core machine depending on model size. The platform shows the club an estimate using a cautious 0.4 s per frame.
These are not yet measured on real match footage with our own checkpoint, and speed says nothing about accuracy; check the ball especially.

- `--model nano|small|medium` must match the size the weights were trained for. The checkpoint in use today is medium; nano or small weights need their own fine-tune.
- `--threads N` limits CPU threads. To use one big machine, start several workers with `threads = cores / workers`.
- Any number of workers can serve one queue: a job is claimed with a status guard, so two workers should never take the same video (built that way, not yet load-tested).
Progress is printed as JSON lines (`progress`, `teams`, `done`).

Weights are not in the repo. Our current checkpoint is the Roboflow-trained RF-DETR medium
(test mAP@50: player 97, goalkeeper 96, referee 93, **ball 56**). Class ids: 1 ball, 2 goalkeeper, 3 player, 4 referee.

## Two stages, one queue

`python -m worker.serve --weights weights.pt` polls the platform (`ANALYSIS_API`, `ANALYSIS_WORKER_TOKEN`) and handles both:

1. **track**: the pipeline above. Result is the tracking JSON; the viewer already works in pixels.
2. **project**: after a coach marks pitch landmarks in the app, `worker/project.py` fits a homography per keyframe
   (`roboflow/sports` `ViewTransformer`), puts every player on the pitch in metres, then computes speed, distance,
   sprints, possession, pressing, space control and recoveries. `python -m worker.project --tracking t.json --calibration c.json --out a.json` runs it by hand.

Set `ANALYSIS_WORKER_TOKEN` (16+ characters) on the platform too; without it the worker API stays closed.
Tests: `python -m unittest tests.test_project`.

Calibration notes: a fixed camera needs one keyframe. A panning camera needs one every few seconds; homographies
are blended between keyframes. The pitch is the nominal 120 x 70 m of `sports`, so distances are accurate to the
real pitch only within a few percent.

## Output (`schema` 1)

- `video`: fps, size, frame count, stride.
- `tracks`: per track id, a fixed `role` (majority class), `team` (0 or 1, players only) and frame count.
- `frames[]`: `{f, t, tracks: [[id, class, x1, y1, x2, y2, conf]], ball: [x, y, conf] | null}`.
  Ball gaps up to 0.6 s are interpolated and carry `conf` 0.0 so the viewer can mark them as estimated.

Coordinates are image pixels. Speed, distance, spaces and pressing need pitch calibration (a homography
per camera shot), which is the next stage. The ball is the weak class: expect gaps.

## Physical and shape metrics (floodlight)

`worker/physical.py` runs the projected tracks through [floodlight](https://github.com/floodlight-sports/floodlight) (MIT):
speed bands, high-speed running, acceleration and deceleration efforts, metabolic power and team centroid/hull per sample.
They land in `analysis.json` under `pitch.physical`. A failure there is recorded as `physical.error` and does not fail the job.
