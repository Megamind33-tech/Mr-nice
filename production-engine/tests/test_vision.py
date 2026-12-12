"""Phase 3 tests. Need numpy (pip install numpy); the ONNX test also needs onnxruntime and onnx, and is skipped without them."""
import json
import tempfile
import unittest
from pathlib import Path

try:
    import numpy as np
except ImportError:  # pragma: no cover
    np = None


@unittest.skipIf(np is None, "numpy not installed")
class Geometry(unittest.TestCase):
    def test_homography_round_trip(self):
        from rondo_box.vision.geometry import fit_homography, reprojection_error_m, to_pitch
        # A tilted camera view of the pitch: build the true mapping, then fit it back from 6 marked points.
        true = np.array([[0.08, 0.01, -5.0], [0.0, 0.2, -30.0], [0.0, 0.002, 1.0]])
        inv = np.linalg.inv(true)
        pitch = [(0, 0), (105, 0), (105, 68), (0, 68), (52.5, 34), (16.5, 13.84)]
        image = []
        for p in pitch:
            x, y, w = inv @ np.array([p[0], p[1], 1.0])
            image.append((x / w, y / w))
        h = fit_homography(image, pitch)
        self.assertLess(reprojection_error_m(h, image, pitch), 1e-6)
        self.assertAlmostEqual(to_pitch(h, image[4])[0], 52.5, places=4)
        with self.assertRaises(ValueError):
            fit_homography(image[:3], pitch[:3])


def ball_path(points, t0=0, fps=10):
    """Linear segments between (x, y, seconds) waypoints, sampled at fps. Returns [(t_ms, (x, y))]."""
    out = []
    for (x0, y0, s0), (x1, y1, s1) in zip(points, points[1:]):
        n = max(1, round((s1 - s0) * fps))
        for i in range(n):
            f = i / n
            out.append((t0 + round((s0 + f * (s1 - s0)) * 1000), (x0 + f * (x1 - x0), y0 + f * (y1 - y0))))
    out.append((t0 + round(points[-1][2] * 1000), points[-1][:2]))
    return out


@unittest.skipIf(np is None, "numpy not installed")
class Events(unittest.TestCase):
    def run_path(self, path, players=()):
        from rondo_box.vision.events import EventEngine
        eng, found = EventEngine(), []
        for t, p in path:
            found += eng.step(t, p, players)
        return found

    def kinds(self, ev):
        return [e.kind for e in ev]

    def test_attack_shot_goal(self):
        # Ball carried into the box, then struck at 25 m/s into the middle of the goal at x = 105.
        ev = self.run_path(ball_path([(70, 34, 0), (85, 30, 3), (88, 31, 3.5), (105.5, 34, 4.2)]))
        self.assertEqual(self.kinds(ev), ["dangerous_attack", "shot", "goal"])
        self.assertTrue(all(0 < e.confidence <= 0.99 and e.why for e in ev))

    def test_shot_wide_is_near_miss_then_corner(self):
        ev = self.run_path(ball_path([(85, 34, 0), (105.5, 40, 0.9), (107, 41, 1.5), (104.5, 67, 12), (104.5, 67, 15)]))
        self.assertEqual(self.kinds(ev), ["shot", "near_miss", "corner"])

    def test_save(self):
        ev = self.run_path(ball_path([(85, 34, 0), (101, 34, 0.7), (96, 30, 1.2), (95, 29, 2)]), players=[(101, 34)])
        self.assertIn("save", self.kinds(ev))
        self.assertNotIn("goal", self.kinds(ev))

    def test_slow_ball_toward_goal_is_not_a_shot(self):
        ev = self.run_path(ball_path([(80, 34, 0), (95, 34, 5)]))
        self.assertNotIn("shot", self.kinds(ev))

    def test_lost_ball_lowers_confidence(self):
        from rondo_box.vision.events import EventEngine
        clear = self.run_path(ball_path([(85, 34, 0), (105.5, 34, 0.8)]))
        eng, foggy = EventEngine(), []
        for i, (t, p) in enumerate(ball_path([(85, 34, 0), (105.5, 34, 0.8)])):
            foggy += eng.step(t, p if i % 2 == 0 or i > 6 else None)
        g1 = next(e for e in clear if e.kind == "goal").confidence
        g2 = next((e for e in foggy if e.kind == "goal"), None)
        self.assertTrue(g2 is None or g2.confidence < g1)

    def test_thresholds_filter(self):
        from rondo_box.vision.events import EventEngine
        eng = EventEngine(thresholds={"dangerous_attack": 1.0, "shot": 1.0, "goal": 0.5, "save": 1, "near_miss": 1, "corner": 1, "foul": 1})
        ev = []
        for t, p in ball_path([(70, 34, 0), (85, 30, 3), (88, 31, 3.5), (105.5, 34, 4.2)]):
            ev += eng.step(t, p)
        self.assertEqual(self.kinds(ev), ["goal"])


@unittest.skipIf(np is None, "numpy not installed")
class Tracking(unittest.TestCase):
    def test_players_keep_ids(self):
        from rondo_box.vision.detector import Detection
        from rondo_box.vision.tracker import PlayerTracker
        tr = PlayerTracker()
        ids = set()
        for f in range(20):
            dets = [Detection("person", (100 + 3 * f, 200, 130 + 3 * f, 280), 0.9), Detection("person", (400 - 2 * f, 210, 430 - 2 * f, 290), 0.8 if f % 4 else 0.3)]
            ids |= {t.id for t in tr.update(dets)}
        self.assertEqual(ids, {1, 2})

    def test_ball_rejects_impossible_jump(self):
        from rondo_box.vision.tracker import BallTracker
        b = BallTracker()
        b.update(0, [((50, 30), 0.9)])
        b.update(100, [((51, 30), 0.9), ((90, 10), 0.95)])  # second one would be 400 m/s
        self.assertEqual(b.pos, (51, 30))
        b.update(2000, [])
        self.assertIsNone(b.pos)


