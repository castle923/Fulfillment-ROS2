import unittest

from warehouse_twin.motion import Axis, Crane, Fleet, LIMITS, valid_command


class MotionTests(unittest.TestCase):
    def test_profiles_stop_at_both_ends(self):
        for end in (-40.0, -0.06, 0.0, 0.12, 1.75, 16.0):
            for speed, accel in LIMITS:
                axis = Axis.move(0.0, end, (speed, accel))
                self.assertEqual(axis.sample(0), (0, 0))
                self.assertEqual(axis.sample(axis.duration), (end, 0))
                pos = vel = 0.0
                dt = axis.duration / 100
                for k in range(1, 101):
                    next_pos, next_vel = axis.sample(k * dt)
                    self.assertLessEqual(abs(next_pos - pos), speed * dt + 1e-9)
                    self.assertLessEqual(abs(next_vel - vel), accel * dt + 1e-9)
                    self.assertLessEqual(abs(next_vel), speed + 1e-9)
                    pos, vel = next_pos, next_vel

    def test_fault_freezes_only_one_and_reset_resumes(self):
        f = Fleet()
        c = f.cranes[9]
        self.assertTrue(c.fault and c.loaded)
        self.assertEqual(c.position, (-30.5, 1.3, 0.0))
        self.assertEqual(c.z, 7.5)
        other = f.cranes[7].position
        f.advance(0.5)
        self.assertNotEqual(other, f.cranes[7].position)
        self.assertEqual(c.position, (-30.5, 1.3, 0.0))
        self.assertTrue(f.command(dict(op="reset", id=10)))
        f.advance(0.5)
        self.assertGreater(c.position[0], -30.5)
        last = c.position
        self.assertTrue(f.command(dict(op="fault", id=10)))
        f.advance(1.0)
        self.assertEqual(last, c.position)
        self.assertEqual(c.state(False)["vx"], 0.0)
        self.assertTrue(f.command(dict(op="reset", id=10)))
        f.advance(0.1)
        self.assertGreater(c.position[0], last[0])

    def test_replay_restages_only_the_featured_slot(self):
        f = Fleet()
        f.command(dict(op="reset", id=10))
        f.advance(92)
        f.command(dict(op="pause", value=True))
        before = f.state(1)
        self.assertFalse(f.command(dict(op="demo", id=2)))
        self.assertTrue(f.command(dict(op="demo", id=10)))
        self.assertFalse(f.paused)
        self.assertEqual(f.time, before["time"])
        self.assertEqual(f.cranes[9].position, (-30.5, 1.3, 0.0))
        self.assertTrue(f.cranes[9].fault and f.cranes[9].loaded)
        self.assertEqual(f.cranes[9].cycles, before["cranes"][9]["cycles"])
        self.assertEqual(f.cranes[0].state(True), before["cranes"][0])

    def test_pause_and_speed(self):
        f = Fleet()
        for speed in (0.5, 1, 2):
            self.assertTrue(f.command(dict(op="speed", value=speed)))
            last = f.time
            f.advance(0.5)
            self.assertAlmostEqual(f.time, last + 0.5 * speed)
            f.command(dict(op="pause", value=True))
            then = f.state(1)
            f.advance(3.0)
            self.assertEqual(then, f.state(1))
            self.assertTrue(all(c["vx"] == c["vy"] == 0 for c in then["cranes"]))
            f.command(dict(op="pause", value=False))

    def test_all_cranes_transfer_only_at_supported_positions(self):
        for number in range(1, 15):
            c = Crane(number)
            c.fault = False
            self.assertEqual(c.z, (number - 8.5) * 5)
            self.assertTrue(1 <= c.level <= 11 and 1 <= c.bay <= 32)
            transfers = set()
            for _ in range(3200):
                loaded = c.loaded
                prev_leg = c.leg
                c.advance(0.05)
                self.assertFalse(c.loaded and c.stored)
                x, y, fork = c.position
                self.assertTrue(-30.5 <= x <= 35.0)
                self.assertTrue(0.88 <= y <= 21.08)
                self.assertTrue(abs(fork) <= 1.75)
                if fork:
                    self.assertIn(x, (-30.5, -29 + c.bay * 2))
                    self.assertEqual(c.velocity[0], 0)
                if loaded != c.loaded:
                    transfers.add(prev_leg.phase)
                    rack = prev_leg.phase in ("store", "retrieve")
                    self.assertEqual(x, -29 + c.bay * 2 if rack else -30.5)
                    self.assertEqual(fork, c.side * 1.75 if rack else -1.75)
                    self.assertAlmostEqual(y, 0.95 + (c.level - 1) * 2 if rack else 0.95,
                                           delta=0.004)
                if c.cycles >= 2 and len(transfers) == 4:
                    break
            self.assertGreaterEqual(c.cycles, 2)
            self.assertEqual(transfers, {"store", "retrieve", "unload", "pickup"})

    def test_invalid_commands(self):
        for cmd in [None, [], 42, {}, {"op": []}, {"op": "reset", "id": True},
                    {"op": "reset", "id": 0}, {"op": "fault", "id": 15},
                    {"op": "pause", "value": 1}, {"op": "speed", "value": True},
                    {"op": "speed", "value": 4}, {"op": "speed", "value": "1"}]:
            self.assertFalse(valid_command(cmd))


if __name__ == "__main__":
    unittest.main()
