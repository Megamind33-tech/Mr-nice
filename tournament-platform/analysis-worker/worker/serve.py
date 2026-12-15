"""Polling worker: claims jobs from the platform, runs them, posts results back.

    ANALYSIS_API=https://app.example.com ANALYSIS_WORKER_TOKEN=... \
      python -m worker.serve --weights weights.pt [--device cuda] [--model small] [--threads 4]

Two kinds of job, both claimed from POST /api/analysis/worker/claim:
  track    download the video, detect + track + split teams, post tracking JSON
  project  take the saved calibration, project to metres, compute metrics, post analysis JSON
The token is a shared secret between the platform and the worker; there is no per-user login here.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import time
import urllib.error
import urllib.request


class Api:
    def __init__(self, base: str, token: str):
        self.base, self.token = base.rstrip("/"), token

    def _req(self, path: str, data: bytes | None = None, method: str | None = None, ctype: str = "application/json"):
        r = urllib.request.Request(self.base + path, data=data, method=method or ("POST" if data is not None else "GET"))
        r.add_header("Authorization", f"Bearer {self.token}")
        if data is not None:
            r.add_header("Content-Type", ctype)
        return urllib.request.urlopen(r, timeout=120)

    def claim(self):
        with self._req("/api/analysis/worker/claim", b"{}") as res:
            return None if res.status == 204 else json.load(res)

    def download(self, path: str, dest: str) -> None:
        with self._req(path) as res, open(dest, "wb") as f:
            while chunk := res.read(1 << 20):
                f.write(chunk)

    def get_json(self, path: str):
        with self._req(path) as res:
            return json.load(res)

    def post(self, path: str, body: dict) -> None:
        with self._req(path, json.dumps(body).encode()) as res:
            res.read()

    def result(self, job: str, stage: str, doc: dict) -> None:
        with self._req(f"/api/analysis/worker/{job}/result?stage={stage}", json.dumps(doc, separators=(",", ":")).encode()) as res:
            res.read()


def run_track(api: Api, job: dict, a: argparse.Namespace) -> None:
    from worker import run

    with tempfile.TemporaryDirectory() as tmp:
        video = os.path.join(tmp, "video")
        api.post(f"/api/analysis/worker/{job['id']}/progress", {"progress": 0, "message": "Downloading video"})
        api.download(job["videoUrl"], video)
        ns = argparse.Namespace(video=video, weights=a.weights, out="", stride=int(job.get("stride") or a.stride), max_frames=0, conf=a.conf,
                                resolution=a.resolution, model=a.model, device=a.device, crops_per_track=6, lost_seconds=1.5, ball_fill_seconds=0.6)
        last = [0.0]

        def progress(kind, **d):  # replaces run.emit so progress reaches the platform
            if kind == "progress" and time.time() - last[0] > 5 and d.get("total"):
                last[0] = time.time()
                api.post(f"/api/analysis/worker/{job['id']}/progress", {"progress": min(0.95, d["frame"] / d["total"]), "message": "Analysing video"})

        run.emit = progress
        api.result(job["id"], "track", run.analyse(ns))


def run_project(api: Api, job: dict) -> None:
    from worker.project import project

    tracking = api.get_json(job["trackingUrl"])
    api.result(job["id"], "project", project(tracking, job["calibration"]))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--weights", required=True)
    p.add_argument("--device", default="cpu")
    p.add_argument("--stride", type=int, default=5, help="fallback only: the platform sends the stride the club chose")
    p.add_argument("--conf", type=float, default=0.35)
    p.add_argument("--resolution", type=int, default=None)
    p.add_argument("--model", choices=["nano", "small", "medium"], default="medium", help="detector size the weights were trained for")
    p.add_argument("--threads", type=int, default=0, help="CPU threads (0 = all). Run several workers with threads = cores / workers.")
    p.add_argument("--poll", type=float, default=10.0)
    a = p.parse_args()
    if a.threads:
        import torch
        torch.set_num_threads(a.threads)
    api = Api(os.environ.get("ANALYSIS_API", "http://localhost:3000"), os.environ["ANALYSIS_WORKER_TOKEN"])
    print(json.dumps({"event": "worker_started", "api": api.base}), flush=True)
    while True:
        try:
            job = api.claim()
        except (urllib.error.URLError, TimeoutError) as e:
            print(json.dumps({"event": "claim_failed", "error": str(e)}), flush=True)
            time.sleep(a.poll)
            continue
        if not job:
            time.sleep(a.poll)
            continue
        print(json.dumps({"event": "job", "id": job["id"], "stage": job["stage"]}), flush=True)
        try:
            run_track(api, job, a) if job["stage"] == "track" else run_project(api, job)
        except Exception as e:  # report and keep serving: one bad video must not stop the queue
            print(json.dumps({"event": "job_failed", "id": job["id"], "error": repr(e)}), flush=True)
            try:
                api.post(f"/api/analysis/worker/{job['id']}/fail", {"error": str(e)[:300]})
            except Exception:
                pass


if __name__ == "__main__":
    sys.exit(main())
