from itertools import combinations
import math
import unittest

from warehouse_twin.amr import ARC, LANES, PER_LANE, RADIUS
from warehouse_twin.motion import Fleet


class MobileRobotTests(unittest.TestCase):
    def test_lane_tangents_and_no_jump_at_wrap(self):
        self.assertEqual(RADIUS, 3.0)
        for lane in LANES:
            d = 0.0
            for x, z, dx, dz, length in lane.legs:
                self.assertAlmostEqual(lane.sample(d)[0], x)
                self.assertAlmostEqual(lane.sample(d)[1], z)
                for s in (d, d + length / 2, d + length,
                          d + length + ARC / 2, d + length + ARC):
                    # At every segment join, velocity equals heading at unit speed.
                    before, after = lane.sample(s - 1e-5), lane.sample(s + 1e-5)
                    yaw = lane.sample(s)[2]
                    self.assertAlmostEqual((after[0] - before[0]) / 2e-5,
                                           math.cos(yaw), delta=1e-5)
                    self.assertAlmostEqual((after[1] - before[1]) / 2e-5,
                                           -math.sin(yaw), delta=1e-5)
                d += length + ARC
            self.assertAlmostEqual(d, lane.length)

    def test_geometry_and_separation(self):
        fleet = Fleet()
        self.assertEqual(len(fleet.amrs), 24)
        self.assertEqual(PER_LANE, 6)
        bounds = [(-49.5, 49, -102, -48), (-49.5, 49, 48, 102),
                  (-94, -54, -103, 103), (-49.5, 44, -44, 46)]
        for i, lane in enumerate(LANES):
            vehicles = fleet.amrs[i * 6:(i + 1) * 6]
            for a, b in zip(vehicles, vehicles[1:]):
                self.assertIs(a.lane, lane)
                self.assertAlmostEqual(b.offset - a.offset, lane.length / 6)
        # Sample at least one full circuit of every lane.
        for tick in range(500):
            positions = [unit.pose(tick / 2)[:2] for unit in fleet.amrs]
            for i, (x, z) in enumerate(positions):
                xmin, xmax, zmin, zmax = bounds[i // 6]
                self.assertTrue(xmin <= x <= xmax and zmin <= z <= zmax)
            # The diameter of a circle enclosing the entire 1.5 x 1.2 m chassis.
            nearest = min(math.dist(a, b) for a, b in combinations(positions, 2))
            self.assertGreater(nearest, math.hypot(1.5, 1.2))

    def test_follow_simulation_time(self):
        for speed in (0.5, 1, 2):
            fleet = Fleet()
            fleet.command(dict(op="speed", value=speed))
            start = fleet.state(1)["amrs"]
            fleet.advance(0.05)
            moving = fleet.state(2)["amrs"]
            for i, (a, b) in enumerate(zip(start, moving)):
                ds = LANES[i // 6].speed * speed * 0.05
                self.assertAlmostEqual(math.dist(a[:2], b[:2]), ds, delta=0.0001)
            fleet.command(dict(op="pause", value=True))
            fleet.advance(1.0)
            self.assertEqual(moving, fleet.state(3)["amrs"])
            fleet.command(dict(op="pause", value=False))
            fleet.advance(0.1)
            self.assertNotEqual(moving, fleet.state(4)["amrs"])


if __name__ == "__main__":
    unittest.main()
