"""Restore pinned upstream game sources; no global installs or desktop-pet changes."""

from __future__ import annotations

import hashlib
import json
import shutil
import time
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def restore(name: str, spec: dict) -> None:
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    archive = cache / f"{name}-{spec['commit']}.zip"
    if not archive.exists():
        url = urllib.request.Request(spec["archive"], headers={"User-Agent": "Feiyu-local-build/1"})
        downloaded = 0
        last_report = time.monotonic()
        with urllib.request.urlopen(url, timeout=60) as response, archive.with_suffix(".part").open("wb") as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
                downloaded += len(chunk)
                if time.monotonic() - last_report >= 15:
                    print(f"{name}: downloaded {downloaded / 1048576:.1f} MiB", flush=True)
                    last_report = time.monotonic()
        archive.with_suffix(".part").replace(archive)
    with archive.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    target = ROOT / "_upstream" / name
    marker = target / ".feiyu-source.json"
    if marker.exists():
        previous = json.loads(marker.read_text(encoding="utf-8"))
        if previous["commit"] == spec["commit"] and previous["archive_sha256"] == digest:
            print(f"{name}: pinned source already present", flush=True)
            return
        raise RuntimeError(f"Existing source differs: {target}")
    if target.exists() and any(target.iterdir()):
        raise RuntimeError(f"Incomplete source requires inspection: {target}")
    target.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as bundle:
        members = bundle.infolist()
        prefix = members[0].filename.split("/", 1)[0] + "/"
        for entry in members:
            if not entry.filename.startswith(prefix):
                raise RuntimeError("Archive has multiple roots")
            relative = entry.filename[len(prefix):]
            if not relative or entry.is_dir():
                continue
            destination = (target / relative).resolve()
            if not destination.is_relative_to(target.resolve()):
                raise RuntimeError("Archive path leaves the project")
            if (entry.external_attr >> 16) & 0o170000 == 0o120000:
                raise RuntimeError("Unexpected archive symlink")
            destination.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(entry) as source, destination.open("wb") as output:
                shutil.copyfileobj(source, output)
    marker.write_text(json.dumps({"repository": spec["repository"], "commit": spec["commit"],
                                 "archive_sha256": digest, "archive_bytes": archive.stat().st_size}, indent=2) + "\n",
                      encoding="utf-8")
    print(f"{name}: restored {len(members)} archive entries; SHA256 {digest}", flush=True)


if __name__ == "__main__":
    lock = json.loads((ROOT / "upstream.lock.json").read_text(encoding="utf-8"))
    for key in ("engine", "interface"):
        restore(key, lock[key])
