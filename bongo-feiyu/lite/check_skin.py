"""Run against a freshly unpacked Mver Feiyu distribution."""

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
kbd = root / "img/keyboard"
ref = base / "ayangweb/肥鱼 · 双手键盘/resources"
bg = Image.open(kbd / "bg.png")
portrait = (200, 0, 450, 249)
assert bg.crop(portrait).tobytes() == Image.open(ref / "background.png").crop(portrait).tobytes(), "portrait and upper torso must match ayangweb"
for i in range(4):
    assert (kbd / f"face/{i}.png").read_bytes() == (std / f"face/{i}.png").read_bytes()
assert cfg["keyboard"] == json.loads((base / "skin/config_keyboard.json").read_bytes())["keyboard"]


def check_mitten(image, x, y):
    r, g, b, a = np.asarray(image, dtype=int).transpose(2, 0, 1)
    py, px = np.where((r > 230) & (g > 165) & (b < g - 8) & (b > 130) & (a > 185))
    assert len(px) > 80 and abs(px.mean() - x) < 6 and abs(py.mean() - y) < 6, (x, y, len(px))
    # Rotating or translating the entire sleeve preserves its opaque area.
    assert 1850 < (a > 220).sum() < 2350, (x, y, (a > 220).sum())
    assert ((r > 185) & (g > 142) & (b < 145) & (a > 180)).sum() > 7, (x, y, "gold trim")


idle = bg.copy()
for sign, side in [(1, "left"), (-1, "right")]:
    rest = Image.open(kbd / (side + "hand") / (side + "up.png"))
    check_mitten(rest, 300 + 115 * sign, 181)
    idle.alpha_composite(rest)
atlas = Image.open(std / "sleeves.png")
for i, (dx, dy) in enumerate(cfg["standard"]["mouse_offsets"]):
    x, y = i % 13 * 112, i // 13 * 112
    check_mitten(atlas.crop((x, y, x + 112, y + 112)), 48 + dx, 81 + dy)
for mode, group in [("standard", "hand"), ("keyboard", "lefthand"), ("keyboard", "righthand")]:
    directory = root / "img" / mode
    for i, combo in enumerate(cfg[mode][group]):
        idx = cfg[mode]["keyboard"].index(combo)
        l, t, r, b = Image.open(directory / f"keyboard/{idx}.png").getbbox()
        check_mitten(Image.open(directory / group / f"{i}.png"), (l + r) // 2, (t + b) // 2 - 4)
assert idle.crop((248, 202, 352, 248)).tobytes() == Image.open(ref / "background.png").crop((248, 202, 352, 248)).tobytes(), (
    "collar, bow and apron must remain visible"
)
print("Verified 52 standard poses, torso, 4 faces and both hands on 30 keycaps")
