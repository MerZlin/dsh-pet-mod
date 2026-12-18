"""Build standalone and PetCore packages with a read-only Win32 sprite resource."""

import hashlib
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
from build_mod import DIST, EXE, MOD, launcher, offline_preview, text, write_package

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
images = {f.relative_to(skin).as_posix(): f for f in skin.rglob("*.png")}
images["img/keyboard/cat.png"] = root / "skin/img/keyboard/cat.png"
subprocess.run(
    [sys.executable, "-X", "utf8", root / "lite/check_skin.py", skin], check=True
)
# Prefix every cropped premultiplied BGRA resource with screen coordinates.
resources = []
sprite_ids = {}
ids = []


def frame(name, image, x=0, y=0):
    left, top, right, bottom = image.getbbox()
    pixels = np.array(image.crop((left, top, right, bottom)), dtype=np.uint16)
    pixels[:, :, :3] = (pixels[:, :, :3] * pixels[:, :, 3:] + 127) // 255
    data = pixels[:, :, [2, 1, 0, 3]].astype("uint8").tobytes()
    # Keep 30 independent bindings but store identical tap poses only once.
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
    if path.endswith("/sleeves.png"):
        for n in range(117):
            x, y = n % 13 * 112, n // 13 * 112
            frame(
                f"standard/sleeve/{n}", image.crop((x, y, x + 112, y + 112)), 148, 200
            )
    elif not path.endswith("/cat.png"):
        if image.size != (612, 354):
            raise ValueError(path)
        frame(path[4:-4], image)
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
pixels = np.fromfile(work / "samples.bgra", dtype=np.uint8).reshape(4, 354, 612, 4)
sheet = Image.new("RGB", (1224, 708))
for i, p in enumerate(pixels):
    rgb = (
        p[:, :, [2, 1, 0]].astype(np.uint16)
        + (255 - p[:, :, 3:]) * np.array([50, 67, 95]) // 255
    )
    sheet.paste(Image.fromarray(rgb.astype("uint8")), (612 * (i // 2), 354 * (i % 2)))
sheet.save(work / "preview.png")


version = "1.6.0"
runtime = {name: path.read_bytes() for name, path in images.items()}
runtime.update({name.name: text(name) for name in skin.glob("config*.json")})
runtime[EXE] = (work / EXE).read_bytes()
runtime["启动-键鼠模式.bat"] = launcher("standard")
runtime["启动-纯键盘双爪模式.bat"] = launcher("keyboard")
runtime["preview/standalone_preview.html"] = offline_preview(
    text(root / "preview/index.html"), runtime, expected_images=200
)
docs = {
    "README.md": text(root / "lite/README.md"),
    "LICENSE": text(root / "LICENSE"),
    "THIRD_PARTY_NOTICES.md": text(root / "THIRD_PARTY_NOTICES.md"),
    "preview/qa_contact_sheet.png": (work / "preview.png").read_bytes(),
}
manifest = json.loads(text(MOD / "mod.json"))
manifest.update(
    version=version,
    summary_zh="肥鱼 Mver 特供版，支持短袖快速拍键、双手键盘、鼠标跟随、每日键鼠统计和四套动态表情。",
)
mod = {
    "mod.json": (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode(),
    **docs,
}
mod.update({f"host/{p.name}": text(p) for p in (MOD / "host").glob("*.py")})
mod.update({f"runtime/{key}": value for key, value in runtime.items()})
mod["preview/index.html"] = text(root / "preview/index.html").replace(
    b"../skin/", b"../runtime/"
)
write_package(f"fun.bongo-feiyu-{version}.zip", mod)
write_package(f"BongoFeiyu-Mver-Lite-windows-x64-v{version}.zip", runtime | docs)
