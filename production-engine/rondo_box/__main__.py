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
    ap.add_argument("command", choices=["run", "mediamtx-config"])
    ap.add_argument("--config", default="box.json")
    a = ap.parse_args()
    with open(a.config) as f:
        cfg = json.load(f)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(threadName)s %(message)s")
    if a.command == "mediamtx-config":
        sys.stdout.write(render(cfg))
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
