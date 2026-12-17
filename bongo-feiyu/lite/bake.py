"""Bake Mver overlays from the artwork workspace; not needed to build releases."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
workspace = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(workspace / "build"))
import build_ayang as a
import build_skin as art
import compact_deck as c
from keyboard_arm import keyboard_arm
from shoulder import blend_shoulder

out = root / "lite/assets"
std = out / "img/standard"
kbd = out / "img/keyboard"
for folder in [
    std / "face",
    std / "keyboard",
    std / "hand",
    kbd / "lefthand",
    kbd / "righthand",
]:
    folder.mkdir(exist_ok=True, parents=True)
src = root / "ayangweb/肥鱼 · 键鼠"
c.apply_tuning(json.loads((workspace / "tuning.json").read_bytes()))
base, keys = c.background("standard")
assert (
    np.abs(
        np.array(base, int)
        - np.array(Image.open(src / "resources/background.png"), int)
    ).max()
    <= 2
)
shutil.copyfile(src / "resources/background.png", std / "mousebg.png")
cfg = json.loads((root / "skin/config_standard.json").read_bytes())
mapping = {
    "Escape": 27,
    "BackQuote": 192,
    "Backspace": 8,
    "Tab": 9,
    "Delete": 46,
    "CapsLock": 20,
    "Enter": 13,
    "ShiftLeft": 160,
    "ShiftRight": 161,
    "Slash": 191,
    "ControlLeft": 162,
    "MetaLeft": 91,
    "AltLeft": 164,
    "AltRight": 165,
    "ControlRight": 163,
    "Space": 32,
}
labels = [k for k in keys if k != "Fn"]
bindings = [[mapping[k] if k in mapping else ord(k[-1])] for k in labels]
assert len({k[0] for k in bindings}) == len(labels)
cfg["standard"].update(labels=labels, hand=bindings, keyboard=bindings)
for i, key in enumerate(labels):
    (x, y), corners = keys[key]
    light = Image.new("RGBA", (612 * c.S, 354 * c.S))
    d = ImageDraw.Draw(light)
    pts = art.poly_ss(corners)
    d.line(pts + [pts[0]], (30, 147, 246, 120), 6 * c.S, joint="curve")
    d.polygon(pts, (144, 240, 255, 234))
    d.line(pts + [pts[0]], "#25bafa", 2 * c.S, joint="curve")
    light.resize(c.SIZE, Image.Resampling.LANCZOS).save(std / f"keyboard/{i}.png")
    arm = keyboard_arm(1, c.SHOULDERS[1], (x, y), c.HAND_SCALE, True)
    blend_shoulder(arm, c.SHOULDERS[1], (x, y), feathered=True).save(
        std / f"hand/{i}.png"
    )

rig = a.Rig("standard", model_path=src / "feiyu.moc3")
atlas = Image.open(src / "feiyu.png")
sleeves = Image.new("RGBA", (112 * 13, 112 * 9))
offsets = []
for j in range(9):
    for i in range(13):
        pose = rig.pose(ParamMouseX=(i - 6) * 5, ParamMouseY=(j - 4) * 7.5)
        for name, tex, opacity, v, uv, tri in pose:
            if name == "mouse":
                offsets.append(
                    np.rint(v.mean(axis=0) - [193.5, 286]).astype(int).tolist()
                )
            if name == "righthand" or (
                i == 6
                and j == 4
                and name in ["rightgand", "mouse", "mouse_left", "mouse_right"]
            ):
                layer = Image.new("RGBA", c.SIZE)
                a.draw_mesh(atlas, layer, a.atlas_coords(uv), v, tri)
                if name == "righthand":
                    x, y, r, b = layer.getbbox()
                    assert x >= 148 and y >= 200 and r <= 260 and b <= 312
                    layer = blend_shoulder(
                        layer, c.MOUSE_SHOULDER, c.MOUSE_GRIP, feathered=True
                    )
                    sleeves.paste(layer.crop((148, 200, 260, 312)), (112 * i, 112 * j))
                else:
                    if name == "rightgand":
                        layer = blend_shoulder(
                            layer, c.SHOULDERS[1], c.REST[1], feathered=True
                        )
                    layer.save(
                        std / ("up.png" if name == "rightgand" else name + ".png")
                    )
sleeves.save(std / "sleeves.png")
a.sprite("mouse_side", {}).save(std / "mouse_side.png")
cfg["standard"]["mouse_offsets"] = offsets
for mode, file in [
    (1, "config_standard.json"),
    (2, "config_keyboard.json"),
    (1, "config.json"),
]:
    cfg["mode"] = mode
    (out / file).write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf8")
# Register the Mver expression overlays to the new chin and fringe.
for i in range(4):
    old = Image.open(root / f"skin/img/standard/face/{i}.png")
    sx, sy = 0.415 / c.HEAD_SCALE, 0.415 / c.HEAD_VSCALE
    old.transform(
        c.SIZE,
        Image.Transform.AFFINE,
        (sx, 0, 22 + 665 * 0.415 - 300 * sx, 0, sy, -31 + 535 * 0.415 - c.CHIN * sy),
        Image.Resampling.BICUBIC,
    ).save(std / f"face/{i}.png")

subprocess.run(
    [
        sys.executable,
        "-X",
        "utf8",
        Path(__file__).with_name("bake_keyboard.py"),
        workspace,
    ],
    check=True,
)

subprocess.run(
    [sys.executable, "-X", "utf8", Path(__file__).with_name("bake_faces.py")],
    check=True,
)
