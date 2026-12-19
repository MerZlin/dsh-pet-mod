"""Build standalone and PetCore packages with a read-only Win32 sprite resource."""

import base64
import hashlib
import io
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from tailor import cloth, native_art, palettes
from arm_rig import bake, cpp_targets
from wardrobe import MOUSE, wardrobe
from check_portraits import verify
from portrait_cels import DESK_Y, SIZE, enlarge_maid
from wardrobe_preview import sheets

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
from build_mod import DIST, EXE, MOD, launcher, text, write_package

work = root / ".cache/lite"
work.mkdir(parents=True, exist_ok=True)
DIST.mkdir(exist_ok=True)
src = root / ".cache/upstream/BongoCatMver"
rev = "4da0b9468ad3b6ffaa096eba3f080501d6ab0b5c"
for name, digest in [
    (
        "include/json/json.h",
        "b2db7026af3e905f660996d4a38bdf52931f8bcec4b109567b6fd8c9fabb8774",
    ),
    (
        "src/jsoncpp.cpp",
        "90e6567a134836d764e42cb7e623c38e598a115f411534d321c99784d7e128f0",
    ),
]:
    f = src / name
    if not f.exists():
        from urllib.request import urlopen

        f.parent.mkdir(exist_ok=True, parents=True)
        data = urlopen(
            f"https://raw.githubusercontent.com/MMmmmoko/Bongo-Cat-Mver/{rev}/BongoCatMver/{name}",
            timeout=30,
        ).read()
    else:
        data = f.read_bytes()
    normalized = data.replace(b"\r\n", b"\n")
    if hashlib.sha256(normalized).hexdigest() != digest:
        raise ValueError((name, hashlib.sha256(normalized).hexdigest()))
    if not f.exists():
        f.write_bytes(normalized)
    target = work / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(normalized)

skin = root / "lite/assets"
targets = bake()
(work / "include/tailoring.inc").write_text(native_art(),encoding="ascii")
(work / "include/arm_targets.inc").write_text(cpp_targets(targets), encoding="ascii")
images = {f.relative_to(skin).as_posix(): f for f in skin.rglob("*.png")}
images["img/keyboard/cat.png"] = root / "skin/img/keyboard/cat.png"
subprocess.run(
    [sys.executable, "-X", "utf8", root / "lite/check_skin.py", skin], check=True
)
# Prefix every cropped premultiplied BGRA resource with screen coordinates.
resources = []
sprite_ids = {}
ids = []
preview = {}


def frame(name, image, x=0, y=0):
    # Desk input coordinates remain in the original 612 x 354 design space.
    if name.endswith(("motion/keyboard", "motion/standard")) or "/keyboard/keyboard/" in "/" + name or "/standard/keyboard/" in "/" + name:
        y += DESK_Y
    left, top, right, bottom = image.getbbox()
    sprite = image.crop((left, top, right, bottom))
    if name in preview:
        raise ValueError("duplicate sprite " + name)
    buf = io.BytesIO()
    sprite.save(buf, format="PNG")
    preview[name] = [
        left + x,
        top + y,
        base64.b64encode(buf.getvalue()).decode("ascii"),
    ]
    pixels = np.array(sprite, dtype=np.uint16)
    pixels[:, :, :3] = (pixels[:, :, :3] * pixels[:, :, 3:] + 127) // 255
    data = pixels[:, :, [2, 1, 0, 3]].astype("uint8").tobytes()
    # Deduplicate identical pixels without merging any input bindings.
    block = struct.pack("<4i", left + x, top + y, right - left, bottom - top) + data
    digest = hashlib.sha256(block).digest()
    if digest not in sprite_ids:
        file = f"sprite{len(resources)}.bin"
        (work / file).write_bytes(block)
        sprite_ids[digest] = len(resources) + 100
        resources.append(f'{sprite_ids[digest]} RCDATA "{file}"')
    ids.append(f'{{"{name}",{sprite_ids[digest]}}},')


for path, f in sorted(images.items()):
    image = Image.open(f).convert("RGBA")
    if path in ("img/standard/mousebg.png", "img/keyboard/bg.png"):
        continue  # The native renderer uses separate body and desk layers.
    if path in {f"img/standard/{key}.png" for key in MOUSE}:
        continue
    if path in ("img/standard/sleeves.png", "img/standard/up.png"):
        continue
    if path.startswith(("img/standard/hand/", "img/keyboard/lefthand/", "img/keyboard/righthand/")):
        continue
    if not path.endswith("/cat.png"):
        if image.size != (612, 354):
            raise ValueError(path)
        if path.startswith(("img/motion/body", "img/motion/face", "img/motion/blink")) or "/face/" in path:
            image = enlarge_maid(image)
        frame(path[4:-4], image)
