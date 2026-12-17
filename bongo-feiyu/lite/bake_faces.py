"""Draw the small expression cels shared by both Feiyu modes."""

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

images = Path(__file__).resolve().parent / "assets/img"
out = images / "motion"
out.mkdir(exist_ok=True)
faces = [
    Image.open(images / f"standard/face/{i}.png").convert("RGBA") for i in range(4)
]
size = faces[0].size
y, x = np.indices(size[::-1])


def clipped(layer, mask):
    data = np.array(layer)
    data[:, :, 3] = np.rint(data[:, :, 3] * np.clip(mask, 0, 1))
    return Image.fromarray(data)


# Reuse the closed lashes without changing the resting mouth. For the
# intermediate pose, draw the upper lid over the open iris along a curved edge.
eyes = clipped(faces[3], (184 - y) / 3)
eyes.save(out / "blink2.png")
h = 4
lid = Image.new("RGBA", tuple(n * h for n in size))
d = ImageDraw.Draw(lid)
for cx, side in [(264, -1), (333, 1)]:

    def edge(u):
        return 160 + 3 * (u / 19) ** 2

    curve = [((cx + side * u) * h, edge(u) * h) for u in np.linspace(-17, 20, 60)]
    d.line(curve, fill="#241326", width=4 * h, joint="curve")
    d.polygon(
        [curve[-1], ((cx + side * 24) * h, 158 * h), ((cx + side * 13) * h, 160 * h)],
        fill="#361826",
    )
half = clipped(eyes, (162 + 3 * ((abs(x - 298.5) - 34.5) / 19) ** 2 - y) / 2)
half.alpha_composite(lid.resize(size, Image.Resampling.LANCZOS))
half.save(out / "blink1.png")


def sparkle(draw, cx, cy, r, color):
    points = []
    for i in range(8):
        angle = i * math.pi / 4
        radius = r * (0.32 if i % 2 else 1)
        points.append(
            (
                (cx + math.cos(angle) * radius) * h,
                (cy + 1.18 * math.sin(angle) * radius) * h,
            )
        )
    draw.polygon(points, color)


for i, face in enumerate(faces):
    for step in (1, 2, 3):
        cel = face.copy()
        overlay = Image.new("RGBA", lid.size)
        draw = ImageDraw.Draw(overlay)
        if i == 0:
            # Laugh: alternate open and closed mouth with a cheek glint.
            if step >= 2:
                cel = clipped(
                    face, (np.maximum(abs(x - 298) / 15, abs(y - 186) / 11) - 0.82) * 6
                )
            for cx in (249, 348):
                sparkle(draw, cx, 174 - step, 1.5 + step, "#fff9d5")
        elif i == 1:
            # Star pupils twinkle out of phase, leaving the iris outline intact.
            for cx, r in [(264, step + 2), (333, 6 - step)]:
                sparkle(draw, cx, 166, 2 * r, (255, 226, 120, 150))
                sparkle(draw, cx, 166, r + 1, "#fffef2")
                sparkle(draw, cx + 8, 158, step, "white")
        elif i == 2:
            # Flushed cheeks and a little stress mark just above the fringe.
            for cx in (255, 341):
                draw.ellipse(
                    ((cx - 11) * h, 170 * h, (cx + 11) * h, 178 * h),
                    (255, 105, 101, step * 16),
                )
            for a, b in [(0, 90), (90, 180), (180, 270), (270, 360)]:
                u = 226 + math.cos(math.radians(a + 45)) * 9
                v = 114 + math.sin(math.radians(a + 45)) * 9
                r = 3 + step
                box = ((u - r) * h, (v - r) * h, (u + r) * h, (v + r) * h)
                draw.arc(box, a + 180, b + 180, "#fff1ed", width=3 * h)
                draw.arc(box, a + 180, b + 180, "#e37977", width=2 * h)
        else:
            # A small, hand-drawn trail of drifting sleep marks.
            for j in range(step):
                cx = 423 + j * 12 + step * 2
                cy = 119 - 14 * j - step * 3
                r = 3 + j
                pts = [
                    ((cx + u * r) * h, (cy + v * r) * h)
                    for u, v in [(-1, -1), (1, -1), (-1, 1), (1, 1)]
                ]
                draw.line(pts, "#2a447b", width=4 * h, joint="curve")
                draw.line(pts, "#e3faff", width=2 * h, joint="curve")
        cel.alpha_composite(overlay.resize(size, Image.Resampling.LANCZOS))
        cel.save(out / f"face{i}-{step}.png")
