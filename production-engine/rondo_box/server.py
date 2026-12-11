"""
Operator page on the box's own network (works with no internet): mark moments, watch and trim replays.
Protected by the operatorPin in box.json. Serve it only on the venue LAN.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import re
import threading
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib import resources
from urllib.parse import urlparse

from .core import KINDS, iso_ms

log = logging.getLogger("rondo_box.server")
ID = r"[0-9a-f-]{36}"


def serve(box, port: int) -> ThreadingHTTPServer:
    pin = str(box.cfg["operatorPin"])
    token = hmac.new(pin.encode(), b"rondo-operator", hashlib.sha256).hexdigest()
    page = resources.files("rondo_box").joinpath("operator.html").read_bytes()

    class H(BaseHTTPRequestHandler):
        server_version = "rondo-box"

        def log_message(self, fmt, *args):  # quiet: the agent log is for the agent
            pass

        def send(self, code: int, body: bytes | dict, ctype: str = "application/json", headers: dict | None = None):
            data = json.dumps(body).encode() if isinstance(body, dict) else body
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            for k, v in (headers or {}).items():
                self.send_header(k, v)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def authed(self) -> bool:
            c = SimpleCookie(self.headers.get("Cookie", ""))
            return "op" in c and hmac.compare_digest(c["op"].value, token)

        def body(self) -> dict:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 10_000:
                return {}
            try:
                return json.loads(self.rfile.read(n) or b"{}")
            except ValueError:
                return {}

        def state(self) -> dict:
            cams = [{"id": cid, "name": c.camera["name"], "streamPath": c.camera["streamPath"]} for cid, c in box.recorders.items()]
            marks = []
            for b in box.store.bookmarks(limit=60):
                reps = [{"cameraId": r["camera_id"], "state": r["state"], "durationMs": r["duration_ms"], "partial": bool(r["partial"]),
                         "url": f"/replays/{b['id']}/{r['camera_id']}.mp4" if r["path"] else None} for r in box.store.replays(b["id"])]
                marks.append({"id": b["id"], "kind": b["kind"], "note": b["note"], "at": iso_ms(b["at_ms"]), "preSec": b["pre_ms"] / 1000,
                              "postSec": b["post_ms"] / 1000, "state": b["state"], "replays": reps})
            sugg = [{"id": x["id"], "kind": x["kind"], "confidence": x["confidence"], "at": iso_ms(x["at_ms"]), "why": x["why"], "state": x["state"],
                     "via": x["decided_via"], "model": x["model"]} for x in box.store.suggestions(limit=40)]
            return {"suggestions": sugg, "online": box.online, "session": box.session, "cameras": cams, "marks": marks, "kinds": list(KINDS),
                    "previewPort": int(box.cfg.get("previewPort", 8889))}

        def do_GET(self):
            path = urlparse(self.path).path
            if path == "/":
                return self.send(200, page, "text/html; charset=utf-8")
            if not self.authed():
                return self.send(401, {"error": "enter the operator PIN"})
            if path == "/api/state":
                return self.send(200, self.state())
            m = re.fullmatch(rf"/replays/({ID})/({ID})\.mp4", path)
            if m:
                return self.file(box.replay_file(m.group(1), m.group(2)))
            self.send(404, {"error": "not found"})

        do_HEAD = do_GET

        def file(self, p):
            if not p.exists():
                return self.send(404, {"error": "not found"})
            size = p.stat().st_size
            start, end = 0, size - 1
            rng = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
            if rng and (rng.group(1) or rng.group(2)):
                if rng.group(1):
                    start = int(rng.group(1))
                    end = min(int(rng.group(2) or end), size - 1)
                else:
                    start = max(0, size - int(rng.group(2)))
                if start > end:
                    return self.send(416, b"", "text/plain", {"Content-Range": f"bytes */{size}"})
            with open(p, "rb") as f:
                f.seek(start)
                data = f.read(end - start + 1)
            hdr = {"Accept-Ranges": "bytes"}
            if rng:
                hdr["Content-Range"] = f"bytes {start}-{end}/{size}"
            self.send(206 if rng else 200, data, "video/mp4", hdr)

        def do_POST(self):
            path = urlparse(self.path).path
            if path == "/api/login":
                if hmac.compare_digest(str(self.body().get("pin", "")), pin):
                    return self.send(200, {"ok": True}, headers={"Set-Cookie": f"op={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400"})
                return self.send(401, {"error": "wrong PIN"})
            if not self.authed():
                return self.send(401, {"error": "enter the operator PIN"})
            b = self.body()
            if path == "/api/marks":
                try:
                    mark = box.mark(str(b.get("kind", "")), str(b.get("note", "")), float(b.get("offsetSec") or 0))
                except (ValueError, TypeError) as e:
                    return self.send(400, {"error": str(e)})
                return self.send(201, {"id": mark["id"], "at": iso_ms(mark["at_ms"])})
            m = re.fullmatch(rf"/api/suggestions/({ID})/(accept|reject)", path)
            if m:
                done = box.decide(m.group(1), m.group(2) == "accept")
                return self.send(200 if done else 409, done or {"error": "already decided or not found"})
            m = re.fullmatch(rf"/api/marks/({ID})/(trim|delete)", path)
            if m and m.group(2) == "trim":
                try:
                    ok = box.retrim(m.group(1), float(b["preSec"]), float(b["postSec"]))
                except (KeyError, ValueError, TypeError):
                    return self.send(400, {"error": "preSec and postSec are needed"})
                return self.send(200 if ok else 404, {"ok": ok})
            if m:
                return self.send(200 if box.delete_mark(m.group(1)) else 404, {"ok": True})
            self.send(404, {"error": "not found"})

    srv = ThreadingHTTPServer((box.cfg.get("operatorHost", "0.0.0.0"), port), H)
    threading.Thread(target=srv.serve_forever, daemon=True, name="operator").start()
    log.info("operator page on port %s", port)
    return srv
