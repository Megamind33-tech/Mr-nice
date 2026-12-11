"""Pure helpers: no threads, network or processes, so they are unit-tested directly."""
from __future__ import annotations

import re
from datetime import datetime, timezone

# MediaMTX names each recorded piece by the wall-clock time of its first frame: <unix seconds>-<microseconds>.ts
SEGMENT_RE = re.compile(r"^(\d{9,11})-(\d{6})\.ts$")


def segment_start_ms(name: str) -> int | None:
    """Wall-clock start of a segment (UTC milliseconds) from its file name, or None if not a segment."""
    m = SEGMENT_RE.match(name)
    if not m:
        return None
    return int(m.group(1)) * 1000 + int(m.group(2)) // 1000


def iso_ms(ms: int) -> str:
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def parse_iso_ms(s: str | None) -> int | None:
    if not s:
        return None
    return int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp() * 1000)


def clock_offset_ms(sent_ms: float, received_ms: float, server_ms: float) -> int:
    """Box clock minus server clock, assuming the server stamped its time halfway through the round trip."""
    return round((sent_ms + received_ms) / 2 - server_ms)


def stream_info(ffprobe_csv: str) -> dict | None:
    """Width, height and fps from `ffprobe -show_entries stream=width,height,avg_frame_rate -of csv=p=0` output."""
    try:
        w, h, rate = ffprobe_csv.strip().splitlines()[0].split(",")[:3]
        num, _, den = rate.partition("/")
        fps = float(num) / float(den or 1) if float(den or 1) else 0.0
        return {"width": int(w), "height": int(h), "fps": round(fps, 2)}
    except (ValueError, IndexError):
        return None


def finished(names_mtimes: list[tuple[str, float]], now_s: float, quiet_s: float) -> list[str]:
    """
    Segment files the recorder has finished: every one but the newest, and the newest too once nothing has been
    written to it for quiet_s (the stream stopped).
    """
    segs = sorted((n, t) for n, t in names_mtimes if segment_start_ms(n) is not None)
    if not segs:
        return []
    done = [n for n, _ in segs[:-1]]
    if now_s - segs[-1][1] > quiet_s:
        done.append(segs[-1][0])
    return done


def in_session(start_ms: int, session: dict | None) -> bool:
    """Whether a segment starting at start_ms belongs to the session the box last heard about."""
    if not session or not session.get("startedAt"):
        return False
    return start_ms >= parse_iso_ms(session["startedAt"]) - 5_000


def find_gaps(segments: list[tuple[int, int]], tolerance_ms: int = 500) -> list[tuple[int, int]]:
    """Holes in a recording: (gap start, gap length) between consecutive (start_ms, duration_ms) pieces."""
    gaps = []
    ordered = sorted(segments)
    for (a_start, a_dur), (b_start, _) in zip(ordered, ordered[1:]):
        end = a_start + a_dur
        if b_start - end > tolerance_ms:
            gaps.append((end, b_start - end))
    return gaps


def deletable(rows: list[dict], now_ms: int, retention_ms: int, need_space: bool) -> list[dict]:
    """
    Segments the rolling buffer may delete, oldest first. Footage of a recording that has not reached the platform
    is never deleted. Past the retention window everything else goes; when the disk is short, the oldest go early.
    """
    safe = [r for r in rows if r["session_id"] is None or r["state"] in ("uploaded", "skipped")]
    safe.sort(key=lambda r: r["start_ms"])
    old = [r for r in safe if now_ms - r["start_ms"] > retention_ms]
    if old or not need_space:
        return old
    return safe[: max(1, len(safe) // 10)]


def piece_duration_ms(start_ms: int, probed_ms: int | None, next_start_ms: int | None) -> int | None:
    """
    A piece's length. The next piece's start is exact (both are first-frame times); ffprobe can overstate the first
    piece after a (re)connection, so the smaller wins when the next piece follows on directly.
    """
    if next_start_ms is not None and 0 < next_start_ms - start_ms and (probed_ms is None or next_start_ms - start_ms < probed_ms):
        return next_start_ms - start_ms
    return probed_ms
