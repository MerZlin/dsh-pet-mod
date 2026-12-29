"""Motion tracks for the two original, short-legged companions in examples/."""

from math import cos, pi, sin

from .spine.gait import _foot


class SmallSteps:
    def __init__(self, running, bunny):
        self.run = running
        self.stride = (178 if bunny else 186) if running else (98 if bunny else 108)
        self.stance = 0.36 if running else 0.56
        self.samples = 64
        self.first = round(self.stance * self.samples / 2)
        self.bunny = bunny

    def frame_at(self, distance, extent, stride_px, effort, *, arriving=False):
        # Short-legged companions have independent paw tracks, no ankle IK.
        dx = stride_px / self.samples
        step = round(distance / dx)
        return (step + self.first) % self.samples, effort, (step * dx - distance) * effort

    def sample(self, phase, effort):
        phase %= 1
        wave = sin(phase * pi * 2)
        bob = 0.5 - 0.5 * cos(4 * pi * (phase - self.stance / 2))
        lean = 12 if self.run else 5
        amp = 44 if self.run else 23
        # The local rest pose faces left, so the stance compensation is positive.
        pose = {
            "hips": (0, -3 * wave, (14 if self.run else 6) * bob - 4),
            "body": (lean + 2 * wave, 0, 0),
            "head": (-0.78 * lean - wave * 3, 0, -3 * bob),
            "armL": (amp * wave, 0, 0),
            "armR": (-amp * wave, 0, 0),
            "earL": (4 * wave - (16 if self.bunny else 7) * bob, 0, 0),
            "earR": (6 * wave - (12 if self.bunny else 6) * bob, 0, 0),
            "tail": (9 + 8 * sin(phase * 2 * pi - 0.5), 0, 2),
            "ribbon": (-12 * wave, 0, 0),
        }
        for side, offset in (("L", 0.0), ("R", 0.5)):
            x, lift, angle = _foot((phase + offset) % 1, self.stride, self.stance, 27 if self.run else 14)
            pose["foot" + side] = (-0.7 * angle, -x, lift * 0.85)
        return {key: tuple(v * effort for v in values) for key, values in pose.items()}


