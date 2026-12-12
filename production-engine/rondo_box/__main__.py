"""python -m rondo_box run --config box.json   |   python -m rondo_box mediamtx-config --config box.json"""
from __future__ import annotations

import argparse
import json
import logging
import signal
import sys

from .agent import Box
from .mediamtx import render


def main() -> int:
    ap = argparse.ArgumentParser(prog="rondo_box")
    ap.add_argument("command", choices=["run", "mediamtx-config", "detect", "evaluate"])
    ap.add_argument("--truth", help="evaluate: JSON list of {kind, t_ms} marked by hand")
    ap.add_argument("--found", help="evaluate: JSON list of {kind, t_ms} from the detector (default: this box's suggestions)")
    ap.add_argument("--tolerance-ms", type=int, default=3000)
    ap.add_argument("--config", default="box.json")
    a = ap.parse_args()
    with open(a.config) as f:
        cfg = json.load(f)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(threadName)s %(message)s")
    if a.command == "mediamtx-config":
        sys.stdout.write(render(cfg))
        return 0
    if a.command == "detect":
        from .vision.runner import main as detect
        detect(cfg)
        return 0
    if a.command == "evaluate":
        from pathlib import Path
        from .store import Store
        from .vision.evaluate import evaluate
        truth = json.load(open(a.truth))
        found = json.load(open(a.found)) if a.found else [{"kind": s["kind"], "t_ms": s["at_ms"]} for s in Store(Path(cfg.get("dataDir", "./box-data")).resolve()).suggestions(limit=100000)]
        print(json.dumps(evaluate(truth, found, a.tolerance_ms), indent=2))
        return 0
    box = Box(cfg)
    signal.signal(signal.SIGTERM, lambda *_: box.stop.set())
    try:
        box.run()
    except KeyboardInterrupt:
        box.stop.set()
    return 0


if __name__ == "__main__":
    sys.exit(main())
