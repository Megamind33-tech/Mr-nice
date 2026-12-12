"""
The venue box agent. Threads:
  MediaMTX  - (separate service) pulls or receives each camera, reconnects on its own and records 2-second
              MPEG-TS pieces named by the wall-clock time of their first frame (microseconds)
  scanner   - indexes finished segments (duration, size, SHA-256) and queues those inside a recording
  uploader  - sends queued segments oldest first; retries forever while offline, so nothing is lost
  heartbeat - reports camera health, measures clock offset, fetches cameras and the current recording
  janitor   - rolling buffer: deletes old footage, never footage still waiting to upload
Recording runs whether or not the internet is up.
"""
from __future__ import annotations

import hashlib
import json
import logging
import shutil
import subprocess
import threading
import time
import uuid
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from . import __version__
from .core import KINDS, clock_offset_ms, cut_ready, deletable, finished, in_session, iso_ms, parse_iso_ms, piece_timing, segment_start_ms, stream_info
from .replay import cut
from .store import Store

log = logging.getLogger("rondo_box")
now_ms = lambda: int(time.time() * 1000)  # noqa: E731


class Api:
    def __init__(self, base: str, secret: str, timeout: float = 10):
        self.base, self.secret, self.timeout = base.rstrip("/"), secret, timeout

    def call(self, path: str, body: bytes, content_type: str, query: dict | None = None, method: str = "POST") -> tuple[int, dict]:
        url = self.base + path + ("?" + urllib.parse.urlencode(query) if query else "")
        req = urllib.request.Request(url, data=body, method=method,
                                     headers={"Authorization": f"Bearer {self.secret}", "Content-Type": content_type})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read() or b"{}")
            except ValueError:
                return e.code, {}


class Camera:
    """A camera the box records. MediaMTX pulls or receives the stream and writes the pieces; this watches them."""

    def __init__(self, box: "Box", camera: dict):
        self.box, self.camera = box, camera
        self.dir = box.data / "segments" / camera["streamPath"]
        self.dir.mkdir(parents=True, exist_ok=True)
        self.info: dict = {}
        self.info_at = 0.0

    def ready(self) -> bool:
        """Whether MediaMTX has a live stream for this camera."""
        url = f"{self.box.cfg.get('mediamtxApi', 'http://127.0.0.1:9997')}/v3/paths/get/{self.camera['streamPath']}"
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                return bool(json.loads(r.read()).get("ready"))
        except (urllib.error.URLError, OSError, ValueError):
            return False

    def files(self) -> list[tuple[str, float]]:
        out = []
        for p in self.dir.glob("*.ts"):
            try:
                out.append((p.name, p.stat().st_mtime))
            except FileNotFoundError:
                pass
        return out


def probe_duration_ms(path: Path) -> int | None:
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                             capture_output=True, text=True, timeout=20).stdout.strip()
        return round(float(out) * 1000) if out and out != "N/A" else None
    except (ValueError, subprocess.SubprocessError):
        return None


def probe_info(path: Path) -> dict | None:
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,avg_frame_rate",
                              "-of", "csv=p=0", str(path)], capture_output=True, text=True, timeout=20).stdout
        return stream_info(out)
    except subprocess.SubprocessError:
        return None


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


