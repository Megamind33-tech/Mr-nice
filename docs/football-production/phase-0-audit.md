# Football Production Engine — Phase 0: existing-system audit and integration plan

Status: audit complete. No production-engine code has been written yet. Nothing below is claimed to work until a test demonstrates it.

## 1. What exists today

| Area | What is there | Where |
|---|---|---|
| Application | One Next.js 16.5 (App Router, React 19) app, TypeScript, server actions and route handlers. No separate backend service. | `tournament-platform/` |
| Database | Postgres via Drizzle ORM; embedded PGlite for development. Migrations `drizzle/0000`–`0011`, applied automatically on first use. | `src/db/schema.ts`, `drizzle/` |
| Authentication | Cookie sessions: a random token in the cookie, its SHA-256 in `sessions`. Users belong to clubs (`requireClub`) or to organisations with roles (`orgFor`, `orgAllows`). **No API keys or device tokens exist** — machines cannot authenticate today. | `src/lib/auth.ts`, `src/lib/guard.ts`, `src/lib/org-data.ts` |
| Matches and results | Two records: `matches` (a result a club posts, confirmable by the opponent) and `fixtures` (governed competition matches with scores, `status`, `confirmedAt`; only confirmed results count in tables). `fixtures.matchId` links them. | `schema.ts` |
| Live | `live_matches` (scoreboard + YouTube/Facebook embed) and `live_events` (goal, card, sub, note — typed by a person). No video is ingested; streams are embedded from YouTube/Facebook. | `src/lib/live.ts`, `src/app/live` |
| Media storage | `storage` interface: local disk or any S3-compatible bucket (`S3_BUCKET`). Keys are `uuid.ext`, ranges supported. | `src/lib/storage.ts` |
| Video processing | Optional ffmpeg on the web server: duration, poster, lower renditions, H.264 copy. Marks `unavailable` when ffmpeg is missing. | `src/lib/video-process.ts` |
| Video library and clips | `match_videos`, `video_renditions`, `video_chapters`; `clips` = a start/end range of a match video, shown in the vertical feed and on player channels, with minors' consent rules. | `src/lib/feed.ts`, `src/lib/clip-rules.ts` |
| Real-time | **None.** No WebSocket or server-sent events anywhere; pages refresh. | — |
| Deployment | No Dockerfile, no infrastructure code in the repo. CI (GitHub Actions) runs lint and `npm test` only. | `.github/workflows/ci.yml` |
| Tests | Node test runner: governance rules, DB constraints against in-memory PGlite, fixtures, clip rules (28 passing). Browser checks are run by hand with Playwright. | `tournament-platform/tests/` |

## 2. Integration points (what the engine attaches to; nothing here is replaced)

