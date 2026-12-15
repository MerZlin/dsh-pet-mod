"""Fetch the pinned official Electron runtime using the system proxy and npm checksum."""

import hashlib
import json
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
package = (ROOT / "_upstream/engine/apps/electron/node_modules/electron").resolve()
version = json.loads((package / "package.json").read_text(encoding="utf-8"))["version"]
filename = f"electron-v{version}-win32-x64.zip"
expected = json.loads((package / "checksums.json").read_text(encoding="utf-8"))[filename]
archive = ROOT / ".cache" / filename
if not archive.exists():
    request = urllib.request.Request(
        f"https://github.com/electron/electron/releases/download/v{version}/{filename}",
        headers={"User-Agent": "Feiyu-local-build/1"},
    )
    with urllib.request.urlopen(request, timeout=60) as source, archive.with_suffix(".part").open("wb") as output:
        while chunk := source.read(1024 * 1024):
            output.write(chunk)
    archive.with_suffix(".part").replace(archive)
with archive.open("rb") as source:
    actual = hashlib.file_digest(source, "sha256").hexdigest()
if actual != expected:
    raise RuntimeError("Official Electron runtime checksum mismatch")
target = package / "dist"
with zipfile.ZipFile(archive) as bundle:
    for entry in bundle.infolist():
        if not (target / entry.filename).resolve().is_relative_to(target.resolve()):
            raise RuntimeError("Archive member leaves runtime directory")
    bundle.extractall(target)
(package / "path.txt").write_text("electron.exe", encoding="utf-8")
print(f"Verified Electron {version}: {actual}")
