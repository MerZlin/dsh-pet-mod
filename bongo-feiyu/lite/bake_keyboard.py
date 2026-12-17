"""Project Mver's 30 keys below the ayangweb bodice and bake their hand poses."""

import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
workspace = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(workspace / "build"))
import build_skin as art
import compact_deck as c
from shoulder import blend_shoulder

out = root / "lite/assets/img/keyboard"
src = root / "ayangweb/肥鱼 · 双手键盘"
c.apply_tuning(json.loads((workspace / "tuning.json").read_bytes()))
for folder in ("keyboard", "face", "lefthand", "righthand"):
    (out / folder).mkdir(exist_ok=True, parents=True)
for i in range(4):
    shutil.copyfile(out.parent / f"standard/face/{i}.png", out / f"face/{i}.png")

# Keep Mver's physical key order and split. The deck plane, letter positions,
# highlights and fingertip targets use the same perspective transform.
box, keys, left, right = art.build_mode2_keyboard_layout()
w, h = 412, 93
matrix = c.project([(466, 340), (101, 308), (134, 248), (506, 286)], w, h)
board = Image.new("RGBA", (w * c.S, h * c.S))
draw = ImageDraw.Draw(board)
c.rect(draw, (0, 0, w - 0.25, h - 0.25), 10, "#233667", c.INK, 2.5)
c.rect(draw, (1, 3, w - 1, h - 1), 8, "#d2e5ff", c.INK, 1.4)
for start in (8, 210):
    c.rect(draw, (start, 5, start + 194, h - 4), 5, "#91acdb")
targets = {}
for i, k in enumerate(keys):
    # Projection already rotates the board toward the player.
    k.half_turn(box)
    u, v, r, b = k.u0 - box[0], k.v0 - box[1], k.u1 - box[0], k.v1 - box[1]
    fill = {"navy": "#344880", "accent": c.BLUE, "normal": "#f9fcff"}[k.style]
    c.rect(draw, (u, v, r, b), 4, "#6c91ca", c.INK, 1.5)
    c.rect(draw, (u, v + 2, r, b), 4, fill, c.INK, 1.4)
    x, y = (u + r) / 2, (v + b) / 2
    font = ImageFont.truetype(
        c.FONT, c.S * (16 if len(k.label) == 1 else 12 if k.label == "Space" else 9)
    )
    draw.text(
        ((x + (6 if k.label == "Space" else 0)) * c.S, (y + 1) * c.S),
        k.label,
        fill=c.INK if k.style == "normal" else "white",
        anchor="mm",
        font=font,
    )
    if k.label == "Space":
        art.draw_mini_whale(draw, x - 18, y + 1, 0.6, (225, 250, 255, 255), 0)
    targets[k.vk] = c.point(matrix, x, y)
    light = Image.new("RGBA", (w * c.S, h * c.S))
    d = ImageDraw.Draw(light)
    c.rect(d, (u - 2, v - 2, r + 2, b + 2), 5, (30, 147, 246, 145))
    c.rect(d, (u, v, r, b), 4, (144, 240, 255, 234), "#25bafa", 2)
    c.warp(light, matrix).save(out / f"keyboard/{i}.png")


# Reuse the tuned five-corner desk with a single full-width board.
def background():
    deck, arrows = c.deck, c.arrows
    try:
        c.deck = lambda: (c.warp(board, matrix), {})
        c.arrows = lambda _: Image.new("RGBA", c.SIZE)
        return c.background("keyboard")[0]
    finally:
        c.deck, c.arrows = deck, arrows


bg = background()
ref = Image.open(src / "resources/background.png")
# Preserve the exact shipped character pixels above the control surface.
bg.paste(ref.crop((0, 0, 612, 236)), (0, 0))
bg.save(out / "bg.png")


# Keep the character and each desk on separate planes. The sleeve roots
# cross the moving shoulder, while wrists and individual switches remain fixed.
motion = out.parent / "motion"
motion.mkdir(exist_ok=True)
body = c.portrait()
yy, xx = np.indices((c.SIZE[1], c.SIZE[0]))
body.paste((0, 0, 0, 0), (0, 0, *c.SIZE), Image.fromarray(yy > 226 + 0.105 * xx))
body.save(motion / "body.png")
portrait = c.portrait
try:
    c.portrait = lambda: Image.new("RGBA", c.SIZE)
    c.background("standard")[0].save(motion / "standard.png")
    background().save(motion / "keyboard.png")