1. **Fixtures** — a production session is opened for a `fixtures` row (or a `matches` row for friendlies). The engine reads teams and squads; it **never writes `homeScore`, `awayScore`, `status` or `confirmedAt`**. Enforced in code (the engine's API has no route that touches them) and tested.
2. **Live timeline** — operator-approved events may be posted as `live_events` *notes* by a person; AI suggestions live in their own review table and never reach the public timeline or the score without a human action.
3. **Video library** — a finished match recording is uploaded as a normal `match_videos` row, so processing, the library, comments and clips keep working unchanged.
4. **Clips and highlights** — approved replays and highlights become `clips` rows (start/end on the uploaded video), so the feed and player channels pick them up with the existing consent rules for minors.
5. **Storage** — uploads use the existing `storage` interface (S3 in production).
6. **Permissions** — the people who may operate production for a fixture: the organisation's admins/match officials (`orgAllows`) and the home club's staff.

## 3. Proposed architecture

```
 VENUE (runs offline)                                         CLOUD (existing app = system of record)
 cameras ─RTSP/SRT/HDMI─► MediaMTX ─► recorder (FFmpeg/GStreamer)      Next.js app + Postgres + S3
                                   │    segments on local disk   ◄──── HTTPS: sessions, cameras, bookmarks
                                   ├─► rolling buffer + replay svc        upload queue (resumes after outage)
                                   ├─► detector (ONNX Runtime) ──► AI suggestions ─► review queue
                                   └─► OBS (via obs-websocket) ◄── control room (operator approves replays)
```

- **Venue edge agent** (new top-level folder `production-engine/`, Python): owns ingest, recording, buffers, replay cuts and inference. Writes to local disk first; everything is queued and synced when the internet returns, so an outage never stops recording.
- **Cloud side** (inside the existing app): new tables, authenticated API routes for devices, organiser/control-room pages built with the app's existing patterns.
- **Detector abstraction**: one interface (`detect(frame) -> detections`, `classify(window) -> events`) with model files and their licences declared in the licence register; swapping a model is a config change.

## 4. Gaps that block parts of the brief

| Gap | Why it matters | Proposed answer |
|---|---|---|
| No machine authentication | Venue agents must call the API | `devices` table, per-device secret (hash stored, like sessions), scoped to one organisation, revocable. |
| No WebSockets | The brief requires WebSockets; Next.js route handlers cannot hold a WebSocket open, and many hosts (e.g. Vercel) do not support them | The control room runs **at the venue** next to the edge agent, so its WebSocket is local and keeps working offline. Cloud ↔ venue uses authenticated HTTPS (a WebSocket gateway can be added later if hosting allows). Needs your decision on hosting. |
| No real-time in the app | Public live pages | Server-sent events or polling for public viewers; later phase. |
| No venue hardware here | Cameras, capture cards and GPUs cannot be tested in this cloud container | I can build and test with recorded and synthetic RTSP streams (MediaMTX + FFmpeg test sources); every quality gate that needs real cameras, real matches or a GPU must be run at a venue and is listed as not yet demonstrated. |
| No annotated football footage | Required to measure AI accuracy | A labelled set of your own matches (or a licence for a third-party set). |

## 5. Licence register (initial — to be verified before any commercial release)

| Component | Licence | Use | Commercial risk |
|---|---|---|---|
| MediaMTX | MIT | Stream server | Low |
| FFmpeg | LGPL 2.1+ (GPL if built with x264/x265 etc.) | Recording, cutting | Use an LGPL build or comply with GPL; H.264/HEVC patent licensing may apply |
| GStreamer | LGPL 2.1+ (plugins vary; "ugly"/"bad" sets differ) | Capture pipelines | Audit each plugin used |
| OpenCV | Apache 2.0 | Calibration, vision | Low |
| ONNX Runtime | MIT | Inference | Low |
| PyTorch | BSD-3 | Training/inference | Low |
| ByteTrack | MIT | Tracking | Low (check weights you use) |
| OBS Studio | GPL 2.0 | Separate application, controlled through obs-websocket | Low when run unmodified as a separate program |
| SoccerNet code | MIT (varies per repo) | Research foundation | **Data and many pretrained weights are research/NDA-only — do not ship models trained on SoccerNet data without written permission** |
| Ultralytics YOLO | AGPL-3.0 or paid licence | — | **Excluded** unless a commercial licence is bought and recorded |
| RT-DETR / RF-DETR, YOLOX | Apache 2.0 | Candidate player/ball detectors | Low; check weights' licence separately from code |
| NVIDIA CUDA/TensorRT | NVIDIA proprietary EULA | GPU acceleration | Redistributable under its terms; record version |

## 6. Migration plan (each step ships alone and keeps existing features working)

| Step | Delivers | Demonstrated by |
|---|---|---|
| 1a | Migration `0012`: `venues`, `devices` (hashed secret), `cameras`, `production_sessions` (→ fixture or match), `camera_health`. Organiser pages to register a venue, cameras and an edge device. | DB constraint tests; Playwright flow |
| 1b | Edge agent: MediaMTX config, segment recorder (2-second MPEG-TS/fMP4 segments with wall-clock timestamps), rolling buffer, health reports | Test with FFmpeg test streams: continuous recording across a simulated stream drop and a simulated internet outage; no gap in segments |
| 1c | Timestamp sync: all cameras stamped from one NTP/PTP clock; measured offset per camera | Test with a burned-in clock on two streams; report measured skew |
| 2 | Bookmarks (pre/post-roll), replay cuts from segments, clip management, operator playback — **no AI** | Tests: bookmark footage never lost, replay start within one frame/segment of target |
| 3 | Detector interface, licensed detector + tracker, event classifier, thresholds, **every event enters the review queue** | Precision/recall against your annotated matches |
| 4 | Venue control room: previews, timeline, replay controls, approval, OBS integration | Playwright + OBS in a test scene |
| 5 | Highlights, aspect ratios, sponsor overlays, player collections, social publishing (each social API needs its own app approval) | Per-integration tests |

## 7. Decisions needed before Phase 1

1. **Hosting** for the cloud app (Vercel or a server/VM) — decides whether a cloud WebSocket gateway is possible.
2. **Venue hardware** for the first pilot: number of cameras, capture devices, whether a GPU machine is available.
3. **Pilot venue and competition** to record test matches and build the annotated set.

## Phase 3 status

AI event detector built (`production-engine/rondo_box/vision`, platform review at Production → recording → "AI suggestions"). Model: RT-DETR R18, Apache-2.0 code and weights, COCO training data (CC BY 4.0 annotations) — added to the licence register in `models.json`. All suggestions go to human review; none touch scores; replay insertion still needs a person. Simulation results and open limits are in `production-engine/README.md`.
