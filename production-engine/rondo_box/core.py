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


def deletable(rows: list[dict], now_ms: int, retention_ms: int, need_space: bool, keep: list[tuple[int, int]] = ()) -> list[dict]:
    """
    Segments the rolling buffer may delete, oldest first. Never deleted: footage of a recording that has not reached
    the platform, and footage inside a marked moment's window (`keep`). Past the retention window everything else
    goes; when the disk is short, the oldest go early.
    """
    safe = [r for r in rows if (r["session_id"] is None or r["state"] in ("uploaded", "skipped"))
            and not any(overlaps(r["start_ms"], r.get("duration_ms", 0), w) for w in keep)]
    safe.sort(key=lambda r: r["start_ms"])
    old = [r for r in safe if now_ms - r["start_ms"] > retention_ms]
    if old or not need_space:
        return old
    return safe[: max(1, len(safe) // 10)]


def piece_timing(start_ms: int, probed_ms: int | None, next_start_ms: int | None) -> tuple[int, int | None]:
    """
    A piece's (start, length). Pieces are stamped with the arrival time of their first frame, which is exact once a
    stream runs. The first piece after a camera (re)connects can be stamped late (frames arrive in a burst while
    the link starts up). Measured: its content is the full length, so when it overlaps the next piece, its start is
    moved back to end exactly where the next one begins.
    """
    if probed_ms and next_start_ms is not None and next_start_ms - start_ms < probed_ms and next_start_ms > start_ms:
        return next_start_ms - probed_ms, probed_ms
    return start_ms, probed_ms


# ------------------------------------------------------------------------------------------ replays

# Seconds kept before and after the moment an operator marks, by kind of moment.
KINDS = {
    "goal": (20, 10), "chance": (12, 6), "save": (12, 6), "foul": (10, 6), "card": (10, 8),
    "corner": (8, 10), "other": (10, 6),
}


def window(at_ms: int, pre_s: float, post_s: float) -> tuple[int, int]:
    return at_ms - round(pre_s * 1000), at_ms + round(post_s * 1000)


def overlaps(start_ms: int, dur_ms: int, win: tuple[int, int]) -> bool:
    return start_ms < win[1] and start_ms + dur_ms > win[0]


def plan_cut(pieces: list[tuple[int, int, str]], win: tuple[int, int]) -> dict | None:
    """
    Which recorded pieces (start_ms, duration_ms, path) make a replay of the window, and where to trim.
    Pieces are joined end to end, so a hole in the footage is skipped and the replay is marked partial.
    Returns None when no footage covers the window.
    """
    use = sorted(p for p in pieces if overlaps(p[0], p[1], win))
    if not use:
        return None
    start = max(win[0], use[0][0])
    end = min(win[1], use[-1][0] + use[-1][1])
    gaps = sum(g for _, g in find_gaps([(s, d) for s, d, _ in use], tolerance_ms=100))
    holes_inside = sum(max(0, min(b[0], end) - max(a[0] + a[1], start)) for a, b in zip(use, use[1:]))
    return {
        "files": [(path, dur) for _, dur, path in use],
        "offset_ms": start - use[0][0],
        "duration_ms": end - start - holes_inside,
        "start_ms": start,
        "partial": start > win[0] or end < win[1] or gaps > 0,
    }


def cut_ready(now_ms: int, win: tuple[int, int], indexed_end_ms: int | None, give_up_after_ms: int = 20_000) -> bool:
    """A replay can be cut once footage past the window's end is indexed, or after waiting a while (camera lost)."""
    return (indexed_end_ms is not None and indexed_end_ms >= win[1]) or now_ms > win[1] + give_up_after_ms
