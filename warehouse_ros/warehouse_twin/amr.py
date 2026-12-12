"""Ground robots on dedicated, rounded perimeter lanes in the fulfillment hall."""

from dataclasses import dataclass
import math


RADIUS = 3.0
PER_LANE = 6
ARC = RADIUS * math.pi / 2


class Lane:
    def __init__(self, xmin, xmax, zmin, zmax, speed):
        self.speed = speed
        width, depth = xmax - xmin - 2 * RADIUS, zmax - zmin - 2 * RADIUS
        # Straight segment start, unit tangent, distance to the next corner.
        self.legs = (
            (xmin + RADIUS, zmin, 1, 0, width),
            (xmax, zmin + RADIUS, 0, 1, depth),
            (xmax - RADIUS, zmax, -1, 0, width),
            (xmin, zmax - RADIUS, 0, -1, depth),
        )
        self.length = 2 * (width + depth) + 4 * ARC

    def sample(self, distance):
        """Return (X, Z, yaw) with yaw measured from +X towards -Z."""
        d = distance % self.length
        for i, (x, z, dx, dz, length) in enumerate(self.legs):
            yaw = -i * math.pi / 2
            if d <= length:
                return x + d * dx, z + d * dz, yaw
            d -= length
            if d < ARC or i == 3:
                angle = d / RADIUS
                forward = length + RADIUS * math.sin(angle)
                lateral = RADIUS * (1 - math.cos(angle))
                return (x + dx * forward - dz * lateral,
                        z + dz * forward + dx * lateral, yaw - angle)
            d -= ARC


LANES = (
    Lane(-49.5, 49.0, -102.0, -48.0, 2.0),
    Lane(-49.5, 49.0, 48.0, 102.0, 1.85),
    Lane(-94.0, -54.0, -103.0, 103.0, 2.2),
    Lane(-49.5, 44.0, -44.0, 46.0, 1.75),
)


@dataclass(frozen=True)
class MobileRobot:
    lane: Lane
    offset: float

    def pose(self, sim_time):
        distance = self.offset + self.lane.speed * sim_time
        return [round(v, 5) for v in self.lane.sample(distance)]


def mobile_fleet():
    # Stable order: A01..A06, B01..B06, C01..C06, D01..D06.
    return [MobileRobot(lane, lane.length * (index + 0.2 * row) / PER_LANE)
            for row, lane in enumerate(LANES) for index in range(PER_LANE)]
