"""ROS 2 control and transport. No web client computes robot trajectories."""

from collections import deque
import json
import math
import os
import select
import stat
import time

os.environ.setdefault("ROS_DOMAIN_ID", "87")
os.environ.setdefault("ROS_AUTOMATIC_DISCOVERY_RANGE", "LOCALHOST")

import rclpy
from geometry_msgs.msg import Pose, PoseArray, TransformStamped
from rclpy.executors import ExternalShutdownException, SingleThreadedExecutor
from rclpy.node import Node
from sensor_msgs.msg import JointState
from std_msgs.msg import String
from tf2_ros import TransformBroadcaster

from .motion import Fleet, valid_command


def parse(raw):
    if len(raw) <= 512:
        try:
            cmd = json.loads(raw)
            if valid_command(cmd):
                return cmd
        except (ValueError, RecursionError):
            pass
    return None


class Controller(Node):
    def __init__(self):
        super().__init__("stacker_controller", namespace="/warehouse")
        self.fleet = Fleet()
        self.seq = 0
        self.state_pub = self.create_publisher(String, "state", 1)
        self.create_subscription(String, "command", self.receive, 32)
        self.joint_pub = self.create_publisher(JointState, "joint_states", 1)
        self.amr_pub = self.create_publisher(PoseArray, "amr_poses", 1)
        self.amr_poses = PoseArray(poses=[Pose() for _ in self.fleet.amrs])
        self.amr_poses.header.frame_id = "warehouse"
        self.tf = TransformBroadcaster(self)
        self.joints = JointState()
        self.transforms = []
        for crane in self.fleet.cranes:
            ns = f"crane_{crane.id:02d}/"
            self.joints.name.extend(ns + part + "_joint" for part in ("rail", "lift", "fork"))
            parent = "warehouse"
            for part in ("base", "carriage", "fork"):
                t = TransformStamped()
                t.header.frame_id = parent
                t.child_frame_id = parent = ns + part + "_link"
                t.transform.rotation.w = 1.0
                self.transforms.append(t)
        self.last = time.monotonic()
        self.create_timer(0.05, self.tick)

    def receive(self, msg):
        cmd = parse(msg.data)
        if cmd:
            self.advance()
            self.fleet.command(cmd)

    def advance(self):
        now = time.monotonic()
        # Don't jump across the warehouse after a laptop wakes from sleep.
        self.fleet.advance(min(now - self.last, 0.1))
        self.last = now

    def tick(self):
        self.advance()
        self.seq += 1
        snapshot = self.fleet.state(self.seq)
        data = json.dumps(snapshot, separators=(",", ":"))
        self.state_pub.publish(String(data=data))
        stamp = self.get_clock().now().to_msg()
        self.amr_poses.header.stamp = stamp
        for pose, (x, z, yaw) in zip(self.amr_poses.poses, snapshot["amrs"]):
            pose.position.x, pose.position.y = x, -z
            pose.orientation.z = math.sin(yaw / 2)
            pose.orientation.w = math.cos(yaw / 2)
        self.amr_pub.publish(self.amr_poses)
        self.joints.header.stamp = stamp
        positions, velocities = [], []
        for i, crane in enumerate(self.fleet.cranes):
            x, lift, fork = crane.position
            positions.extend(crane.position)
            rate = 0 if self.fleet.paused or crane.fault else self.fleet.speed
            velocities.extend(v * rate for v in crane.velocity)
            base, carriage, tool = self.transforms[i * 3:i * 3 + 3]
            base.header.stamp = carriage.header.stamp = tool.header.stamp = stamp
            # Renderer (X, Y-up, Z) -> ROS (X, -Z, Y-up).
            base.transform.translation.x = x
            base.transform.translation.y = -crane.z
            carriage.transform.translation.z = lift
            tool.transform.translation.y = -fork
        self.joints.position = positions
        self.joints.velocity = velocities
        self.joint_pub.publish(self.joints)
        self.tf.sendTransform(self.transforms)


class Bridge(Node):
    """Pass complete lines across the subprocess boundary, including while paused."""

    def __init__(self, output):
        super().__init__("stdio_bridge", namespace="/warehouse")
        self.output = output
        if stat.S_ISFIFO(os.fstat(output).st_mode):
            os.set_blocking(output, False)
        self.closed = False
        self.unsent = b""
        self.buffer = b""
        self.pending = deque(maxlen=32)
        self.commands = self.create_publisher(String, "command", 32)
        self.create_subscription(String, "state", self.forward, 1)
        self.create_timer(0.02, self.poll)

    def forward(self, msg):
        # A pipe can accept only a prefix of a large frame. Never interleave frames.
        if self.unsent or self.closed:
            return
        data = msg.data.encode("utf-8")
        if len(data) <= 65536 and b"\n" not in data and b"\r" not in data:
            self.unsent = data + b"\n"
            self.flush()

    def flush(self):
        if not self.unsent:
            return
        try:
            written = os.write(self.output, self.unsent)
            self.unsent = self.unsent[written:]
        except BlockingIOError:
            # Keep only the unfinished line until the next timer tick.
            pass
        except BrokenPipeError:
            self.closed = True

    def poll(self):
        self.flush()
        if select.select([0], [], [], 0)[0]:
            chunk = os.read(0, 4096)
            if not chunk:
                self.closed = True
                return
            lines = (self.buffer + chunk).split(b"\n")
            self.buffer = lines.pop()[:513]
            for line in lines:
                cmd = parse(line)
                if cmd:
                    self.pending.append(String(data=json.dumps(cmd)))
        # Reliable, volatile commands. Avoid losing a command during DDS discovery.
        if self.pending and self.commands.get_subscription_count():
            while self.pending:
                self.commands.publish(self.pending.popleft())


def run(*, controller=True, bridge=True):
    # Keep middleware logging off the JSON channel, including native C++ logs.
    if bridge:
        output = os.dup(1)
        os.dup2(2, 1)
    rclpy.init()
    executor = SingleThreadedExecutor()
    nodes = []
    try:
        if controller:
            nodes.append(Controller())
        if bridge:
            transport = Bridge(output)
            nodes.append(transport)
        for node in nodes:
            executor.add_node(node)
        while rclpy.ok() and (not bridge or not transport.closed):
            executor.spin_once(timeout_sec=0.1)
    except (KeyboardInterrupt, ExternalShutdownException):
        pass
    finally:
        executor.shutdown()
        for node in nodes:
            node.destroy_node()
        rclpy.try_shutdown()
        if bridge:
            os.close(output)


def controller_main():
    run(bridge=False)


def bridge_main():
    run(controller=False)