finally:
    c.portrait = portrait


SLEEVE = {
    "root": (0.0, 0.0),
    "root_half": 17.5,
    "cuff_half": 11.5,
    "bulge": 1.5,
    "bow_coeff": 0.16,
    "bow_min": 10.0,
    "bow_max": 18.0,
}


def sleeve_curve(root, wrist, bow_scale=1.0):
    """Cubic centreline from the coat root to the wrist, in side-local space."""
    base = np.asarray(root, float)
    p3 = np.asarray(wrist, float)
    direction = p3 - base
    direction /= max(float(np.linalg.norm(direction)), 1e-6)
    # Start 6 px inside the coat so the shoulder point is fully covered before
    # blend_shoulder fades the root; a flat end at the shoulder leaves a cut.
    p0 = base - direction * 6.0
    chord = p3 - p0
    length = max(float(np.linalg.norm(chord)), 1e-6)
    normal = np.array([chord[1], -chord[0]]) / length
    bow = float(
        np.clip(
            SLEEVE["bow_coeff"] * length, SLEEVE["bow_min"], SLEEVE["bow_max"]
        )
        * bow_scale
    )
    p1 = p0 + chord * 0.34 + normal * bow
    p2 = p0 + chord * 0.68 + normal * bow
    return p0, p1, p2, p3


def curve_at(curve, t):
    p0, p1, p2, p3 = curve
    z = 1.0 - t
    point = z**3 * p0 + 3 * t * z * z * p1 + 3 * t * t * z * p2 + t**3 * p3
    tangent = 3 * z * z * (p1 - p0) + 6 * t * z * (p2 - p1) + 3 * t * t * (p3 - p2)
    tangent /= max(float(np.linalg.norm(tangent)), 1e-6)
    normal = np.array([tangent[1], -tangent[0]])
    return point, tangent, normal


def sleeve_half_width(t):
    return (
        SLEEVE["cuff_half"]
        + (SLEEVE["root_half"] - SLEEVE["cuff_half"]) * (1.0 - t) ** 0.85
        + SLEEVE["bulge"] * math.sin(math.pi * t)
    )


def solve_pressed_wrist(target, size):
    """Find wrist and arm tangent so the palm centre lands on the key target."""
    start = np.array(SLEEVE["root"])
    goal = np.asarray(target, float)
    direction = goal - start
    direction /= max(float(np.linalg.norm(direction)), 1e-6)
    wrist = goal - direction * size * 24.0
    tangent = direction
    for _ in range(8):
        curve = sleeve_curve(start, wrist)
        _, tangent, _ = curve_at(curve, 1.0)
        wrist = goal - tangent * size * 24.0
    curve = sleeve_curve(start, wrist)
    _, tangent, _ = curve_at(curve, 1.0)
    return wrist, tangent, curve


