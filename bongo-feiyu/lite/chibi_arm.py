"""Rounded Mver two-hand sprites, drawn in the existing shoulder and key coordinates."""

import math

import build_skin as art
import keyboard_arm as sleeve
import numpy as np
from PIL import Image, ImageDraw


def chibi_arm(side, shoulder, target, pressed):
    origin = np.array(shoulder, float)
    mirror = np.array([side, 1])
    hand = (target - origin) * mirror
    distance = np.linalg.norm(hand - [0, -3])
    # Soften the bend on the nearest row. Keep the 36 px shoulder and 24 px cuff.
    bend = min(
        distance * 0.20,
        np.clip(sleeve.BOW_COEFF * distance, sleeve.BOW_MIN, sleeve.BOW_MAX),
    )
    depth = 13 if pressed else 14
    _, tangent, curve = sleeve.solve_wrist(hand, depth / 24, bend)
    angle = np.clip(math.atan2(*tangent), -1.27, 1.22)
    down = np.array([math.sin(angle), math.cos(angle)])
    across = np.array([down[1], -down[0]])
    wrist = hand - down * depth
    s = art.SS
    canvas = Image.new("RGBA", (art.SW, art.SH))
    d = ImageDraw.Draw(canvas)

    def world(points):
        return art.poly_ss(origin + np.array(points) * mirror)

    def edge(ts, factor):
        out = []
        for t in ts:
            p, _, n = sleeve.at(curve, t)
            radius = sleeve.half_width(t) + 0.7 * math.sin(math.pi * t)
            out.append(p + n * radius * factor(t))
        return out

    ts = np.linspace(0, 1, 44)
    line = world(edge(ts, lambda t: 1) + edge(ts[::-1], lambda t: -1))
    d.polygon(line, art.NAVY)
    d.line(line + [line[0]], art.INK, round(1.7 * s), joint="curve")
    for mid, width, color in [
        (-0.62, 0.27, art.NAVY_DARK),
        (0.53, 0.28, (57, 77, 145, 255)),
        (0.56, 0.12, (74, 98, 167, 255)),
    ]:

        def extent(t, width=width):
            return width * math.sin(math.pi * t) ** 0.65

        d.polygon(
            world(
                edge(ts, lambda t, mid=mid: mid + extent(t))
                + edge(ts[::-1], lambda t, mid=mid: mid - extent(t))
            ),
            color,
        )
    # Feather the seam into the puff sleeves, never into the palm.
    layer = canvas.resize((art.W, art.H), Image.Resampling.LANCZOS)
    rgba = np.array(layer)
    _, start, _ = sleeve.at(curve, 0)
    y, x = np.ogrid[: art.H, : art.W]
    along = (x - shoulder[0]) * side * start[0] + (y - shoulder[1] + 3) * start[1]
    blend = sleeve.smoothstep(along / sleeve.ROOT_BLEND)
    rgba[:, :, 3] = np.rint(rgba[:, :, 3] * blend)
    coat = np.array([51, 68, 131])
    mix = sleeve.smoothstep(along / 22)[:, :, None]
    rgba[:, :, :3] = np.rint(coat + (rgba[:, :, :3] - coat) * mix)
    layer = Image.fromarray(rgba)
    canvas = Image.new("RGBA", canvas.size)
    d = ImageDraw.Draw(canvas)

    def path(start, *segments, fill=None, stroke=art.INK, width=1.3):
        points = [np.array(start)]
        for segment in segments:
            if len(segment) == 2:
                points.append(np.array(segment))
                continue
            a = points[-1]
            b, c, e = np.array(segment).reshape(3, 2)
            for t in np.linspace(0, 1, 17)[1:]:
                z = 1 - t
                points.append(
                    z**3 * a + 3 * z * z * t * b + 3 * z * t * t * c + t**3 * e
                )
        pts = world([wrist + across * u + down * v for u, v in points])
        if fill:
            d.polygon(pts, fill)
            pts.append(pts[0])
        if stroke:
            d.line(pts, stroke, round(width * s), joint="curve")

    if pressed:
        x, y = target
        d.ellipse(
            ((x - 14) * s, (y - 3) * s, (x + 14) * s, (y + 6) * s),
            fill=(22, 47, 102, 64),
        )
    # One unbroken mitten arc. Compress only the underside during key contact.
    tip = 20 if pressed else 22
    path(
        (-9, 0),
        (-18, 3, -17, 14, -11, 12),
        (-10, tip + 3, 9, tip + 3, 11.5, 12),
        (13, 6, 10, 2, 8, 0),
        fill=art.SKIN,
    )
    path(
        (-11, 11),
        (-8, tip - 2, 6, tip + 1, 11, 11),
        (8, tip + 2, -9, tip + 1, -11, 11),
        fill=(255, 211, 189),
        stroke=None,
    )
    path((-11, 11.5), (-10, 11, -9.6, 10, -9.5, 9), stroke=(202, 122, 108), width=0.9)
    path(
        (5, tip - 3),
        (6, tip - 3, 7.5, tip - 5, 7.5, tip - 6),
        stroke=(255, 255, 246),
        width=1.7,
    )
    # Soft five-lobed frill and the original navy/gold wrist band.
    path(
        (-13, -3),
        (-17, 3, -13, 6, -9, 4),
        (-8, 7, -5, 7, -3, 5),
        (-2, 8, 2, 8, 3, 5),
        (5, 7, 8, 7, 9, 4),
        (13, 6, 17, 3, 13, -3),
        fill=(249, 251, 255),
        width=1.05,
    )
    for i in (-10, -5, 0, 5, 10):
        path(
            (i - 1, 0),
            (i - 2, 2, i + 1, 4 - abs(i) * 0.14, i + 1, 0),
            fill=(196, 214, 245),
            stroke=None,
        )
    path(
        (-13, -7),
        (-8, -10, 8, -10, 13, -7),
        (13, -1),
        (7, 3, -7, 3, -13, -1),
        fill=art.NAVY,
    )
    path((-12, -5), (-6, -7, 6, -7, 12, -5), stroke=art.GOLD, width=1)
    path((-2, -3), (0, -5), (2, -3), (0, -1), fill=art.GOLD, stroke=None)
    if pressed:
        for start, end in [((14, 10), (18, 8)), ((14, 14), (18, 15))]:
            path(start, end, stroke=(255, 255, 255), width=2.5)
            path(start, end, stroke=(68, 163, 238), width=1.25)
    layer.alpha_composite(canvas.resize(layer.size, Image.Resampling.LANCZOS))
    return layer
