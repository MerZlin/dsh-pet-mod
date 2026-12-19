"""Run against a freshly unpacked Mver Feiyu distribution."""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from arm_rig import GROUPS, TILE_H, TILE_W, TILE_X, TILE_Y, resting, shoulder

def check_proportions():
    from math import dist
    from tailor import solution
    for side, palm, grip in [
        (-1,(193,281),True), (1,(366.5,278),False),
        (-1,(228,268),False), (1,(368,277),False),
    ]:
        shoulder, elbow, wrist, hand, _ = solution(side,palm,grip)
        upper, fore = dist(shoulder,elbow), dist(elbow,wrist)
        assert abs(upper / (upper + fore) - .4) < 1e-6, (palm,upper,fore)
        assert hand == palm and abs(dist(hand,wrist)-19)<1e-6


check_proportions()
root = Path(sys.argv[1])
base = Path(__file__).resolve().parents[1]
std = root / "img/standard"
cfg = json.loads((root / "config_standard.json").read_bytes())
reference = base / "ayangweb/肥鱼 · 键鼠/resources"
assert (std / "mousebg.png").read_bytes() == (reference / "background.png").read_bytes()
assert cfg["standard"]["keyboard"] == cfg["standard"]["hand"]
assert len(cfg["standard"]["hand"]) == 52
atlas = Image.open(std / "sleeves.png")
assert atlas.size == (13 * TILE_W, 9 * TILE_H)
kbd = root / "img/keyboard"
ref = base / "ayangweb/肥鱼 · 双手键盘/resources"
bg = Image.open(kbd / "bg.png")
portrait = (200, 0, 450, 249)
assert bg.crop(portrait).tobytes() == Image.open(ref / "background.png").crop(portrait).tobytes(), "portrait and upper torso must match ayangweb"
for i in range(4):
    assert (kbd / f"face/{i}.png").read_bytes() == (std / f"face/{i}.png").read_bytes()
assert cfg["keyboard"] == json.loads((base / "skin/config_keyboard.json").read_bytes())["keyboard"]


def check_arm(image, side, label, *, palm=None, key=None, origin=(0, 0)):
    bounds = image.getbbox()
    assert bounds, (label, "empty arm")
    image = image.crop(bounds)
    ox, oy = origin[0] + bounds[0], origin[1] + bounds[1]
    r, g, b, a = np.asarray(image, dtype=np.int16).transpose(2, 0, 1)
    skin = (r > 226) & (r > g + 4) & (g > b + 3) & (b > 142) & (a > 205)
    py, px = np.where(skin)
    assert len(px) > 100, (label, "missing fingers", len(px))
    assert ((r > 180) & (g > 132) & (b < 142) & (a > 180)).sum() > 7, (label, "gold trim")

    # Ignore translucent contact shadows and resampling fringes as connections.
    ax, ay = shoulder(side)
    # Shoulder sits behind the hair tips and apron. Require visible fabric
    # immediately beside the shoulder, connected all the way to the palm.
    sy,sx=np.where(a>=180)
    dist=(sx+ox-ax)**2+(sy+oy-ay)**2
    assert dist.min() <= 8**2 and (dist<=16**2).sum()>85, (label, "shoulder gap")
    k=int(dist.argmin())
    seed = int(sx[k]),int(sy[k])
    mask = image.getchannel("A").point(lambda alpha: int(alpha >= 180))
    assert 0 <= seed[0] < mask.width and 0 <= seed[1] < mask.height, (label, "missing shoulder")
    assert mask.getpixel(seed), (label, "empty shoulder")
    ImageDraw.floodfill(mask, seed, 2)
    assert np.all(np.asarray(mask)[skin] == 2), (label, "detached fingers")

    x, y = px + ox + 0.5, py + oy + 0.5
    if palm is not None:
        error = np.hypot(x.mean() - palm[0], y.mean() - palm[1])
        assert error < 9, (label, "palm drift", error)
    if key is not None:
        # Measure the actual key highlight, independently of the pose solver.
        l, t, right, bottom = key.getbbox()
        near = (x - (l + right) / 2) ** 2 + (y - (t + bottom) / 2) ** 2 < 4 ** 2
        lit = np.asarray(key.getchannel("A"))[py + oy, px + ox] > 100
        tx,ty=(l+right)/2-ax,(t+bottom)/2-ay
        radius=np.hypot(tx,ty)
        along=((x-ax)*tx+(y-ay)*ty)/radius
        across=((x-ax)*ty-(y-ay)*tx)/radius
        assert along.max()<124 and abs(across.mean())<11,(label, "arm proportion or direction")
        if radius <= 105:
            assert (near & lit).sum() >= 8, (label, "fingertip misses reachable key")
        else:
            assert ((along>97)&(abs(across)<6)).sum()>=10,(label,"short tap misses direction")


