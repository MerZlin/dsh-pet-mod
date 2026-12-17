"""Build both Bongo Feiyu packages, using only the Python standard library."""
from __future__ import annotations

import base64
import hashlib
import json
from pathlib import Path, PureWindowsPath
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
MOD = ROOT / "mod" / "fun.bongo-feiyu"
DIST = ROOT / "dist"
CACHE = ROOT / ".cache" / "bongo_cat_mver_0.1.6_64.zip"
URL = f"https://github.com/MMmmmoko/Bongo-Cat-Mver/releases/download/v1.6.0/{CACHE.name}"
SHA256 = "2d497a1c16f5058dcddc833722db6414df0d84b670d16c9755376dc99179c7aa"
EXE = "Bongo Cat Mver.exe"


def upstream() -> dict[str, bytes]:
    CACHE.parent.mkdir(exist_ok=True)
    if not CACHE.is_file():
        with urlopen(URL, timeout=90) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != SHA256:
            raise ValueError("Unexpected upstream download digest")
        CACHE.write_bytes(data)
    if hashlib.sha256(CACHE.read_bytes()).hexdigest() != SHA256:
        raise ValueError(f"Invalid cache digest: {CACHE}")
    files = {}
    with ZipFile(CACHE) as z:
        for item in z.infolist():
            if item.is_dir():
                continue
            name = item.filename.removeprefix(CACHE.stem + "/")
            # The release initializes model resources even with l2d=false. Mode 2
            # also needs gamepad/cat_model. Omit demo poses, sounds and old configs.
            if (name.startswith("Resources/") or "/cat_model/" in name
                    or ("/" not in name and name.endswith((".exe", ".dll", ".ico")))):
                files[name] = z.read(item)
    return files


def text(path: Path) -> bytes:
    # Always package LF text, including when git autocrlf is enabled.
    return path.read_text(encoding="utf-8-sig").encode("utf-8")


def offline_preview(template: bytes, skin: dict[str, bytes], *, expected_images: int = 140) -> bytes:
    images = {name: "data:image/png;base64," + base64.b64encode(data).decode("ascii")
              for name, data in sorted(skin.items()) if name.endswith(".png")}
    if len(images) != expected_images:
        raise ValueError(f"Expected {expected_images} image layers, got {len(images)}")
    marker = b"<!-- EMBEDDED_ASSETS_PLACEHOLDER -->"
    if template.count(marker) != 1:
        raise ValueError("Missing embed marker")
    payload = {"config": json.loads(skin["config.json"]), "images": images}
    inline = json.dumps(payload, separators=(",", ":")).encode("ascii")
    return template.replace(marker, b"<script>window.__BONGO_EMBEDDED__ = " + inline + b";</script>")


def launcher(mode: str) -> bytes:
    return (f'''@echo off
setlocal
cd /d "%~dp0" || exit /b 1
copy /y "config_{mode}.json" "config.json" >nul || exit /b 1
set "__COMPAT_LAYER=RunAsInvoker"
start "" "{EXE}"
''').replace("\n", "\r\n").encode("ascii")


def user_manifest(exe: bytes) -> bytes:
    # PetCore uses CreateProcess directly. Drop the admin request in this unsigned
    # distribution copy only. Preserve XML resource size and all program sections.
    request = b"level='requireAdministrator'"
    if exe.count(request) != 1:
        raise ValueError("Unexpected upstream application manifest")
    return exe.replace(request, b"level='asInvoker'".ljust(len(request)))


def write_package(filename: str, files: dict[str, bytes]):
    dest = DIST / filename
    seen = set()
    with ZipFile(dest, "w") as z:
        for name, data in sorted(files.items()):
            parts = name.split("/")
            if (name.casefold() in seen or any(ch in name for ch in '\\:*?"<>|')
                    or any(not part or part.endswith((".", " ")) or PureWindowsPath(part).is_reserved()
                           for part in parts)):
                raise ValueError(f"Unsafe or duplicate filename: {name}")
            seen.add(name.casefold())
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    print(filename, len(files), dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest())


def main():
    DIST.mkdir(exist_ok=True)
    manifest = text(MOD / "mod.json")
    version = json.loads(manifest)["version"]
    skin = {p.relative_to(ROOT / "skin").as_posix(): p.read_bytes()
            for p in (ROOT / "skin" / "img").rglob("*.png")}
    for name in ("config.json", "config_standard.json", "config_keyboard.json"):
        skin[name] = text(ROOT / "skin" / name)
    if skin["config.json"] != skin["config_standard.json"]:
        raise ValueError("Restore standard mode before release")
    template = text(ROOT / "preview/index.html")
    runtime = upstream() | skin
    runtime["preview/standalone_preview.html"] = offline_preview(template, skin)
    runtime["启动-键鼠模式.bat"] = launcher("standard")
    runtime["启动-纯键盘双爪模式.bat"] = launcher("keyboard")
    docs = {name: text(ROOT / name) for name in ("README.md", "LICENSE", "THIRD_PARTY_NOTICES.md")}
    docs["preview/qa_contact_sheet.png"] = (ROOT / "preview/qa_contact_sheet.png").read_bytes()
    if text(MOD / "THIRD_PARTY_NOTICES.md") != docs["THIRD_PARTY_NOTICES.md"]:
        raise ValueError("Mod notices out of date")
    mod = {"mod.json": manifest, **docs}
    mod.update({f"host/{path.name}": text(path) for path in (MOD / "host").glob("*.py")})
    mod["preview/index.html"] = template.replace(b"../skin/", b"../runtime/")
    mod.update({f"runtime/{name}": data for name, data in runtime.items()})
    write_package(f"fun.bongo-feiyu-{version}.zip", mod)
    standalone = runtime | docs
    standalone[EXE] = user_manifest(runtime[EXE])
    write_package(f"BongoFeiyu-windows-x64-v{version}.zip", standalone)


if __name__ == "__main__":
    main()
