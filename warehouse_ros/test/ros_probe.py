"""End-to-end probe using an independent ROS participant in a test domain."""

import fcntl
import json
import math
import os
from pathlib import Path
import select
import subprocess
import sys
import time
import unittest

os.environ["ROS_DOMAIN_ID"] = "84"
os.environ["ROS_AUTOMATIC_DISCOVERY_RANGE"] = "LOCALHOST"

import rclpy
from geometry_msgs.msg import PoseArray
from sensor_msgs.msg import JointState
from std_msgs.msg import String
from tf2_msgs.msg import TFMessage

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from warehouse_twin.nodes import Bridge


class WarehouseTest(unittest.TestCase):
    def test_large_frames_on_a_backpressured_pipe(self):
        rclpy.init()
        self.addCleanup(rclpy.try_shutdown)
        read_fd, write_fd = os.pipe()
        self.addCleanup(os.close, read_fd)
        self.addCleanup(os.close, write_fd)
        bridge = Bridge(write_fd)
        self.addCleanup(bridge.destroy_node)
        capacity = fcntl.fcntl(write_fd, fcntl.F_GETPIPE_SZ)
        fill = capacity - 4096
        self.assertEqual(os.write(write_fd, b" " * fill), fill)
        msg = String(data=json.dumps({"data": "x" * 16000}))
        bridge.forward(msg)
        self.assertTrue(bridge.unsent)
        bridge.forward(String(data='{"skip":true}'))
        bridge.flush()
        received = os.read(read_fd, capacity)[fill:]
        for _ in range(5):
            if not bridge.unsent:
                break
            bridge.flush()
            self.assertTrue(select.select([read_fd], [], [], 1.0)[0])
            received += os.read(read_fd, capacity)
        self.assertFalse(bridge.unsent)
        self.assertEqual(received, (msg.data + "\n").encode())

    def test_round_trip(self):
        rclpy.init()
        self.addCleanup(rclpy.try_shutdown)
        node = rclpy.create_node("warehouse_test")
        self.addCleanup(node.destroy_node)
        states, joints, transforms, commands, transmitted = [], [], [], [], []
        amr_poses, payload_sizes = [], []

        def observe(name, result):
            node.create_subscription(String, "/warehouse/" + name,
                                     lambda msg: result.append(json.loads(msg.data)), 32)

        observe("command", commands)
        observe("state", states)
        node.create_subscription(JointState, "/warehouse/joint_states", joints.append, 1)
        node.create_subscription(TFMessage, "/tf", transforms.append, 1)
        node.create_subscription(PoseArray, "/warehouse/amr_poses", amr_poses.append, 1)
        control = node.create_publisher(String, "/warehouse/command", 5)
        self.assertEqual(node.count_publishers("/warehouse/state"), 0, "Test domain is busy")
        proc = subprocess.Popen([sys.executable, "-u", "-B", "run.py"],
                                cwd=Path(__file__).resolve().parents[1],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0)

        partial = b""

        def wait_for(check, timeout=5.0):
            nonlocal partial
            deadline = time.monotonic() + timeout
            while time.monotonic() < deadline:
                self.assertIsNone(proc.poll(), "warehouse exited early")
                rclpy.spin_once(node, timeout_sec=0.02)
                if select.select([proc.stdout], [], [], 0)[0]:
                    lines = (partial + os.read(proc.stdout.fileno(), 65536)).split(b"\n")
                    partial = lines.pop()
                    payload_sizes.extend(len(line) for line in lines)
                    transmitted.extend(json.loads(line) for line in lines)
                if check():
                    return
            self.fail("Timed out waiting for ROS or bridge messages")

        def send(cmd):
            proc.stdin.write((json.dumps(cmd) + "\n").encode())
            wait_for(lambda: cmd in commands)

        def c10():
            return transmitted[-1]["cranes"][9]

        try:
            wait_for(lambda: len(transmitted) >= 5 and states and joints and transforms and amr_poses
                     and control.get_subscription_count(), timeout=12.0)
            self.assertEqual(len(transmitted[-1]["cranes"]), 14)
            self.assertEqual(len(transmitted[-1]["amrs"]), 24)
            self.assertNotEqual(transmitted[0]["amrs"], transmitted[-1]["amrs"])
            self.assertTrue(c10()["fault"])
            self.assertEqual(len(joints[-1].name), 42)
            self.assertEqual(len(transforms[-1].transforms), 42)
            self.assertEqual(joints[-1].position[27], -30.5)
            self.assertEqual(transforms[-1].transforms[27].transform.translation.y, -7.5)
            self.assertEqual(transforms[-1].transforms[28].transform.translation.z, 1.3)
            send({"op": "reset", "id": 10})
            wait_for(lambda: not c10()["fault"] and c10()["x"] > -30.45)
            send({"op": "pause", "value": True})
            wait_for(lambda: transmitted[-1]["paused"])
            paused = transmitted[-1]
            wait_for(lambda: transmitted[-1]["seq"] >= paused["seq"] + 5)
            self.assertEqual(transmitted[-1]["time"], paused["time"])
            self.assertEqual(transmitted[-1]["cranes"], paused["cranes"])
            self.assertEqual(transmitted[-1]["amrs"], paused["amrs"])
            wait_for(lambda: amr_poses[-1].poses[0].position.x == paused["amrs"][0][0])
            self.assertEqual(amr_poses[-1].header.frame_id, "warehouse")
            self.assertEqual(len(amr_poses[-1].poses), 24)
            for (x, z, yaw), ros in zip(paused["amrs"], amr_poses[-1].poses):
                self.assertEqual((ros.position.x, ros.position.y, ros.position.z), (x, -z, 0.0))
                self.assertAlmostEqual(ros.orientation.z, math.sin(yaw / 2))
                self.assertAlmostEqual(ros.orientation.w, math.cos(yaw / 2))
            send({"op": "speed", "value": 2})
            wait_for(lambda: transmitted[-1]["speed"] == 2)
            send({"op": "pause", "value": False})
            wait_for(lambda: not transmitted[-1]["paused"] and c10()["vx"] > 0)
            self.assertNotEqual(transmitted[-1]["amrs"], paused["amrs"])
            # A command emitted by an entirely separate ROS node reaches the viewer.
            control.publish(String(data='{"op":"fault","id":10}'))
            wait_for(lambda: c10()["fault"] and c10()["vx"] == 0.0)
            last = transmitted[-1]
            wait_for(lambda: last in states)
            print(f"{len(transmitted)} JSON snapshots, {len(states)} ROS snapshots, "
                  f"{len(commands)} commands, {len(joints[-1].name)} joints, "
                  f"{len(transforms[-1].transforms)} transforms, "
                  f"{len(amr_poses[-1].poses)} AMRs, "
                  f"{min(payload_sizes)}..{max(payload_sizes)} bytes per JSON frame")
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                self.fail("Simulator did not exit after stdin EOF")
            finally:
                proc.stdout.close()
        self.assertEqual(proc.returncode, 0)


if __name__ == "__main__":
    unittest.main()
