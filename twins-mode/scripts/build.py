"""Build a reproducible, single-root PetCore feature ZIP with a strict resource list."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

PROJECT = Path(__file__).resolve().parents[1]
PACK = PROJECT / "mod" / "fun.twins"
WOLVES = {
    "荒芜拉普兰德": "build_char_1038_whitw2",
    "缄默德克萨斯": "build_char_1028_texas2",
}
DEFAULT_MODELS = {
    f"resources/pair/{role}/{stem}.{suffix}"
    for role, stem in WOLVES.items()
    for suffix in ("skel", "atlas", "png")
}
BUNDLE = {
    "mod.json",
    "README.md",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "guide/twins-guide.png",
    "guide/ai-prompts.txt",
    *DEFAULT_MODELS,
}


def contents():
    files = {}
    for path in sorted(PACK.rglob("*")):
        rel = path.relative_to(PACK)
        if path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction()):
            raise ValueError(f"Refusing link {rel}")
        if path.is_dir() or "__pycache__" in rel.parts:
            continue
        if not path.resolve().is_relative_to(PACK):
            raise ValueError(f"Path escape {rel}")
        if rel.as_posix() not in BUNDLE and not (rel.parts[0] == "host" and path.suffix == ".py"):
            raise ValueError(f"Unexpected file in the mod folder: {rel}")
        files[rel.as_posix()] = path.read_bytes()
    missing = (BUNDLE | {"host/__init__.py", "host/factory.py", "host/runtime.py"}) - files.keys()
    if missing:
        raise ValueError(f"Missing {sorted(missing)}")
    if model_files(PACK / "resources" / "pair") != {k: files[k] for k in DEFAULT_MODELS}:
        raise ValueError("内置双狼模型清单不匹配")
    return files


def model_files(root):
    """Collect a deliberately selected pair, never the caller's directories or presets."""
    root = root.resolve(strict=True)
    folders = sorted(p for p in root.iterdir() if p.is_dir() and not p.name.startswith("."))
    if len(folders) != 2:
        raise ValueError("请选择仅包含两个角色子目录的文件夹")
    files = {}
    for folder in folders:
        if folder.is_symlink() or getattr(folder, "is_junction", lambda: False)():
            raise ValueError("请使用实际模型目录")
        source = folder / "spine" if (folder / "spine").is_dir() else folder
        if not source.resolve().is_relative_to(folder.resolve()):
            raise ValueError("模型目录越界")
        # Only a single-page 3.8 export is accepted here. Author data,
        # local manifests, editor backups and unrelated images are excluded.
        chosen = []
        for suffixes in ((".skel", ".json"), (".atlas",), (".png",)):
            parts = [
                p
                for p in source.iterdir()
                if p.is_file()
                and not p.name.startswith(".")
                and p.name.lower() != "manifest.json"
                and p.suffix.lower() in suffixes
            ]
            if len(parts) != 1:
                raise ValueError(f"{folder.name} 需要且只能有一份 {suffixes} 文件")
            path = parts[0]
            if path.is_symlink() or path.resolve().parent != source.resolve():
                raise ValueError("资源必须位于模型目录内")
            if not 0 < path.stat().st_size <= 32 * 1024 * 1024:
                raise ValueError(f"{path.name} 大小超出范围")
            chosen.append(path)
        skeleton, atlas, texture = chosen
        pages = atlas.read_text("utf-8-sig").strip().splitlines()
        if not pages or pages[0].strip() != texture.name:
            raise ValueError(f"{folder.name} 图集和贴图不匹配")
        if skeleton.suffix.lower() == ".json":
            export = json.loads(skeleton.read_text("utf-8-sig"))
            if not str(export.get("skeleton", {}).get("spine", "")).startswith("3.8."):
                raise ValueError("请使用 Spine 3.8 导出")
        for path in chosen:
            files[f"resources/pair/{folder.name}/{path.name}"] = path.read_bytes()
    return files


def build(directory, models=None):
    files = contents()
    manifest = json.loads(files["mod.json"])
    name = manifest["id"]
    if name != PACK.name or manifest["execution"] != "host-only":
        raise ValueError("Manifest mismatch")
    version = manifest["version"]
    if len(version.split(".")) != 3 or not all(part.isdigit() for part in version.split(".")):
        raise ValueError("Invalid version")
    directory = directory.resolve()
    if directory.is_relative_to(PACK):
        raise ValueError("Output must be outside mod/")
    suffix = ""
    if models is not None:
        if directory.is_relative_to(PROJECT):
            raise ValueError("自备角色请输出到项目目录外")
        files = {k: v for k, v in files.items() if not k.startswith("resources/")}
        files.update(model_files(models))
        suffix = "-pair"
    directory.mkdir(exist_ok=True, parents=True)
    output = directory / f"{name}-{version}{suffix}.zip"
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stream:
        temp = Path(stream.name)
    try:
        with zipfile.ZipFile(temp, "w") as zf:
            for path, data in sorted(files.items()):
                target = PurePosixPath(name, path)
                entry = zipfile.ZipInfo(str(target), (2026, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                zf.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        with zipfile.ZipFile(temp, "r") as zf:
            if zf.testzip() is not None or len(zf.namelist()) != len(files):
                raise ValueError("ZIP integrity check failed")
        os.replace(temp, output)
    finally:
        temp.unlink(missing_ok=True)
    print(output.name, len(files), "files", output.stat().st_size, "bytes")
    print(hashlib.sha256(output.read_bytes()).hexdigest())
    return output


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", type=Path, default=PROJECT / "dist")
    cli.add_argument(
        "--models",
        type=Path,
        help="Embed two authorized single-page Spine 3.8 exports, omitting machine-specific paths.",
    )
    args = cli.parse_args()
    build(args.output, args.models)


if __name__ == "__main__":
    main()
