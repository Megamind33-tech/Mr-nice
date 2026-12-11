import unittest

from rondo_box.core import clock_offset_ms, deletable, find_gaps, finished, in_session, piece_timing, iso_ms, segment_start_ms, stream_info
from rondo_box.mediamtx import render


class Core(unittest.TestCase):
    def test_segment_names(self):
        ms = segment_start_ms("1797174002-123456.ts")
        self.assertEqual(iso_ms(ms), "2026-12-13T15:00:02.123Z")
        self.assertIsNone(segment_start_ms("1797174002-123456.ts.part"))
        self.assertIsNone(segment_start_ms("notes.txt"))

    def test_clock_offset(self):
        # Box is 250 ms ahead; 40 ms round trip.
        self.assertEqual(clock_offset_ms(10_250, 10_290, 10_020), 250)

    def test_stream_info(self):
        self.assertEqual(stream_info("1920,1080,25/1\n"), {"width": 1920, "height": 1080, "fps": 25.0})
        self.assertEqual(stream_info("1280,720,30000/1001"), {"width": 1280, "height": 720, "fps": 29.97})
        self.assertIsNone(stream_info(""))

    def test_finished_pieces(self):
        files = [("1797174000-000000.ts", 100.0), ("1797174002-000000.ts", 102.0), ("notes.txt", 50.0)]
        self.assertEqual(finished(files, 103.0, 6), ["1797174000-000000.ts"])
        self.assertEqual(finished(files, 110.0, 6), ["1797174000-000000.ts", "1797174002-000000.ts"])

    def test_in_session(self):
        s = {"id": "x", "startedAt": "2026-12-13T15:00:00Z"}
        start = segment_start_ms("1797174000-000000.ts")
        self.assertTrue(in_session(start, s))
        self.assertTrue(in_session(start - 4_000, s))
        self.assertFalse(in_session(start - 6_000, s))
        self.assertFalse(in_session(start, None))

    def test_piece_timing(self):
        self.assertEqual(piece_timing(1323, 2000, 3000), (1000, 2000))   # first piece stamped late: moved back
        self.assertEqual(piece_timing(1000, 2000, 3000), (1000, 2000))
        self.assertEqual(piece_timing(1000, 2000, 20000), (1000, 2000))  # camera dropped: next piece is later
        self.assertEqual(piece_timing(1000, 2000, None), (1000, 2000))

    def test_gaps(self):
        self.assertEqual(find_gaps([(0, 2000), (2000, 2000), (4000, 2000)]), [])
        self.assertEqual(find_gaps([(0, 2000), (10_000, 2000)]), [(2000, 8000)])

    def test_rolling_buffer_never_drops_unuploaded_recording(self):
        hour = 3600_000
        rows = [
            {"path": "a", "start_ms": 0, "session_id": None, "state": "local"},
            {"path": "b", "start_ms": 1, "session_id": "s", "state": "queued"},
            {"path": "c", "start_ms": 2, "session_id": "s", "state": "uploaded"},
            {"path": "d", "start_ms": 20 * hour, "session_id": None, "state": "local"},
        ]
        gone = [r["path"] for r in deletable(rows, 21 * hour, 12 * hour, need_space=False)]
        self.assertEqual(gone, ["a", "c"])
        # Short of disk with nothing old: the oldest safe piece goes, never the queued one.
        gone = [r["path"] for r in deletable(rows, 13 * hour, 24 * hour, need_space=True)]
        self.assertEqual(gone, ["a"])

    def test_mediamtx_config(self):
        y = render({"sources": {"main": {"kind": "rtsp", "url": "rtsp://u:p@10.0.0.5/s1"}, "wide": {"kind": "srt"}}})
        self.assertIn('  main:\n    source: "rtsp://u:p@10.0.0.5/s1"', y)
        self.assertIn("  wide:\n    source: publisher", y)
        with self.assertRaises(ValueError):
            render({"sources": {"x": {"kind": "usb"}}})


if __name__ == "__main__":
    unittest.main()


from rondo_box.core import KINDS, cut_ready, plan_cut, window  # noqa: E402


class Replays(unittest.TestCase):
    pieces = [(0, 2000, "a"), (2000, 2000, "b"), (4000, 2000, "c"), (6000, 2000, "d")]

    def test_window_and_kinds(self):
        self.assertEqual(window(10_000, 3, 1.5), (7000, 11_500))
        self.assertTrue(all(pre > 0 and post > 0 for pre, post in KINDS.values()))

    def test_plan_cut_inside_footage(self):
        p = plan_cut(self.pieces, (2500, 6500))
        self.assertEqual([f for f, _ in p["files"]], ["b", "c", "d"])
        self.assertEqual((p["offset_ms"], p["duration_ms"], p["start_ms"], p["partial"]), (500, 4000, 2500, False))

    def test_plan_cut_clipped_at_edges(self):
        p = plan_cut(self.pieces, (-3000, 1000))
        self.assertEqual((p["offset_ms"], p["duration_ms"], p["start_ms"], p["partial"]), (0, 1000, 0, True))
        self.assertIsNone(plan_cut(self.pieces, (9000, 12_000)))

    def test_plan_cut_skips_a_hole(self):
        holey = [(0, 2000, "a"), (5000, 2000, "b")]
        p = plan_cut(holey, (1000, 6000))
        self.assertEqual((p["offset_ms"], p["duration_ms"], p["partial"]), (1000, 2000, True))  # 1 s of a + 1 s of b

    def test_cut_ready(self):
        self.assertFalse(cut_ready(10_000, (0, 8000), 7000))
        self.assertTrue(cut_ready(10_000, (0, 8000), 8000))
        self.assertTrue(cut_ready(30_000, (0, 8000), None))

    def test_marked_footage_is_kept(self):
        rows = [{"path": "a", "start_ms": 0, "duration_ms": 2000, "session_id": None, "state": "local"},
                {"path": "b", "start_ms": 2000, "duration_ms": 2000, "session_id": None, "state": "local"}]
        gone = [r["path"] for r in deletable(rows, 10**9, 1000, False, keep=[(2500, 3000)])]
        self.assertEqual(gone, ["a"])
