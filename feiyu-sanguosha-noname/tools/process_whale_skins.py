"""Import visually reviewed Gemini downloads without cropping or substituting unready art."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
REVIEW_KEYS = ("identity", "costume", "pose", "anatomy", "composition")


def save_json(path: Path, value: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def import_skin(root: Path, form_id: str, source: Path, review: dict, position=(50, 25)) -> dict:
    if not re.fullmatch(r"[a-z][a-z0-9_]*", form_id):
        raise ValueError("Invalid form ID")
    if any(review.get(key) is not True for key in REVIEW_KEYS):
        raise ValueError("Every visual review item must pass before publishing")
    if len(position) != 2 or any(not 0 <= n <= 100 for n in position):
        raise ValueError("Portrait position must be two percentages")
    work = root / "artifacts/whale-cos"
    queue_path = work / "queue.json"
    manifest_path = root / "extension/whale-skins.json"
    queue = json.loads(queue_path.read_text(encoding="utf-8-sig"))
    manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
    item = next((item for item in queue["items"] if item["form_id"] == form_id), None)
    form = next((f for g in manifest["generals"] for f in g["forms"] if f["id"] == form_id), None)
    if not item or not form:
        raise ValueError("Form does not belong to this batch")
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    for other in queue["items"]:
        if other["form_id"] != form_id and other.get("raw_sha256") == digest:
            raise ValueError("The same download is already assigned to another form")
    with Image.open(source) as image:
        image = ImageOps.exif_transpose(image)
        if image.width < 700 or image.height < 932:
            raise ValueError("Download is too small; obtain the full-resolution original")
        image = image.convert("RGBA")
        fitted = ImageOps.contain(image, (700, 932), Image.Resampling.LANCZOS)
        # Fit the whole figure. Fill unused margins with its corner background, never crop limbs.
        output = Image.new("RGBA", (700, 932), image.getpixel((0, 0)))
        output.alpha_composite(fitted, ((700 - fitted.width) // 2, (932 - fitted.height) // 2))
    encoded = io.BytesIO()
    output.save(encoded, "PNG", optimize=True)
    normalized = encoded.getvalue()
    normalized_hash = hashlib.sha256(normalized).hexdigest()
    if any(
        f["id"] != form_id and f.get("sha256") == normalized_hash
        for general in manifest["generals"] for f in general["forms"]
    ):
        raise ValueError("Identical portrait pixels are already assigned to another form")
    dest = (root / "extension" / item["output"]).resolve()
    if not dest.is_relative_to((root / "extension/skin").resolve()):
        raise ValueError("Output must be inside the skin package")
    dest.parent.mkdir(parents=True, exist_ok=True)
    raw_dir = work / "raw"
    raw_dir.mkdir(exist_ok=True)
    raw = raw_dir / (form_id + "-" + digest[:12] + source.suffix.lower())
    if raw.resolve() != source.resolve():
        shutil.copyfile(source, raw)
    staged = dest.with_suffix(".pending.png")
    staged.write_bytes(normalized)
    staged.replace(dest)
    result = {
        "id": form_id, "file": item["output"], "status": "approved",
        "width": 700, "height": 932, "position": list(position),
        "sha256": normalized_hash,
        "bytes": dest.stat().st_size, "raw_sha256": digest, "raw_file": str(raw),
        "source": "gemini-desktop", "review": review,
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }
    form.update({k: v for k, v in result.items() if k not in {"raw_file"}})
    item.update(result)
    # Manifest is the publishing truth; rebuilding the queue reconciles an interrupted second write.
    save_json(manifest_path, manifest)
    save_json(queue_path, queue)
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--id", required=True, help="Exact form_id, including _shadow where applicable")
    parser.add_argument("--src", type=Path, required=True, help="Full-resolution Gemini download")
    parser.add_argument("--review", type=Path, required=True, help="JSON with five visual review booleans")
    parser.add_argument("--position", type=int, nargs=2, default=[50, 25])
    args = parser.parse_args()
    result = import_skin(ROOT, args.id, args.src, json.loads(args.review.read_text(encoding="utf-8-sig")), args.position)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()

