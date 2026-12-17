"""Run against a freshly unpacked Mver Feiyu distribution."""

import itertools
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(sys.argv[1])
base = Path(__file__).resolve().parents[1]
std = root / "img/standard"
cfg = json.loads((root / "config_standard.json").read_bytes())
reference = base / "ayangweb/肥鱼 · 键鼠/resources"
assert (std / "mousebg.png").read_bytes() == (reference / "background.png").read_bytes()
assert cfg["standard"]["keyboard"] == cfg["standard"]["hand"]
assert len(cfg["standard"]["hand"]) == 52
assert Image.open(std / "sleeves.png").size == (13 * 112, 9 * 112)
for i, name in enumerate(cfg["standard"]["labels"]):
    arm = Image.open(std / f"hand/{i}.png")
    light = Image.open(std / f"keyboard/{i}.png")
    actual = Image.alpha_composite(light, arm)
    # Only the shoulder shading can differ from the tuned key pose.
    ref_pose = Image.open(reference / f"left-keys/{name}.png")
    expected = np.asarray(ref_pose)
    yy, xx = np.ogrid[:354, :612]
    outside = (xx - 372) ** 2 + (yy - 222) ** 2 >= 34**2
    assert np.array_equal(np.asarray(actual)[outside], expected[outside]), name
    assert actual.getchannel("A").tobytes() == ref_pose.getchannel("A").tobytes(), name
kbd = root / "img/keyboard"
ref = base / "ayangweb/肥鱼 · 双手键盘/resources"
bg = Image.open(kbd / "bg.png")
portrait = (200, 0, 450, 249)
assert (
    bg.crop(portrait).tobytes()
    == Image.open(ref / "background.png").crop(portrait).tobytes()
), "portrait and upper torso must match ayangweb"
for i in range(4):
    assert (kbd / f"face/{i}.png").read_bytes() == (std / f"face/{i}.png").read_bytes()
assert (
    cfg["keyboard"]
    == json.loads((base / "skin/config_keyboard.json").read_bytes())["keyboard"]
)


def palm_center(image):
    # A single full palm, with the peach shadow included and gold trim excluded.
    r, g, b, a = np.asarray(image, dtype=int).transpose(2, 0, 1)
    y, x = np.where(
        (r >= 231) & (r > g + 10) & (g >= 172) & (b < g - 7) & (b > 130) & (a > 175)
    )
    assert len(x) > 160, image.filename
    return np.mean(x), np.mean(y)


idle = bg.copy()
for side in ["left", "right"]:
    folder = kbd / (side + "hand")
    rest = Image.open(folder / (side + "up.png"))
    up_x, up_y = palm_center(rest)
    # Follow the sleeve itself, so a horizontal arm with an upturned hand
    # cannot pass just because its fingertips are high.
    sign = 1 if side == "left" else -1
    shoulder_x = 300 + sign * 72
    rise = 222 - up_y
    reach = sign * (up_x - shoulder_x)
    assert reach > 50 and 0.72 < rise / reach < 1.35, (side, reach, rise)
    alpha = np.array(rest.getchannel("A"))
    seam = []
    for dx in (6, 20, 34):
        ys = np.flatnonzero(alpha[:, shoulder_x + sign * dx] > 128)
        assert len(ys) > 18, (side, "missing sleeve", dx)
        seam.append(ys.mean())
    assert all(a - b > 6 for a, b in itertools.pairwise(seam)), (side, seam)
    for t in np.linspace(0, 1, 50):
        assert (
            alpha[round(222 - t * rise), round(shoulder_x + sign * t * reach)] > 128
        ), (side, t)
    assert 100 < alpha[222, 300 + sign * 72] < 205
    idle.alpha_composite(rest)
    strikes = set()
    for i, combo in enumerate(cfg["keyboard"][side + "hand"]):
        idx = cfg["keyboard"]["keyboard"].index(combo)
        glow = Image.open(kbd / f"keyboard/{idx}.png").getchannel("A")
        arm = Image.open(folder / f"{i}.png")
        assert 45 < arm.getpixel((300 + sign * 72, 222))[3] < 145
        px, py = palm_center(arm)
        strikes.add((px, py))
        x, y, r, b = glow.getbbox()
        assert (x + r > 600) == (px > 300) == (up_x > 300) == (side == "left"), (
            side,
            combo,
        )
        assert (
            py - up_y >= 85
            and abs(px - (x + r) / 2) < 55
            and abs(py - (y + b) / 2) < 30
        ), (combo, px, py)
    assert len(strikes) == 3, (side, strikes)
def arm_join(image, shoulder):
    px, py = palm_center(image)
    alpha = np.asarray(image.getchannel("A"))
    dx, dy = px - shoulder[0], py - shoulder[1]
    length = (dx * dx + dy * dy) ** 0.5
    ux, uy = dx / length, dy / length
    along = []
    for t in np.linspace(0.02, 0.98, 80):
        x = round(shoulder[0] + (px - shoulder[0]) * t)
        y = round(shoulder[1] + (py - shoulder[1]) * t)
        along.append(int(alpha[y, x]))
    # Width across the sleeve 24 px behind the palm stays close to the cuff.
    cx, cy = px - ux * 24, py - uy * 24
    count = 0
    for s in np.linspace(-25, 25, 201):
        x = round(cx - uy * s)
        y = round(cy + ux * s)
        if 0 <= x < 612 and 0 <= y < 354 and alpha[y, x] > 128:
            count += 1
    return min(along), count * 0.25


for side, who in [("left", "lefthand"), ("right", "righthand")]:
    sign = 1 if side == "left" else -1
    shoulder = (300 + sign * 72, 222)
    folder = kbd / who
    names = ["leftup" if side == "left" else "rightup"] + [str(i) for i in range(15)]
    metrics = [arm_join(Image.open(folder / f"{name}.png"), shoulder) for name in names]
    assert min(m[0] for m in metrics) > 60, (side, "wrist seam gap", metrics)
    widths = [m[1] for m in metrics]
    assert max(widths) - min(widths) <= 12, (side, "cuff width jump", widths)
assert (
    idle.crop((248, 202, 352, 248)).tobytes()
    == Image.open(ref / "background.png").crop((248, 202, 352, 248)).tobytes()
), "collar, bow and apron must remain visible"
print("Verified 52 standard poses, torso, 4 faces and both hands on 30 keycaps")
