# Rondo venue box (Football Production Engine, Phases 1b and 2)

Software for the computer at the ground. It records every camera on site and sends the recording to the
platform. **Recording does not depend on the internet**: during an outage the box keeps recording and queues
the pieces; when the connection returns it uploads them, oldest first. It never changes a match score.

```
camera ──RTSP / SRT / HDMI──► MediaMTX ──► 2-second MPEG-TS pieces on disk ──► rondo_box ──HTTPS──► platform
                              (records, named by first-frame time)          (index, queue, upload, health)
```

- **MediaMTX** pulls an IP camera (RTSP), receives an encoder (SRT) or runs FFmpeg on an HDMI capture card, reconnects
  on its own and records each camera in 2-second pieces named `<unix seconds>-<microseconds>.ts`: the wall-clock time
  of the piece's first frame.
- **rondo_box** (Python 3.10+, standard library only) indexes finished pieces in a local SQLite database, queues those
  inside the current recording, uploads them (retrying forever, idempotently), reports camera health every few
  seconds, measures the box's clock offset from the platform, and runs the rolling buffer.
- The **rolling buffer** keeps `retentionHours` of footage and deletes the oldest first when the disk runs low.
  **Footage of a recording that has not reached the platform is never deleted.**

## Replays (Phase 2, no AI)

Set `operatorPin` (and optionally `operatorPort`, default 8080) in `box.json`. On any phone, tablet or laptop on the
venue network, open `http://BOX:8080` and enter the PIN.

- **Mark a moment**: Goal, Chance, Save, Foul, Card, Corner, Other (keys G C S F Y K O), optionally "it happened
  5/10/20/30 seconds ago" and a note. Works with no internet.
- The box keeps the footage around each mark (goal: 20 s before, 10 s after; others shorter), even past the rolling
  buffer, and cuts an MP4 replay for every camera as soon as the footage after the mark is recorded.
- Watch replays on the page, **Recut** with other before/after seconds, or **Delete** (also removed from the platform).
- During a recording, replays upload to the platform (organisation → Match recording → the recording), where members
  watch, filter by kind, download, and delete. Replay files are never public.
- The live preview uses MediaMTX's WebRTC page on port 8889.

Serve the operator page on the venue network only (it is plain HTTP behind a PIN).

## AI suggestions (Phase 3)

`python -m rondo_box detect --config box.json` watches one camera and files **suggestions** — dangerous attack, shot, goal, save, near miss, corner, foul — into the operator's review queue. Nothing happens to a suggestion until a person accepts it, at the venue (operator page) or on the platform. Accepting one marks a replay; **no suggestion ever changes a score**.

- Detector: RT-DETR R18 (Apache-2.0, COCO-trained) as ONNX, listed in `rondo_box/vision/models.json`. The box refuses any model that is not listed, approved and matching its SHA-256. No Ultralytics code or weights.
- Calibration: click at least 4 pitch landmarks per camera and put pixel ↔ metre pairs in `box.json` → `calibration.<camera>`; the detector prints the mean reprojection error at start.
- Thresholds per kind are set on the platform (venue → "AI suggestion thresholds") and reach the box on its next heartbeat.
- `detector.latencyMs`: how far behind real time the camera feed reaches the detector (default 300). Measure it once per camera; event times are moved back by it.
- On CPU (≈150 ms per frame on 4 cores) use `fps: 5`. A GPU has not been tested.
- `python -m rondo_box evaluate --truth t.json --found f.json` scores suggestions against hand-annotated events.

## Set up a box

Ubuntu 22.04/24.04 or Debian 12. FFmpeg is needed for `ffprobe` and HDMI capture.

1. On the platform: organisation → **Match recording** → add the venue, the camera (stream name e.g. `main`) and
   **Register a recording box**. Copy the secret it shows once.
2. On the box:
   ```bash
   sudo apt install -y ffmpeg python3 chrony   # chrony keeps the clock right (timestamps depend on it)
   sudo useradd --system --create-home rondo
   sudo mkdir -p /opt/rondo-box /etc/rondo-box /var/lib/rondo-box && sudo chown rondo /var/lib/rondo-box
   sudo cp -r rondo_box /opt/rondo-box/
   # MediaMTX release for your CPU from https://github.com/bluenviron/mediamtx/releases (tested with v1.15.5)
   sudo tar -C /opt/rondo-box -xzf mediamtx_v1.15.5_linux_amd64.tar.gz mediamtx
   sudo cp box.example.json /etc/rondo-box/box.json && sudo chmod 600 /etc/rondo-box/box.json && sudo chown rondo /etc/rondo-box/box.json
   sudo nano /etc/rondo-box/box.json            # api, secret, and the camera address under "sources"
   sudo -u rondo PYTHONPATH=/opt/rondo-box python3 -m rondo_box mediamtx-config --config /etc/rondo-box/box.json | sudo tee /etc/rondo-box/mediamtx.yml
   sudo cp deploy/*.service /etc/systemd/system/ && sudo systemctl daemon-reload
   sudo systemctl enable --now mediamtx rondo-box
   journalctl -u rondo-box -f
   ```
3. The camera shows **Signal OK** on the Match recording page. Start the recording there; it shows **Recording** and
   the uploaded minutes grow.

Camera kinds (`sources` in `box.json`; stream names must match the platform):

| kind | box.json | camera/encoder side |
|---|---|---|
| `rtsp` | `{"kind": "rtsp", "url": "rtsp://user:pass@ip/stream"}` | nothing: the box pulls |
| `srt` | `{"kind": "srt"}` | encoder pushes to `srt://BOX:8890?streamid=publish:main` |
| `hdmi` | `{"kind": "hdmi", "device": "/dev/video0"}` | HDMI capture card (UVC); encoded to H.264 on the box |

Camera settings that matter: H.264, keyframe every 1–2 s, constant bitrate 6–10 Mbps for 1080p25.

## Test

```bash
python3 -m unittest discover -s tests
```

## What has been demonstrated (and what has not)

Phase 3, simulated match (scripted ball, colour-blob stand-in for the detector): every kind, foul included (two players contest the ball, then play stops), scored precision 1.0 and recall 1.0 within 2 s, mean time error under 600 ms; venue and platform accept/reject both work and an accepted goal or save becomes an uploaded replay. **Not yet demonstrated:** the real model on real football footage, accuracy at a real match (fouls are the weakest signal: a stoppage after a contest), GPU speed.


Phase 2, simulated with a camera that writes its frame number into the picture:
- Marks through the operator page (wrong PIN refused), including one during a 25-second internet outage: replays were
  cut on the box during the outage and uploaded within seconds of reconnection.
- Replay timing: each replay's first frame is within one frame (−1 ms and −35 ms at 25 fps) of the time it claims.
- Recut (20+10 s → 4+2 s) replaced the replay on the platform; Delete removed it there too.
- Replay files play for organisation members (HTTP range) and answer 404 when signed out.

Phase 1b:

Simulated on a development machine (FFmpeg test source → MediaMTX → rondo_box → platform, 2 minutes):
- 28-second internet outage: recording continued, 14 pieces queued, all uploaded within seconds of reconnection;
  no gap in footage.
- 8-second camera disconnect: recording resumed by itself; the only gap was the 8.04 s the camera was away.
- Pieces join exactly: each piece's start equals the previous start plus its duration (0 ms difference).
- Uploads are checksummed (SHA-256) and idempotent; a revoked box is refused.

**Not yet demonstrated** (needs the venue hardware): a real camera and network at the ground, a full 90-minute match,
power loss on the box, disk-full behaviour over hours, and clock accuracy against an independent reference.