idle = bg.copy()
for i, (dx, dy) in enumerate(cfg["standard"]["mouse_offsets"]):
    x, y = i % 13 * TILE_W, i // 13 * TILE_H
    tile = atlas.crop((x, y, x + TILE_W, y + TILE_H))
    check_arm(tile, -1, f"mouse/{i}", palm=(196 + dx, 281 + dy), origin=(TILE_X, TILE_Y))
for mode, group, side in GROUPS:
    directory = root / "img" / mode
    rest_path = "up.png" if mode == "standard" else f"{group}/{group[:-4]}up.png"
    with Image.open(directory / rest_path) as rest:
        check_arm(rest, side, rest_path, palm=resting(mode, side))
        if mode == "keyboard":
            idle.alpha_composite(rest)
    for i, combo in enumerate(cfg[mode][group]):
        idx = cfg[mode]["keyboard"].index(combo)
        with Image.open(directory / f"keyboard/{idx}.png") as key, Image.open(directory / group / f"{i}.png") as arm:
            check_arm(arm, side, f"{mode}/{group}/{i}", key=key)
            if combo in ([46],[8],[13]):
                r,g,b,a=np.asarray(arm,dtype=np.int16).transpose(2,0,1)
                finger=(r>226)&(r>g+4)&(g>b+3)&(b>142)&(a>205)
                lit=np.asarray(key.getchannel("A"))>128
                assert (finger & lit).sum()>=30, (mode,combo,"wide key contact")
bow = (267, 202, 333, 248)
assert idle.crop(bow).tobytes() == Image.open(ref / "background.png").crop(bow).tobytes(), (
    "resting sleeves must leave the bow visible"
)
# The original unlayered backgrounds are retained only for legacy tools.
body = np.asarray(Image.open(root / "img/motion/body.png"))
assert not np.all(body[210:240, 204:240] == [51, 68, 131, 255], axis=-1).any()
offsets = cfg["standard"]["mouse_offsets"]
assert len(set(map(tuple, offsets))) == 117
for filename in ("config_keyboard.json", "config.json"):
    assert json.loads((root / filename).read_bytes())["standard"]["mouse_offsets"] == offsets
preview = root / "preview/standalone_preview.html"
if preview.exists():
    encoded = preview.read_text(encoding="utf8").split("const {config,sprites}=", 1)[1].split(";\n", 1)[0]
    data = json.loads(encoded)
    sprites = data["sprites"]
    from arm_rig import goals
    assert data["config"]["armTargets"] == json.loads(json.dumps(goals(cfg)))
    from wardrobe import OUTFITS, THEMES
    for name in OUTFITS:
        look = "" if name=="feiyu" else name+"/"
        assert look + "motion/body" in sprites
        assert look+"rig/upper" not in sprites and look+"rig/fore" not in sprites, (name,"each sleeve needs a single outline")
        for part in ("cover","wrist"):
            assert f"{look}rig/{part}" in sprites
    # Side locks and the lace at the top of the hat outfit must sit over the upper arm.
    from check_portraits import decode
    top = decode(sprites, "feiyu_hat/rig/cover")
    for x, y in [(234,248), (364,248), (259,236), (340,236)]:
        assert top.getpixel((x,y))[3] > 220, ("missing foreground", x,y)
    from tailor import cloth, palettes
    assert data["config"]["palettes"] == palettes()
    assert data["config"]["cloth"]==cloth()
    for part in ("finger_left","finger_right","finger_side","shadow","bounce","cover"):
        assert f"rig/{part}" in sprites
    for part in ["touch1","touch2"]+[f"grip{i}" for i in range(8)]:
        assert f"rig/{part}" in sprites
    for name in THEMES:
        theme = "" if name=="feiyu" else name+"/"
        for button in ("mouse","mouse_left","mouse_right","mouse_side"):
            assert f"{theme}rig/{button}" in sprites
    from check_portraits import verify
    verify(sprites)
    print("Verified 9 outfits, 6 peripherals and",len(sprites),"preview layers")
print("Verified 117 grips, 3 idle hands and 82 tap directions, including reachable key contacts")