class Evaluation(unittest.TestCase):
    def test_precision_recall(self):
        from rondo_box.vision.evaluate import evaluate
        truth = [{"kind": "goal", "t_ms": 10_000}, {"kind": "goal", "t_ms": 50_000}, {"kind": "shot", "t_ms": 9000}]
        found = [{"kind": "goal", "t_ms": 11_000}, {"kind": "goal", "t_ms": 90_000}, {"kind": "shot", "t_ms": 9200}, {"kind": "shot", "t_ms": 30_000}]
        r = evaluate(truth, found)
        self.assertEqual((r["goal"]["tp"], r["goal"]["fp"], r["goal"]["fn"], r["goal"]["precision"], r["goal"]["recall"]), (1, 1, 1, 0.5, 0.5))
        self.assertEqual((r["shot"]["precision"], r["shot"]["recall"], r["shot"]["mean_offset_ms"]), (0.5, 1.0, 200))


@unittest.skipIf(np is None, "numpy not installed")
class Register(unittest.TestCase):
    def test_unlisted_or_altered_models_are_refused(self):
        from rondo_box.vision.detector import ModelNotApproved, approved_entry
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "m.onnx"
            f.write_bytes(b"not the registered model")
            with self.assertRaises(ModelNotApproved):
                approved_entry("rtdetr-r18vd-coco", f)
            with self.assertRaises(ModelNotApproved):
                approved_entry("yolov8n", f)
            reg = {"models": [{"id": "x", "sha256": "0", "approved": False}]}
            with self.assertRaises(ModelNotApproved):
                approved_entry("x", f, reg)

    def test_register_records_licences(self):
        from rondo_box.vision.detector import register
        for m in register()["models"]:
            self.assertTrue(all(m["licence"].get(k) for k in ("code", "weights", "trainingData")), m["id"])
            self.assertNotIn("ultralytics", json.dumps(m).lower())

    def test_detr_decoding(self):
        from rondo_box.vision.detector import decode_detr, letterbox
        frame = np.zeros((360, 640, 3), dtype=np.uint8)
        img, scale, pad = letterbox(frame, 640)
        self.assertEqual((img.shape, scale, pad), ((640, 640, 3), 1.0, (0, 140)))
        logits = np.full((3, 80), -10.0)
        logits[0, 0] = 3.0     # a person
        logits[1, 32] = 1.0    # a ball
        boxes = np.array([[0.5, 0.5, 0.1, 0.2], [0.25, 0.4, 0.02, 0.02], [0, 0, 0, 0]])
        dets = decode_detr(logits, boxes, {"person": 0, "ball": 32}, 0.5, 640, scale, pad)
        self.assertEqual([d.cls for d in dets], ["person", "ball"])
        self.assertEqual([round(v) for v in dets[0].box], [288, 116, 352, 244])


if __name__ == "__main__":
    unittest.main()


@unittest.skipIf(np is None, "numpy not installed")
class Restarts(unittest.TestCase):
    def test_no_speed_across_a_lost_ball(self):
        """Ball placed elsewhere after being out of sight: not a 76 m/s 'attack'."""
        from rondo_box.vision.events import EventEngine
        eng, ev = EventEngine(), []
        path = ball_path([(104.6, 67.2, 0), (104.6, 67.2, 2)]) + [(t, None) for t in range(2100, 2800, 125)] + ball_path([(95, 45, 2.8), (95, 40, 5.8)])
        for t, p in path:
            ev += eng.step(t, p)
        self.assertNotIn("dangerous_attack", [e.kind for e in ev])


    def test_no_speed_after_tracker_hold(self):
        """The tracker holds a lost ball for a moment, then reports it gone; the next sighting starts afresh."""
        from rondo_box.vision.events import EventEngine
        eng, ev = EventEngine(), []
        path = ball_path([(104.6, 67.2, 0), (104.6, 67.2, 2.6)]) + [(2725, None), (2850, None), (2975, None)] + ball_path([(95, 45, 3.1), (95, 40, 6)])
        for t, p in path:
            ev += eng.step(t, p)
        self.assertNotIn("dangerous_attack", [e.kind for e in ev])

    def _foul_run(self, players_near: bool, stop_after_s: float):
        from rondo_box.vision.events import EventEngine
        eng, ev = EventEngine(), []
        path = ball_path([(75, 30, 0), (72, 31, 1)]) + ball_path([(72, 31, 1 + stop_after_s), (72, 31, 8)])
        for t, p in path:
            near = [(p[0] - 1.4, p[1] + 0.3), (p[0] + 1.2, p[1] - 0.6)] if players_near and t <= 1000 else []
            ev += eng.step(t, p, near)
        return [e for e in ev if e.kind == "foul"]

    def test_foul_after_contest_then_stop(self):
        fouls = self._foul_run(True, 0)
        self.assertEqual(len(fouls), 1)
        self.assertGreaterEqual(fouls[0].confidence, 0.65)
        self.assertLessEqual(abs(fouls[0].t_ms - 1000), 200)

    def test_no_foul_without_contest(self):
        self.assertEqual(self._foul_run(False, 0), [])