preset = json.loads((skin / "config_standard.json").read_bytes())
for name, sprite, origin in wardrobe(preset):
    frame(name, sprite, *origin)
verify(preview)
icon = Image.open(images["img/standard/mousebg.png"]).crop((174, 0, 426, 252))
icon.save(work / "fish.ico")
(work / "art.rc").write_text('1 ICON "fish.ico"\n' + "\n".join(resources) + "\n")


def run(*args):
    subprocess.run(args, cwd=work, check=True)


(work / "include/sprites.inc").write_text("\n".join(ids))
run("windres", "art.rc", "-o", "art.o")
flags = ["g++", "-O2", "-std=c++17", "-Iinclude"]
if (
    not (work / "json.o").exists()
    or (work / "json.o").stat().st_mtime < (root / "lite/build.py").stat().st_mtime
):
    run(*flags, "-c", "src/jsoncpp.cpp", "-o", "json.o")
run(
    *flags,
    "-Wall",
    "-Wextra",
    "-Werror",
    "-static",
    "-s",
    "-municode",
    "-mwindows",
    root / "lite/feiyu.cpp",
    "json.o",
    "art.o",
    "-lgdi32",
    "-lshell32",
    "-lcomctl32",
    "-ladvapi32",
    "-Wl,--no-insert-timestamp",
    "-o",
    EXE,
)

run(
    *flags,
    "-Wall",
    "-Wextra",
    "-Werror",
    "-static",
    "-s",
    "-DUNICODE",
    root / "lite/test.cpp",
    "json.o",
    "art.o",
    "-lgdi32",
    "-lshell32",
    "-lcomctl32",
    "-ladvapi32",
    "-lpsapi",
    "-o",
    "test.exe",
)
for name in ("config_keyboard.json", "config_standard.json"):
    shutil.copyfile(skin / name, work / name)
run(work / "test.exe", *sys.argv[1:])
# Produce the comparison sheet directly from the tested native compositor.
pixels = np.fromfile(work / "samples.bgra", dtype=np.uint8).reshape(4, SIZE[1], SIZE[0], 4)
sheet = Image.new("RGB", (1224, 2 * SIZE[1]))
for i, p in enumerate(pixels):
    rgb = (
        p[:, :, [2, 1, 0]].astype(np.uint16)
        + (255 - p[:, :, 3:]) * np.array([50, 67, 95]) // 255
    )
    sheet.paste(Image.fromarray(rgb.astype("uint8")), (612 * (i // 2), SIZE[1] * (i % 2)))
sheet.save(work / "preview.png")
sheets(work)


version = "1.9.4"
runtime = {name: path.read_bytes() for name, path in images.items()}
runtime.update({name.name: text(name) for name in skin.glob("config*.json")})
runtime[EXE] = (work / EXE).read_bytes()
runtime["启动-键鼠模式.bat"] = launcher("standard")
runtime["启动-纯键盘双爪模式.bat"] = launcher("keyboard")
template = text(root / "lite/preview.html")
payload = json.dumps(
    {"config": dict(preset, deskY=DESK_Y, armTargets=targets,cloth=cloth(),palettes=palettes()), "sprites": preview}, separators=(",", ":")
).encode("ascii")
runtime["preview/standalone_preview.html"] = template.replace(
    b"/*SPRITES*/null", payload
)
docs = {
    "README.md": text(root / "lite/README.md"),
    "LICENSE": text(root / "LICENSE"),
    "THIRD_PARTY_NOTICES.md": text(root / "THIRD_PARTY_NOTICES.md"),
    "preview/wardrobe.png": (work / "wardrobe.png").read_bytes(),
    "preview/qa_contact_sheet.png": (work / "preview.png").read_bytes(),
}
manifest = json.loads(text(MOD / "mod.json"))
manifest.update(
    version=version,
    summary_zh="肥鱼、GPT、Grok、星猫、橙花、黑猫共九套形象，全套连袖，支持手臂联动、连续握鼠、双手键盘和每日统计。",
)
mod = {
    "mod.json": (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode(),
    **docs,
}
mod.update({f"host/{p.name}": text(p) for p in (MOD / "host").glob("*.py")})
mod.update({f"runtime/{key}": value for key, value in runtime.items()})
# Keep the old link without packing the entire sprite library a second time.
mod["preview/index.html"] = (
    b'<!doctype html><meta charset="utf-8">'
    b'<meta http-equiv="refresh" content="0;url=../runtime/preview/standalone_preview.html">'
    b'<a href="../runtime/preview/standalone_preview.html">Bongo Cat</a>'
)
write_package(f"fun.bongo-feiyu-{version}.zip", mod)
write_package(f"BongoFeiyu-Mver-Lite-windows-x64-v{version}.zip", runtime | docs)
