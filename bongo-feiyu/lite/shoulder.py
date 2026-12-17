import math

import numpy as np
from PIL import Image


def blend_shoulder(arm, shoulder, target, *, feathered=False):
    # Work in sleeve coordinates. Retain the two outline edges away from
    # the shoulder; let the original coat highlight show through the cap.
    x, y = shoulder
    yy, xx = np.ogrid[: arm.height, : arm.width]
    dx, dy = np.subtract(target, shoulder)
    length = math.hypot(dx, dy)
    u = ((xx - x) * dx + (yy - y) * dy) / length
    v = np.abs((xx - x) * dy - (yy - y) * dx) / length

    def ease(t):
        t = np.clip(t, 0, 1)
        return t * t * (3 - 2 * t)

    ramp = ease((u + (16 if dy < 0 else 10) + 0.012 * v * v) / 28)
    weight = ease((34 - np.hypot(xx - x, yy - y)) / 12)
    pixels = np.array(arm)
    # Standard mode has pre-feathered arm contours; retain their coverage.
    if not feathered:
        pixels[:, :, 3] = np.rint(pixels[:, :, 3] * (1 - weight * (1 - ramp)))
    tint = (weight * (1 - ease((u + 4) / 30)) * 0.89)[:, :, None]
    pixels[:, :, :3] = np.rint(pixels[:, :, :3] * (1 - tint) + tint * [51, 68, 131])
    pixels[pixels[:, :, 3] == 0] = 0
    return Image.fromarray(pixels)
