import unittest

import numpy as np

from worker.project import apply_h, fit_homography, project, vertices_m


def camera_h():
    """A made-up broadcast-style camera: pitch metres -> pixels, then its inverse is what the worker must recover."""
    return np.array([[9.0, 3.0, 120.0], [0.5, 6.0, 90.0], [0.0004, 0.0018, 1.0]])


def to_image(pts):
    return apply_h(camera_h(), np.array(pts, dtype=np.float64))


class Projection(unittest.TestCase):
    def test_landmarks_recover_metres(self):
        v = vertices_m()
        picks = [1, 6, 14, 17, 9, 25, 30]  # corners, halfway line, penalty spot
        img = to_image([v[i - 1] for i in picks])
        pts = [{"v": i, "x": float(x), "y": float(y)} for i, (x, y) in zip(picks, img)]
        h = fit_homography(pts)
        self.assertIsNotNone(h)
        target = np.array([[60.0, 35.0], [20.0, 10.0], [100.0, 60.0]])
        back = apply_h(h, to_image(target))
        self.assertLess(float(np.abs(back - target).max()), 0.05)

    def test_too_few_points_rejected(self):
        self.assertIsNone(fit_homography([{"v": 1, "x": 0, "y": 0}] * 3))

    def test_speed_distance_and_possession(self):
        # Two teams of 3. Player 1 (team 0) runs 6 m/s along the pitch holding the ball; the rest stand still.
        fps, stride, n = 25.0, 5, 40
        dt = stride / fps
        v = vertices_m()
        picks = [1, 6, 14, 17, 9, 25, 30]
        img = to_image([v[i - 1] for i in picks])
        cal = {"keyframes": [{"frame": 0, "points": [{"v": i, "x": float(x), "y": float(y)} for i, (x, y) in zip(picks, img)]}]}
        still = {2: (30.0, 20.0), 3: (30.0, 50.0), 4: (80.0, 20.0), 5: (80.0, 35.0), 6: (80.0, 50.0)}
        frames = []
        for k in range(n):
            runner = (20.0 + 6.0 * dt * k, 35.0)
            world = {1: runner, **still}
            ft = to_image(list(world.values()))
            rows = [[tid, 3, float(x) - 4, float(y) - 30, float(x) + 4, float(y), 0.9] for tid, (x, y) in zip(world, ft)]
            bx, by = to_image([(runner[0] + 0.5, runner[1])])[0]
            frames.append({"f": k * stride, "t": round(k * stride / fps, 3), "tracks": rows, "ball": [float(bx), float(by - 3), 0.9]})
        tracks = {str(t): {"role": "player", "team": 0 if t <= 3 else 1, "frames": n} for t in [1, *still]}
        out = project({"video": {"fps": fps, "stride": stride, "width": 1920, "height": 1080, "frames": n * stride}, "tracks": tracks, "frames": frames}, cal)
        s = out["pitch"]["stats"]
        self.assertAlmostEqual(s["1"]["top_speed_kmh"], 6.0 * 3.6, delta=2.5)
        self.assertAlmostEqual(s["1"]["distance_m"], 6.0 * dt * (n - 1), delta=6)
        self.assertLess(s["2"]["distance_m"], 2.0)
        self.assertGreater(out["pitch"]["possession"][0], 0.8)
        self.assertGreater(s["1"]["sprints"] + 1, 0)
        phys = out["pitch"]["physical"]
        self.assertNotIn("error", phys)
        # Player 1 runs at 6 m/s: almost all of it lands in the "run" and "high" bands, none in "walk".
        b = phys["players"]["1"]["bands_m"]
        self.assertGreater(b["run"] + b["high"], 0.7 * sum(b.values()))


if __name__ == "__main__":
    unittest.main()
