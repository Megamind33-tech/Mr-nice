# Rondo venue box (Football Production Engine, Phase 1b)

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

Simulated on a development machine (FFmpeg test source → MediaMTX → rondo_box → platform, 2 minutes):
- 28-second internet outage: recording continued, 14 pieces queued, all uploaded within seconds of reconnection;
  no gap in footage.
- 8-second camera disconnect: recording resumed by itself; the only gap was the 8.04 s the camera was away.
- Pieces join exactly: each piece's start equals the previous start plus its duration (0 ms difference).
- Uploads are checksummed (SHA-256) and idempotent; a revoked box is refused.

**Not yet demonstrated** (needs the venue hardware): a real camera and network at the ground, a full 90-minute match,
power loss on the box, disk-full behaviour over hours, and clock accuracy against an independent reference.