class Box:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.data = Path(cfg.get("dataDir", "./box-data")).resolve()
        self.store = Store(self.data)
        self.api = Api(cfg["api"], cfg["secret"])
        self.cameras: list[dict] = self.store.get("cameras", [])
        self.session: dict | None = self.store.get("session")
        self.recorders: dict[str, Camera] = {}
        self.offset_ms: int | None = None
        self.online = False
        self.stop = threading.Event()

    # ---------------------------------------------------------------- cameras
    def sync_recorders(self) -> None:
        wanted = {c["id"]: c for c in self.cameras}
        for cid, rec in list(self.recorders.items()):
            if cid not in wanted or rec.camera["streamPath"] != wanted[cid]["streamPath"]:
                del self.recorders[cid]
        for cid, cam in wanted.items():
            if cid not in self.recorders:
                self.recorders[cid] = Camera(self, cam)
                log.info("watching camera %s (stream %s)", cam["name"], cam["streamPath"])

    # ---------------------------------------------------------------- scanner
    def scan_once(self) -> None:
        for cid, rec in list(self.recorders.items()):
            quiet = float(self.cfg.get("segmentSeconds", 2)) * 2 + 2
            files = rec.files()
            starts = sorted(s for s in (segment_start_ms(n) for n, _ in files) if s is not None)
            for name in finished(files, time.time(), quiet):
                p = rec.dir / name
                key = str(p)
                if self.store.known(key):
                    continue
                start = segment_start_ms(p.name)
                nxt = next((s for s in starts if s > start), None)
                start, dur = piece_timing(start, probe_duration_ms(p), nxt)
                size = p.stat().st_size
                if not dur or size == 0:
                    p.unlink(missing_ok=True)  # an empty piece from a dropped connection
                    continue
                session = self.session if in_session(start, self.session) else None
                self.store.add(path=key, camera_id=cid, start_ms=start, duration_ms=dur, size=size, sha256=sha256_file(p),
                               session_id=session["id"] if session else None, created_ms=now_ms())

    # ---------------------------------------------------------------- uploader
    def upload_once(self) -> bool:
        """Uploads one batch. False when the platform could not be reached (caller backs off)."""
        for seg in self.store.next_upload():
            path = Path(seg["path"])
            if not path.exists():
                log.error("segment missing before upload: %s", path)
                self.store.mark(seg["path"], "skipped")
                continue
            q = {"session": seg["session_id"], "camera": seg["camera_id"], "startedAt": iso_ms(seg["start_ms"]),
                 "durationMs": seg["duration_ms"], "sha256": seg["sha256"]}
            try:
                status, body = self.api.call("/api/production/v1/segments", path.read_bytes(), "video/mp2t", q)
            except (urllib.error.URLError, OSError, TimeoutError):
                return False
            if status in (200, 201):
                self.store.mark(seg["path"], "uploaded")
            elif status in (403, 409):
                log.warning("platform refused %s (%s %s): kept on the box only", path.name, status, body.get("error"))
                self.store.mark(seg["path"], "skipped")
            else:
                log.warning("upload of %s failed (%s %s), will retry", path.name, status, body.get("error"))
                return False
        return True

    # ---------------------------------------------------------------- heartbeat
    def health(self) -> list[dict]:
        out = []
        seg_s = float(self.cfg.get("segmentSeconds", 2))
        free_mb = shutil.disk_usage(self.data).free // (1024 * 1024)
        for cid, rec in self.recorders.items():
            recent = self.store.recent(cid)
            newest = max(rec.files(), key=lambda f: f[1], default=None)
            online = rec.ready() and newest is not None and time.time() - newest[1] < seg_s * 3 + 3
            if online and time.time() - rec.info_at > 30:
                done = finished(rec.files(), time.time(), seg_s * 2 + 2)
                if done:
                    rec.info, rec.info_at = probe_info(rec.dir / done[-1]) or {}, time.time()
            kbps = None
            if recent:
                ms = sum(r["duration_ms"] for r in recent)
                kbps = round(sum(r["size"] for r in recent) * 8 / ms) if ms else None
            h = {"cameraId": cid, "online": online, "recording": online and self.session is not None,
                 "pendingUploads": self.store.pending(cid), "freeDiskMb": free_mb}
            if online and rec.info:
                h.update(rec.info)
            if kbps is not None:
                h["bitrateKbps"] = kbps
            if recent:
                h["lastSegmentAt"] = iso_ms(recent[0]["start_ms"])
            out.append(h)
        return out

    def heartbeat_once(self) -> bool:
        body = {"agentVersion": __version__, "cameras": self.health()}
        if self.offset_ms is not None:
            body["clockOffsetMs"] = self.offset_ms
        sent = time.time() * 1000
        try:
            status, reply = self.api.call("/api/production/v1/heartbeat", json.dumps(body).encode(), "application/json")
        except (urllib.error.URLError, OSError, TimeoutError) as e:
            if self.online:
                log.warning("platform unreachable (%s): recording continues, uploads wait", e)
            self.online = False
            return False
        if status != 200:
            log.error("heartbeat refused: %s %s", status, reply.get("error"))
            self.online = False
            return False
        if not self.online:
            log.info("connected to the platform")
        self.online = True
        self.offset_ms = clock_offset_ms(sent, time.time() * 1000, parse_iso_ms(reply["serverTime"]))
        self.cameras = reply.get("cameras", [])
        self.store.put("cameras", self.cameras)
        if (reply.get("recording") or {}).get("id") != (self.session or {}).get("id"):
            log.info("recording session now: %s", (reply.get("recording") or {}).get("title", "none"))
        self.session = reply.get("recording")
        self.store.put("session", self.session)
        self.store.put("thresholds", reply.get("thresholds") or {})
        for sid, state in (reply.get("decisions") or {}).items():
            self.decide(sid, state == "accepted", via="platform")
        self.sync_recorders()
        return True

    # ---------------------------------------------------------------- janitor
    def clean_once(self) -> int:
        retention = int(float(self.cfg.get("retentionHours", 12)) * 3600_000)
        need = shutil.disk_usage(self.data).free // (1024 * 1024) < int(self.cfg.get("minFreeMb", 2048))
        gone = 0
        for r in deletable(self.store.all_rows(), now_ms(), retention, need, keep=self.store.keep_windows()):
            Path(r["path"]).unlink(missing_ok=True)
            self.store.forget(r["path"])
            gone += 1
        return gone

    # ---------------------------------------------------------------- replays
    def mark(self, kind: str, note: str = "", offset_s: float = 0, pre_s: float | None = None, post_s: float | None = None, at_ms: int | None = None) -> dict:
        """The operator marks a moment (now, or offset_s seconds ago). Works with or without the internet."""
        if kind not in KINDS:
            raise ValueError(f"unknown kind {kind}")
        dpre, dpost = KINDS[kind]
        b = {"id": str(uuid.uuid4()), "kind": kind, "note": (note or "")[:200], "at_ms": at_ms if at_ms is not None else now_ms() - round(max(0, min(offset_s, 120)) * 1000),
             "pre_ms": round(1000 * (dpre if pre_s is None else max(1, min(pre_s, 120)))),
             "post_ms": round(1000 * (dpost if post_s is None else max(1, min(post_s, 120)))),
             "session_id": (self.session or {}).get("id"), "created_ms": now_ms()}
        self.store.add_bookmark(**b)
        log.info("marked %s at %s", kind, iso_ms(b["at_ms"]))
        return b

    def retrim(self, bid: str, pre_s: float, post_s: float) -> bool:
        b = self.store.bookmark(bid)
        if not b or b["state"] == "deleted":
            return False
        self.store.update_bookmark(bid, pre_ms=round(max(1, min(pre_s, 120)) * 1000), post_ms=round(max(1, min(post_s, 120)) * 1000), state="waiting")
        return True

    def delete_mark(self, bid: str) -> bool:
        b = self.store.bookmark(bid)
        if not b:
            return False
        self.store.update_bookmark(bid, state="deleted")
        for r in self.store.replays(bid):
            if r["path"]:
                Path(r["path"]).unlink(missing_ok=True)
            # Uploaded replays are removed from the platform too (retried until it answers).
            self.store.mark_replay(bid, r["camera_id"], "delete_queued" if r["state"] in ("uploaded", "queued") and b["session_id"] else "skipped")
        return True

    def replay_file(self, bid: str, cid: str) -> Path:
        return self.data / "replays" / f"{bid}_{cid}.mp4"

    def replay_once(self) -> None:
        for b in self.store.bookmarks("waiting"):
            win = (b["at_ms"] - b["pre_ms"], b["at_ms"] + b["post_ms"])
            cams = list(self.recorders.items())
            if not all(cut_ready(now_ms(), win, self.store.indexed_end(cid)) for cid, _ in cams):
                continue
            for cid, _ in cams:
                out = self.replay_file(b["id"], cid)
                plan = cut(self.store.pieces(cid, *win), win, out)
                if not plan:
                    self.store.put_replay(bookmark_id=b["id"], camera_id=cid, path=None, start_ms=None, duration_ms=None, size=None,
                                          sha256=None, partial=1, state="missing")
                    continue
                self.store.put_replay(bookmark_id=b["id"], camera_id=cid, path=str(out), start_ms=plan["start_ms"], duration_ms=plan["duration_ms"],
                                      size=out.stat().st_size, sha256=sha256_file(out), partial=int(plan["partial"]),
                                      state="queued" if b["session_id"] else "local")
                log.info("replay ready: %s %s, %.1f s%s", b["kind"], iso_ms(plan["start_ms"]), plan["duration_ms"] / 1000, " (partial)" if plan["partial"] else "")
            self.store.update_bookmark(b["id"], state="cut")

    def upload_replays_once(self) -> bool:
        for r in self.store.replays():
            if r["state"] != "delete_queued":
                continue
            try:
                status, _ = self.api.call(f"/api/production/v1/replays/{r['bookmark_id']}", b"", "application/json", {"camera": r["camera_id"]}, method="DELETE")
            except (urllib.error.URLError, OSError, TimeoutError):
                return False
            if status in (200, 404):
                self.store.mark_replay(r["bookmark_id"], r["camera_id"], "skipped")
        for r in self.store.next_replay_upload():
            q = {"session": r["session_id"], "camera": r["camera_id"], "kind": r["kind"], "note": r["note"] or "",
                 "eventAt": iso_ms(r["at_ms"]), "startedAt": iso_ms(r["start_ms"]), "durationMs": r["duration_ms"],
                 "partial": "1" if r["partial"] else "0", "sha256": r["sha256"]}
            try:
                status, body = self.api.call(f"/api/production/v1/replays/{r['bookmark_id']}", Path(r["path"]).read_bytes(), "video/mp4", q, method="PUT")
            except FileNotFoundError:
                self.store.mark_replay(r["bookmark_id"], r["camera_id"], "skipped")
                continue
            except (urllib.error.URLError, OSError, TimeoutError):
                return False
            if status in (200, 201):
                self.store.mark_replay(r["bookmark_id"], r["camera_id"], "uploaded")
            elif status in (400, 403, 409):
                log.warning("platform refused replay %s: %s", r["bookmark_id"], body.get("error"))
                self.store.mark_replay(r["bookmark_id"], r["camera_id"], "skipped")
            else:
                return False
        return True

    # ---------------------------------------------------------------- AI suggestions (Phase 3)
    AI_TO_REPLAY = {"goal": "goal", "shot": "chance", "near_miss": "chance", "dangerous_attack": "chance", "save": "save", "corner": "corner", "foul": "foul"}

    def decide(self, sid: str, accept: bool, via: str = "venue") -> dict | None:
        """A person accepts or rejects a suggestion. Accepting marks the moment, so a replay is cut as for any mark."""
        s = self.store.suggestion(sid)
        if not s or s["state"] != "pending":
            return None
        mark_id = None
        if accept:
            mark_id = self.mark(self.AI_TO_REPLAY[s["kind"]], f"AI: {s['kind'].replace('_', ' ')} ({round(s['confidence'] * 100)}%)", at_ms=s["at_ms"])["id"]
        self.store.decide_suggestion(sid, "accepted" if accept else "rejected", via, mark_id, now_ms())
        return self.store.suggestion(sid)

    def sync_suggestions_once(self) -> bool:
        rows = self.store.unsynced_suggestions()
        if not rows:
            return True
        items = [{"id": r["id"], "sessionId": r["session_id"], "cameraId": r["camera_id"], "kind": r["kind"], "confidence": r["confidence"],
                  "at": iso_ms(r["at_ms"]), "why": r["why"], "model": r["model"], "status": r["state"],
                  "decidedAt": iso_ms(r["decided_ms"]) if r["decided_ms"] else None} for r in rows]
        try:
            status, body = self.api.call("/api/production/v1/suggestions", json.dumps({"items": items}).encode(), "application/json")
        except (urllib.error.URLError, OSError, TimeoutError):
            return False
        if status != 200:
            log.warning("suggestion sync refused: %s %s", status, body.get("error"))
            return False
        self.store.mark_synced([r["id"] for r in rows])
        # Decisions an organiser made on the platform come back here; accepting there also cuts the replay.
        for sid, state in (body.get("decisions") or {}).items():
            self.decide(sid, state == "accepted", via="platform")
        return True

    # ---------------------------------------------------------------- run
    def loop(self, fn, every: float, name: str, backoff_max: float = 5) -> threading.Thread:
        def run():
            wait = every
            while not self.stop.is_set():
                try:
                    ok = fn()
                except Exception:  # keep the box running whatever one task does
                    log.exception("%s failed", name)
                    ok = False
                wait = every if ok is not False else min(max(wait * 2, 1), backoff_max)
                self.stop.wait(wait)
        t = threading.Thread(target=run, daemon=True, name=name)
        t.start()
        return t

    def run(self) -> None:
        log.info("rondo box %s, data in %s, platform %s", __version__, self.data, self.api.base)
        self.sync_recorders()  # cameras remembered from last time: record even if offline at boot
        self.loop(self.heartbeat_once, float(self.cfg.get("heartbeatSeconds", 5)), "heartbeat")
        self.loop(self.scan_once, 1, "scanner")
        self.loop(self.upload_once, 0.2, "uploader")
        self.loop(self.clean_once, 60, "janitor")
        self.loop(self.replay_once, 1, "replays")
        self.loop(self.upload_replays_once, 1, "replay-uploader")
        self.loop(self.sync_suggestions_once, 3, "suggestions")
        if self.cfg.get("operatorPin"):
            from .server import serve
            serve(self, int(self.cfg.get("operatorPort", 8080)))
        while not self.stop.wait(1):
            pass
