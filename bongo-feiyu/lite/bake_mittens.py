"""Bake a single rigid bell sleeve, rotated and translated to each key or mouse pose."""

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent / "assets"
S = 5
INK = "#1b2446"


def mitten(shoulder, palm, *, tapping=False):
    x, y = palm
    angle = math.atan2(x - shoulder[0], y - shoulder[1])
    u, v = math.sin(angle), math.cos(angle)
    canvas = Image.new("RGBA", (160 * S, 160 * S))
    pen = ImageDraw.Draw(canvas)

    def point(a, b):
        return round((80 + a * v + b * u) * S), round((80 - a * u + b * v) * S)

    def path(color, start, *segments, edge=INK, width=1.7):
        pts = [point(*start)]
        for segment in segments:
            if len(segment) == 2:
                pts.append(point(*segment))
                continue
            a = np.array(pts[-1])
            b, c, d = [np.array(point(*segment[i : i + 2])) for i in (0, 2, 4)]
            for t in np.linspace(0, 1, 16)[1:]:
                z = 1 - t
                pts.append(tuple(np.rint(z**3 * a + 3 * z * z * t * b + 3 * z * t * t * c + t**3 * d).astype(int)))
        if color:
            pen.polygon(pts, color)
            pts.append(pts[0])
        if edge:
            pen.line(pts, edge, round(width * S), joint="curve")

    # Tapered strokes trace the reach to distant keys.
    if tapping:
        for a, b in [(-13, -77), (2, -73), (12, -69)]:
            path((93, 143, 219, 205), (a, b), (a + 3, -44), (a - 3, -44), edge=None)
        for sign in (-1, 1):
            path(None, (sign * 19, -3), (sign * 23, -6), edge="#74cfff", width=2.3)
            path(None, (sign * 18, 2), (sign * 21, 3), edge="#c0f5ff", width=2.1)
    path("#ffddc9", (-14, -8), (-17, 12, 16, 13, 14, -8))
    path("#f4bda8", (-13, -5), (-10, 2, 9, 2, 13, -5), edge=None)
    path("#23305c", (-17, -9), (-20, -28, -19, -51, -11, -56), (-6, -61, 8, -61, 14, -54), (19, -49, 21, -23, 17, -9), (9, -6, -9, -6, -17, -9))
    path("#2f4079", (-15, -13), (-17, -32, -15, -55, -7, -56), (4, -58, 7, -38, 6, -13), edge=None)
    path("#435996", (-14, -20), (-16, -35, -13, -48, -10, -48), (-7, -47, -10, -31, -14, -20), edge=None)
    path("#1a2348", (6, -12), (8, -28, 7, -43, 4, -53), (14, -51, 18, -32, 16, -12), edge=None)
    path(
        "#fffaff",
        (-17, -10),
        (-18, -5, -15, -2, -11, -3),
        (-10, 0, -6, 1, -4, -2),
        (-2, 2, 2, 2, 4, -2),
        (6, 1, 10, 0, 11, -3),
        (15, -2, 18, -5, 17, -10),
        edge=INK,
        width=1.15,
    )
    path("#d4dcf4", (-16, -9), (-7, -4, 8, -4, 16, -9), edge=None)
    path("#182142", (-18, -15), (-7, -12, 8, -12, 18, -15), (17, -9), (7, -6, -7, -6, -17, -9), width=1.1)
    path(None, (-17, -13), (-6, -10, 7, -10, 17, -13), edge="#fbd26c", width=1.25)
    path("#ffdf7f", (-1.5, -10), (0, -12), (1.5, -10), (0, -8), edge=None)
    out = Image.new("RGBA", (612, 354))
    out.alpha_composite(canvas.resize((160, 160), Image.Resampling.LANCZOS), (x - 80, y - 80))
    return out


def bake():
    config = json.loads((ROOT / "config_standard.json").read_bytes())
    std = ROOT / "img/standard"
    mitten((372, 222), (354, 277)).save(std / "up.png")
    atlas = Image.new("RGBA", (13 * 112, 9 * 112))
    for i, (dx, dy) in enumerate(config["standard"]["mouse_offsets"]):
        frame = mitten((228, 222), (196 + dx, 281 + dy))
        atlas.paste(frame.crop((148, 200, 260, 312)), (112 * (i % 13), 112 * (i // 13)))
    atlas.save(std / "sleeves.png")
    for mode, group, sign in [("standard", "hand", 1), ("keyboard", "lefthand", 1), ("keyboard", "righthand", -1)]:
        directory = ROOT / "img" / mode
        shoulder = (300 + 72 * sign, 222)
        if mode == "keyboard":
            mitten(shoulder, (300 + sign * 115, 181)).save(directory / group / (group[:-4] + "up.png"))
        for i, combo in enumerate(config[mode][group]):
            idx = config[mode]["keyboard"].index(combo)
            l, t, r, b = Image.open(directory / f"keyboard/{idx}.png").getbbox()
            target = ((l + r) // 2, (t + b) // 2 - 4)
            mitten(shoulder, target, tapping=True).save(directory / group / f"{i}.png")


if __name__ == "__main__":
    bake()
