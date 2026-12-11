"""Cuts replays from recorded pieces with FFmpeg. Frame-accurate: the trim re-encodes rather than snapping to keyframes."""
from __future__ import annotations

import logging
import subprocess
import tempfile
from pathlib import Path

from .core import plan_cut

log = logging.getLogger("rondo_box.replay")


def cut(pieces: list[tuple[int, int, str]], win: tuple[int, int], out: Path) -> dict | None:
    """Writes an MP4 replay of the window to `out`. Returns the plan used (start, duration, partial) or None."""
    plan = plan_cut(pieces, win)
    if not plan or plan["duration_ms"] <= 0:
        return None
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as lst:
        for path, dur in plan["files"]:
            lst.write(f"file '{Path(path).resolve().as_posix()}'\nduration {dur / 1000:.3f}\n")
        list_path = lst.name
    tmp = out.with_suffix(".part.mp4")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list_path,
           "-ss", f"{plan['offset_ms'] / 1000:.3f}", "-t", f"{plan['duration_ms'] / 1000:.3f}",
           "-map", "0:v:0", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(tmp)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        if r.returncode != 0:
            log.error("replay cut failed: %s", r.stderr[-400:])
            tmp.unlink(missing_ok=True)
            return None
        tmp.replace(out)
        return plan
    finally:
        Path(list_path).unlink(missing_ok=True)
