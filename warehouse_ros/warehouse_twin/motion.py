"""Deterministic crane and mobile robot motion in metres and simulation seconds."""

from dataclasses import dataclass
import math
from typing import NamedTuple

from .amr import mobile_fleet

COUNT = 14
DOCK_X = -30.5
DOCK_LIFT = 0.95
FORK_REACH = 1.75
CLEARANCE = 0.12
FORK_GAP = 0.06
# (top speed, acceleration) for rail, lift, and telescoping fork.
LIMITS = ((4.5, 2.3), (1.75, 1.6), (1.1, 2.5))
ZERO = (0.0, 0.0, 0.0)


class Leg(NamedTuple):
    phase: str
    target: tuple[float, float, float]
    dwell: float = 0.0
    # Exact instant at which the pallet changes support.
    transfer: str = ""


def station(x, y, fork, place, take):
    """Lower onto the support, withdraw, wait, then pick up the same pallet."""
    above = y + CLEARANCE
    below = y - FORK_GAP
    yield Leg(place, (x, above, fork))
    yield Leg(place, (x, y, fork), transfer=place)
    yield Leg(place, (x, below, fork))
    yield Leg(place, (x, below, 0.0))
    yield Leg(place, (x, below, 0.0), dwell=2.0)
    yield Leg(take, (x, below, fork))
    yield Leg(take, (x, y, fork), transfer=take)
    yield Leg(take, (x, above, fork))
    yield Leg(take, (x, above, 0.0))


@dataclass(frozen=True)
class Axis:
    """Rest-to-rest triangular or trapezoidal trajectory."""
    start: float
    end: float
    acceleration: float
    ramp: float
    duration: float

    @classmethod
    def move(cls, start, end, limits):
        speed, acceleration = limits
        distance = abs(end - start)
        ramp = min(speed / acceleration, math.sqrt(distance / acceleration))
        duration = ramp + distance / (acceleration * ramp) if ramp else 0.0
        return cls(start, end, math.copysign(acceleration, end - start), ramp, duration)

    def sample(self, t):
        if t >= self.duration:
            return self.end, 0.0
        if t < self.ramp:
            v = self.acceleration * t
            return self.start + 0.5 * v * t, v
        remaining = self.duration - t
        if remaining < self.ramp:
            v = self.acceleration * remaining
            return self.end - 0.5 * v * remaining, v
        v = self.acceleration * self.ramp
        return self.start + (t - self.ramp / 2) * v, v


class Crane:
    def __init__(self, number):
        self.id = number
        self.z = (number - 8.5) * 5.0
        self.bay = 5 + (number * 11 + 9) % 28
        self.level = 2 + (number * 7 + 4) % 10
        self.side = 1 if number % 2 else -1
        x, y = -29.0 + 2 * self.bay, DOCK_LIFT + 2 * (self.level - 1)
        self.route = [
            Leg("to_rack", (x, y + CLEARANCE, 0.0)),
            *station(x, y, self.side * FORK_REACH, "store", "retrieve"),
            Leg("to_dock", (DOCK_X, DOCK_LIFT + CLEARANCE, 0.0)),
            *station(DOCK_X, DOCK_LIFT, -FORK_REACH, "unload", "pickup"),
        ]
        self.fault = number == 10
        self.loaded, self.stored = True, False
        self.cycles = 0
        self.position = (DOCK_X, 1.3 if self.fault else DOCK_LIFT + CLEARANCE, 0.0)
        self.velocity = ZERO
        self._begin(0)
        if not self.fault:
            # Spread operations over the cycle without inventing in-flight poses.
            self.advance(1.5 + (number * 13.7) % 42)
            self.cycles = 0

    def _begin(self, index):
        self.index = index
        self.leg = self.route[index]
        self.elapsed = 0.0
        self.axes = [Axis.move(a, b, limits)
                     for a, b, limits in zip(self.position, self.leg.target, LIMITS)]
        self.duration = max(self.leg.dwell, *(axis.duration for axis in self.axes))

    def advance(self, dt):
        if self.fault:
            return
        while dt > 0:
            remaining = self.duration - self.elapsed
            if dt < remaining:
                self.elapsed += dt
                self.position, self.velocity = zip(*(a.sample(self.elapsed) for a in self.axes))
                return
            dt -= remaining
            self.position, self.velocity = self.leg.target, ZERO
            if self.leg.transfer:
                self.loaded = self.leg.transfer in ("retrieve", "pickup")
                self.stored = self.leg.transfer == "store"
                if self.leg.transfer == "unload":
                    self.cycles += 1
            self._begin((self.index + 1) % len(self.route))

    def state(self, paused):
        x, lift, fork = self.position
        vx, vy, _ = ZERO if paused or self.fault else self.velocity
        return dict(id=self.id, x=round(x, 5), z=self.z, lift=round(lift, 5),
                    fork=round(fork, 5), vx=round(vx, 4), vy=round(vy, 4),
                    loaded=self.loaded, phase=self.leg.phase, fault=self.fault,
                    bay=self.bay, level=self.level, side=self.side,
                    stored=self.stored, cycles=self.cycles)


def valid_command(cmd):
    if not isinstance(cmd, dict):
        return False
    op = cmd.get("op")
    if op == "demo":
        return type(cmd.get("id")) is int and cmd["id"] == 10
    if op in ("fault", "reset"):
        number = cmd.get("id")
        return type(number) is int and 1 <= number <= COUNT
    value = cmd.get("value")
    if op == "pause":
        return type(value) is bool
    return op == "speed" and type(value) in (int, float) and value in (0.5, 1, 2)


class Fleet:
    def __init__(self):
        self.cranes = [Crane(n) for n in range(1, COUNT + 1)]
        self.amrs = mobile_fleet()
        self.time = 0.0
        self.paused = False
        self.speed = 1.0

    def command(self, cmd):
        if not valid_command(cmd):
            return False
        op = cmd["op"]
        if op == "demo":
            # Re-stage only the featured crane at its dock, preserving counts.
            featured = Crane(10)
            featured.cycles = self.cranes[9].cycles
            self.cranes[9] = featured
            self.paused = False
        elif op == "pause":
            self.paused = cmd["value"]
        elif op == "speed":
            self.speed = float(cmd["value"])
        else:
            self.cranes[cmd["id"] - 1].fault = op == "fault"
        return True

    def advance(self, dt):
        if self.paused:
            return
        dt *= self.speed
        self.time += dt
        for crane in self.cranes:
            crane.advance(dt)

    def state(self, seq):
        return dict(seq=seq, time=round(self.time, 5), paused=self.paused,
                    speed=self.speed, cranes=[c.state(self.paused) for c in self.cranes],
                    amrs=[unit.pose(self.time) for unit in self.amrs])