def bake_arm(side, shoulder, *, up, target=None, wrist=None):
    """One sleeve, cuff and hand construction shared by raised and tap poses.

    Coordinates are solved in side-local space, then mirrored to the canvas.
    The sleeve ends under the opaque lace and cuff band so no seam is exposed.
    """
    sx, sy = shoulder
    scale = c.S
    size = c.HAND_SCALE

    if up:
        wrist_local = np.asarray(wrist, float)
        curve = sleeve_curve(SLEEVE["root"], wrist_local, bow_scale=0.0)
        _, tangent, _ = curve_at(curve, 1.0)
        # Raised hand maps local +y to (sin tilt, -cos tilt).
        tilt = math.atan2(tangent[0], -tangent[1])
        target_world = None
    else:
        target_local = np.asarray(
            ((target[0] - sx) * side, target[1] - sy), float
        )
        wrist_local, tangent, curve = solve_pressed_wrist(target_local, size)
        # Pressed hand maps local +y to (sin tilt, cos tilt).
        tilt = math.atan2(tangent[0], tangent[1])
        target_world = target

    wrist_world = (sx + side * float(wrist_local[0]), sy + float(wrist_local[1]))

    def local_to_canvas(points):
        pts = np.asarray(points, float)
        return np.column_stack(
            (scale * (sx + side * pts[:, 0]), scale * (sy + pts[:, 1]))
        )

    def world(points):
        return [tuple(p) for p in local_to_canvas(points)]

    # Sample the centreline to the wrist and a little past it. The 5 px
    # overlap stays inside the wider cuff frill drawn on top.
    _, end_tangent, _ = curve_at(curve, 1.0)
    end = wrist_local + end_tangent * 5.0
    end_curve = (curve[0], curve[1], curve[2], end)
    steps = np.linspace(0.0, 1.0, 48)
    outer, inner = [], []
    for t in steps:
        centre, _, normal = curve_at(end_curve, t)
        # Preserve the solved cuff width from the fixed endpoint onward.
        width = sleeve_half_width(min(t, 0.96))
        outer.append(centre + normal * width)
        inner.append(centre - normal * width)
    outline = outer + inner[::-1]

    canvas = Image.new("RGBA", (art.SW, art.SH))
    brush = ImageDraw.Draw(canvas)
    brush.polygon(world(outline), art.NAVY)

    # Soft shadow on the torso-facing side and highlight on the outer side.
    for start, stop, a, b, color in [
        (0.02, 0.94, -0.84, -0.30, art.NAVY_DARK),
        (0.08, 0.86, 0.76, 0.34, (61, 82, 149, 255)),
        (0.16, 0.76, 0.60, 0.43, (72, 96, 166, 255)),
    ]:
        span = np.linspace(start, stop, 30)
        low, high = [], []
        for t in span:
            taper = math.sin(math.pi * (t - start) / (stop - start)) ** 0.6
            middle = (a + b) * 0.5
            half = (b - a) * 0.5 * taper
            centre, _, normal = curve_at(end_curve, t)
            width = sleeve_half_width(min(t, 0.96))
            low.append(centre + normal * (width * (middle - half)))
            high.append(centre + normal * (width * (middle + half)))
        brush.polygon(world(low + high[::-1]), color)

    # Outline the real arm up to the cuff, not the hidden 5 px tuck.
    edge_steps = np.linspace(0.0, 1.0, 48)
    edge_ok = []
    for t in edge_steps:
        centre, _, normal = curve_at(curve, t)
        edge_ok.append(centre + normal * sleeve_half_width(t))
    edge_low = []
    for t in edge_steps[::-1]:
        centre, _, normal = curve_at(curve, t)
        edge_low.append(centre - normal * sleeve_half_width(t))
    brush.line(
        world(edge_ok + edge_low + [edge_ok[0]]),
        art.INK,
        round(1.7 * scale),
        joint="curve",
    )

    # Tuck the cut end behind the cuff by fading its last 2 px before the paw
    # is composited on top; the opaque frill and band cover the seam.
    sleeve = canvas.resize(c.SIZE, Image.Resampling.LANCZOS)
    sleeve = blend_shoulder(sleeve, shoulder, wrist_world)
    if up:
        hand = art.paw(
            side,
            True,
            sleeve=False,
            raised=(wrist_world[0], wrist_world[1], tilt),
        )
    else:
        hand = art.paw(
            side,
            False,
            sleeve=False,
            target=target_world,
            tilt_override=tilt,
        )
    sleeve.alpha_composite(hand)
    return sleeve


for side, who, group in [(1, "left", left), (-1, "right", right)]:
    directory = out / (who + "hand")
    shoulder = c.SHOULDERS[side]
    up = bake_arm(side, shoulder, up=True, wrist=(53, -48))
    up.save(directory / (who + "up.png"))
    strikes = []
    for reach in (40, 94, 145):
        x = 300 + side * reach
        target = (x, round(295 + (x - 300) * 0.1))
        strikes.append(
            (x, bake_arm(side, shoulder, up=False, target=target))
        )
    for index, key in enumerate(group):
        x, _ = targets[key.vk]
        _, arm = min(strikes, key=lambda item: abs(item[0] - x))
        arm.save(directory / f"{index}.png")
print("Baked two raised Q hands and six tap poses for 30 keys")