def prepare_demo(export, index):
    bunny = index == 1
    motions = export.settings.setdefault("motions", {})
    names = {"invite": "Wave", "look": "Nod", "tag": "Cheer", "brake": "Stretch"}

    def add(key, name, duration, times=(), **poses):
        names[key] = name
        tracks = {}
        for bone, values in poses.items():
            tracks[bone] = [
                [at, *v] if isinstance(v, tuple) else [at, v] for at, v in zip(times, values, strict=True)
            ]
        motions[name] = {"base": "Idle", "from": 0, "to": 0, "duration": duration, "bones": tracks}

    add("walk", "散步", 1.15)
    add("run", "追跑", 0.64)
    add(
        "track",
        "仰头目送",
        2.0,
        (0, 0.11, 0.24, 0.36, 0.5, 0.64, 0.76, 0.89, 1),
        gaze=(0, (0, -1, 5), (0, -2, 9), (0, -1, 11), (0, 9, 14), (0, -2, 11), (0, 0, 9), (0, 0, 4), 0),
        hips=(0, 0, (0, 1, -2), (0, 4, -4), (0, 1, -6), (0, 4, -4), (0, 2, -2), 0, 0),
        head=(0, -5, -12, -19, -3, -18, -14, -5, 0),
        body=(0, 0, -3, -6, 0, -6, -4, -2, 0),
        earL=(0, 0, -4, -9, -12, -8, -6, -3, 0),
        earR=(0, 0, 6, 10, 14, 11, 8, 3, 0),
        armL=(0, 0, -12, -21, -15, -21, -10, -6, 0),
        tail=(0, 2, 7, 14, 19, 14, 8, 5, 0),
    )
    add(
        "jump",
        "收腿腾跃",
        1.8,
        (0, 0.11, 0.18, 0.32, 0.48, 0.66, 0.78, 0.86, 1),
        hips=(0, (0, 0, -15), 0, (0, 0, 4), (0, 0, 5), 0, 0, (0, 0, -16), 0),
        head=(0, -7, -10, -17, -10, 3, 1, -9, 0),
        body=(0, 9, 6, 10, 13, 8, 0, 11, 0),
        gaze=(0, (0, -1, 3), (0, -3, 6), (0, -4, 5), (0, -3, 0), (0, -2, -4), 0, 0, 0),
        armL=(0, 32, -27, -84, -101, -69, -31, 11, 0),
        armR=(0, 13, 46, 77, 85, 69, 32, -11, 0),
        footL=(0, 0, 0, (-8, -7, 9), (-14, -15, 22), (-8, -10, 9), 0, 0, 0),
        footR=(0, 0, 0, (12, 11, 13), (28, 19, 23), (8, 11, 6), 0, 0, 0),
        tail=(0, 9, -1, -2, 6, 19, 16, 18, 0),
        earL=(0, 5, 0, -16, -14, -6, 9, 18 if bunny else 9, 0),
        earR=(0, -9, -14, -23, -16, -6, 11, 9, 0),
    )
    add(
        "slide",
        "反向滑铲",
        1.46,
        (0, 0.13, 0.25, 0.38, 0.55, 0.68, 0.82, 0.93, 1),
        hips=(
            0,
            (0, 2, -9),
            (0, -3, -11),
            (0, -4, -6),
            (0, -4, -6),
            (0, -2, -8),
            (0, 3, -12),
            (0, 1, -4),
            0,
        ),
        body=(0, 8, -14, -31, -32, -21, -3, 5, 0),
        head=(0, -2, (9, -4, -6), (12, -5, -10), (13, -6, -11), (7, -5, -9), -2, -5, 0),
        tail=(0, 6, 19, 27, 29, 22, 21, 9, 0),
        footL=(0, 0, (-14, -17, 6), (-29, -35, 3), (-27, -36, 3), (-20, -29, 3), (-7, -15, 7), 0, 0),
        footR=(0, 0, (-6, -11, 8), (3, -18, 1), (4, -19, 1), (4, -17, 1), (-7, -9, 9), 0, 0),
        armL=(0, -18, -32, -50, -56, -48, -25, -9, 0),
        armR=(0, 17, 50, 78, 79, 69, 39, 12, 0),
        earL=(0, 0, -6, -12, -12, -7, 5, 3, 0),
        earR=(0, -2, -8, -14, -18, -9, 1, 4, 0),
    )

    # The short-legged rigs reach out with the near paw. The ear tips
    # continue to move briefly after the change of gaze.
    def life(key, name, duration, head, body, paw, ear, tail, gaze, other=None):
        add(
            key,
            name,
            duration,
            (0, 0.14, 0.31, 0.46, 0.59, 0.71, 0.86, 1),
            head=head,
            body=body,
            armL=paw,
            earL=ear,
            earR=[-v * (0.84 if bunny else 0.63) for v in ear],
            tail=tail,
            armR=other or [round(-0.21 * v) for v in paw],
            gaze=[(0, 0, up) for up in gaze],
            ribbon=[-0.32 * v for v in body],
        )

    life(
        "offer",
        "摊掌递物",
        2.1,
        [0, 6, -4, -6, -7, -3, 3, 0],
        [0, -3, 7, 10, 12, 9, 3, 0],
        [0, 7, -52, -103, -104, -93, -38, 0],
        [0, 4, 9, -8, 6, 2, -4, 0],
        [0, 3, 9, 15, 14, 6, 1, 0],
        [0, -4, -3, -1, 0, 1, 0, 0],
    )
    life(
        "taste",
        "吃百奇",
        3.10,
        [0, 6, 13, 9, 14, 5, -5, 0],
        [0, 2, 5, 4, 7, 2, -3, 0],
        [0, -28, -130, -161, -165, -153, -49, 0],
        [0, -8, 9, 3, -12, 5, 1, 0],
        [0, 3, 10, 19, 5, 17, 6, 0],
        [0, -3, -6, -6, -4, -2, 3, 0],
        [0, 22, 123, 161, 160, 141, 33, 0],
    )
    life(
        "murmur",
        "凑近耳语",
        2.58,
        [0, 2, -3, 1, -5, 2, -4, 0],
        [0, 2, 10, 15, 12, 14, 10, 0],
        [0, -24, -83, -119, -112, -117, -85, 0],
        [0, -6, 15, -13, 3, -9, 2, 0],
        [0, 2, 7, 14, 11, 13, 4, 0],
        [0, 2, 1, 1, 0, 1, 0, 0],
    )
    life(
        "listen",
        "侧耳听",
        1.94,
        [0, -5, 5, 10, 6, 10, 6, 0],
        [0, -1, 2, 6, 5, 6, 4, 0],
        [0, -6, -9, -5, -8, -12, -7, 0],
        [0, 18, -22, -15, 8, -15, -8, 0],
        [0, 2, 5, 2, 7, 2, 4, 0],
        [0, 3, 2, 2, 2, 3, 1, 0],
    )
    life(
        "sky",
        "仰头寻光",
        3.27,
        [0, -4, -12, -19, -14, -19, -9, 0],
        [0, -1, -3, -4, -3, -5, -2, 0],
        [0, -3, -15, -29, -18, -22, -12, 0],
        [0, 9, 6, -12, 6, 1, 4, 0],
        [0, 2, 6, 13, 9, 15, 8, 0],
        [0, 5, 11, 13, 10, 12, 9, 0],
    )
    life(
        "yawn",
        "打个哈欠",
        2.84,
        [0, 9, 2, -14, -17, -8, 7, 0],
        [0, 5, 4, -3, -5, 1, 4, 0],
        [0, -15, -86, -149, -151, -138, -47, 0],
        [0, 13, -2, -19, -24, -21, 8, 0],
        [0, -3, 0, 2, 8, 4, -2, 0],
        [0, -4, -2, 3, 2, 0, -4, 0],
    )
    motions[names["taste"]]["prop"] = "chocolate_stick"
    life(
        "bite",
        "低头叼住百奇",
        6.85,
        [0, 5, 10, 6, -5, -3, 4, 0],
        [0, 4, 13, 12, 8, 6, 7, 0],
        [0, 1, 6, 9, 8, 6, 3, 0],
        [0, 8, 11, -18, -9, 6, -3, 0],
        [0, 4, 10, 15, 13, 8, 12, 0],
        [0, -5, -6, 4, 6, 4, -1, 0],
        [0, 1, -6, -9, -7, -5, -4, 0],
    )
    names["stretch"] = "Stretch"
    export.manifest["duet"] = {"role": "partner" if index else "instigator", "clips": names}
