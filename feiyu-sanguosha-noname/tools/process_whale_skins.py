"""Import visually reviewed COS skin artwork (PNG/WebP) without cropping or substituting unready art."""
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
VALID_SOURCES = {"gemini-desktop", "gflow-flow", "agy-nano-banana", "gemini-web"}
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")


def save_json(path: Path, value: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def _encode_portrait(output: Image.Image, suffix: str) -> bytes:
    encoded = io.BytesIO()
    ext = suffix.lower()
    if ext == ".webp":
        output.save(encoded, "WEBP", quality=90, method=6)
    elif ext == ".png":
        output.save(encoded, "PNG", optimize=True)
    else:
        raise ValueError(f"Unsupported output extension: {suffix}")
    return encoded.getvalue()


def import_skin(
    root: Path,
    form_id: str,
    source: Path,
    review: dict,
    position=(50, 25),
    source_tag: str = "gemini-desktop",
) -> dict:
    if not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]*", form_id):
        raise ValueError("Invalid form ID")
    if source_tag not in VALID_SOURCES:
        raise ValueError(f"Unsupported skin source: {source_tag}")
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
        if other["form_id"] != form_id and not other.get("shared_from") and other.get("raw_sha256") == digest:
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
    dest = (root / "extension" / item["output"]).resolve()
    if not dest.is_relative_to((root / "extension/skin").resolve()):
        raise ValueError("Output must be inside the skin package")
    normalized = _encode_portrait(output, dest.suffix)
    normalized_hash = hashlib.sha256(normalized).hexdigest()
    if any(
        f["id"] != form_id and not f.get("sharedFrom") and f.get("sha256") == normalized_hash
        for general in manifest["generals"]
        for f in general["forms"]
    ):
        raise ValueError("Identical portrait pixels are already assigned to another form")
    dest.parent.mkdir(parents=True, exist_ok=True)
    raw_dir = work / "raw"
    raw_dir.mkdir(exist_ok=True)
    raw = raw_dir / (form_id + "-" + digest[:12] + source.suffix.lower())
    if raw.resolve() != source.resolve():
        shutil.copyfile(source, raw)
    staged = dest.with_suffix(".pending" + dest.suffix.lower())
    staged.write_bytes(normalized)
    staged.replace(dest)
    result = {
        "id": form_id,
        "file": item["output"],
        "status": "approved",
        "width": 700,
        "height": 932,
        "position": list(position),
        "sha256": normalized_hash,
        "bytes": dest.stat().st_size,
        "raw_sha256": digest,
        "raw_file": str(raw),
        "source": source_tag,
        "review": review,
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }
    form.update({k: v for k, v in result.items() if k not in {"raw_file"}})
    item.update(result)
    # Manifest is the publishing truth; rebuilding the queue reconciles an interrupted second write.
    save_json(manifest_path, manifest)
    save_json(queue_path, queue)
    return result


def link_shared_aliases(root: Path) -> list[dict]:
    """Bind shared_from alias forms once their primary target form is approved."""
    work = root / "artifacts/whale-cos"
    queue_path = work / "queue.json"
    manifest_path = root / "extension/whale-skins.json"
    queue = json.loads(queue_path.read_text(encoding="utf-8-sig"))
    manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
    form_by_id = {f["id"]: f for g in manifest["generals"] for f in g["forms"]}
    linked: list[dict] = []
    dirty = False
    for item in queue["items"]:
        target_id = item.get("shared_from")
        if not target_id:
            continue
        alias_id = item["form_id"]
        primary = form_by_id.get(target_id)
        alias = form_by_id.get(alias_id)
        if not primary or not alias:
            continue
        if primary.get("status") != "approved" or not primary.get("file") or not primary.get("sha256"):
            continue
        if (
            alias.get("status") == "approved"
            and alias.get("file") == primary["file"]
            and alias.get("sha256") == primary["sha256"]
            and alias.get("sharedFrom") == target_id
        ):
            continue
        update = {
            "id": alias_id,
            "file": primary["file"],
            "status": "approved",
            "width": primary.get("width", 700),
            "height": primary.get("height", 932),
            "position": list(primary.get("position", [50, 25])),
            "sha256": primary["sha256"],
            "bytes": primary.get("bytes", 0),
            "source": primary.get("source", "gflow-flow"),
            "review": dict(primary.get("review", dict.fromkeys(REVIEW_KEYS, True))),
            "reviewed_at": primary.get("reviewed_at", datetime.now(timezone.utc).isoformat()),
            "sharedFrom": target_id,
        }
        alias.update(update)
        item.update(update)
        linked.append(update)
        dirty = True
    if dirty:
        save_json(manifest_path, manifest)
        save_json(queue_path, queue)
    return linked


def _find_inbox_file(inbox: Path, form_id: str) -> Path | None:
    for ext in IMAGE_EXTS:
        cand = inbox / f"{form_id}{ext}"
        if cand.is_file():
            return cand
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--id", help="Exact form_id, including _shadow where applicable")
    parser.add_argument("--src", type=Path, help="Full-resolution generated image")
    parser.add_argument("--review", type=Path, help="JSON with five visual review booleans")
    parser.add_argument("--review-map", type=Path, help="Batch JSON mapping {form_id: {identity,costume,pose,anatomy,composition,position?,src?}}")
    parser.add_argument("--inbox", type=Path, help="Directory holding <form_id>.{png,jpg,webp} for --review-map")
    parser.add_argument("--position", type=int, nargs=2, default=[50, 25])
    parser.add_argument("--source", choices=sorted(VALID_SOURCES), default="gflow-flow")
    parser.add_argument("--link-aliases", action="store_true", help="Bind shared_from aliases whose primary form is approved")
    args = parser.parse_args()

    if args.review_map:
        review_map = json.loads(args.review_map.read_text(encoding="utf-8-sig"))
        inbox = args.inbox or (args.root / "artifacts/whale-cos/raw-inbox")
        imported = []
        skipped = []
        errors = []
        for form_id, entry in review_map.items():
            review = {k: bool(entry.get(k)) for k in REVIEW_KEYS}
            if not all(review.values()):
                skipped.append({"form_id": form_id, "reason": "review_failed"})
                continue
            src = Path(entry["src"]) if entry.get("src") else _find_inbox_file(inbox, form_id)
            if not src or not src.is_file():
                errors.append({"form_id": form_id, "error": "Missing source image"})
                continue
            pos = tuple(entry.get("position", args.position))
            try:
                res = import_skin(args.root, form_id, src, review, pos, source_tag=args.source)
                imported.append(res)
            except Exception as exc:
                errors.append({"form_id": form_id, "error": str(exc)})
        linked = link_shared_aliases(args.root) if args.link_aliases else []
        print(
            json.dumps(
                {
                    "imported": len(imported),
                    "skipped": len(skipped),
                    "linked_aliases": len(linked),
                    "errors": errors,
                    "results": imported,
                },
                ensure_ascii=False,
            )
        )
        if errors:
            raise SystemExit(1)
        return

    if args.link_aliases and not args.id:
        linked = link_shared_aliases(args.root)
        print(json.dumps({"linked_aliases": len(linked), "results": linked}, ensure_ascii=False))
        return

    if not (args.id and args.src and args.review):
        parser.error("Provide --id, --src, and --review, or use --review-map / --link-aliases")

    result = import_skin(
        args.root,
        args.id,
        args.src,
        json.loads(args.review.read_text(encoding="utf-8-sig")),
        args.position,
        source_tag=args.source,
    )
    if args.link_aliases:
        result["linked_aliases"] = len(link_shared_aliases(args.root))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
