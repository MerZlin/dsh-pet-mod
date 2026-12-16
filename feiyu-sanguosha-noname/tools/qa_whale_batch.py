"""Build Original-vs-Generated contact sheets for Visual QA and apply rejected moves."""
from __future__ import annotations

import argparse
import json
import math
import shutil
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

import generate_visual_specs as spec_mod

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "artifacts/whale-cos"
QUEUE_PATH = WORK / "queue.json"
INBOX_DIR = WORK / "raw-inbox"
SHEETS_DIR = WORK / "contact-sheets"
REJECTED_DIR = WORK / "rejected"
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")
REVIEW_KEYS = ("identity", "costume", "pose", "anatomy", "composition")


def find_inbox(form_id: str) -> Path | None:
    for ext in IMAGE_EXTS:
        p = INBOX_DIR / f"{form_id}{ext}"
        if p.is_file():
            return p
    return None


def build_sheets(tag: str, pairs: list[tuple[dict, Path | None, Path]], per_page: int = 8) -> list[str]:
    SHEETS_DIR.mkdir(parents=True, exist_ok=True)
    sheet_paths: list[str] = []
    if not pairs:
        return sheet_paths
    pages = math.ceil(len(pairs) / per_page)
    cell_w, cell_h, gap, pad, header_h = 260, 346, 10, 14, 34
    pair_w = cell_w * 2 + gap
    cols = 2
    for page_idx in range(pages):
        chunk = pairs[page_idx * per_page : (page_idx + 1) * per_page]
        rows = math.ceil(len(chunk) / cols)
        canvas = Image.new(
            "RGB",
            (cols * (pair_w + pad) + pad, rows * (cell_h + header_h + pad) + pad),
            (18, 22, 30),
        )
        draw = ImageDraw.Draw(canvas)
        for i, (item, orig_path, gen_path) in enumerate(chunk):
            r, c = divmod(i, cols)
            x0 = pad + c * (pair_w + pad)
            y0 = pad + r * (cell_h + header_h + pad)
            with Image.open(gen_path) as gim:
                gim = ImageOps.exif_transpose(gim).convert("RGB")
                gw, gh = gim.size
                gfit = ImageOps.contain(gim, (cell_w, cell_h), Image.Resampling.LANCZOS)
            if orig_path and orig_path.is_file():
                with Image.open(orig_path) as oim:
                    oim = ImageOps.exif_transpose(oim).convert("RGB")
                    ofit = ImageOps.contain(oim, (cell_w, cell_h), Image.Resampling.LANCZOS)
                canvas.paste(ofit, (x0 + (cell_w - ofit.width) // 2, y0 + header_h + (cell_h - ofit.height) // 2))
            else:
                draw.rectangle([x0, y0 + header_h, x0 + cell_w, y0 + header_h + cell_h], outline=(90, 100, 120))
                draw.text((x0 + 20, y0 + header_h + 150), "NO ORIG REF (SINGLE)", fill=(180, 190, 210))
            gx = x0 + cell_w + gap
            canvas.paste(gfit, (gx + (cell_w - gfit.width) // 2, y0 + header_h + (cell_h - gfit.height) // 2))
            label = f"{item['form_id']} | {item.get('pack','')} | {gw}x{gh}"
            draw.text((x0 + 4, y0 + 8), label, fill=(235, 242, 255))
        out_path = SHEETS_DIR / f"{tag}_p{page_idx + 1}.jpg"
        canvas.save(out_path, quality=90)
        sheet_paths.append(str(out_path))
    return sheet_paths


def apply_rejects(review_path: Path) -> list[dict]:
    review_map = json.loads(review_path.read_text(encoding="utf-8-sig"))
    moved = []
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    for form_id, entry in review_map.items():
        passed = all(entry.get(k) is True for k in REVIEW_KEYS)
        if passed:
            continue
        src = find_inbox(form_id)
        if not src:
            continue
        dest_dir = REJECTED_DIR / form_id
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f"{form_id}-{ts}{src.suffix.lower()}"
        shutil.move(str(src), str(dest))
        moved.append({"form_id": form_id, "moved_to": str(dest), "reason": entry.get("note", "qa_rejected")})
    return moved


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", help="Build contact sheets for this batch ID")
    parser.add_argument("--ids", nargs="*", help="Build contact sheets for explicit form_ids")
    parser.add_argument("--per-page", type=int, default=8)
    parser.add_argument("--apply-rejects", type=Path, help="Move failed items from raw-inbox/ into rejected/")
    args = parser.parse_args()

    if args.apply_rejects:
        moved = apply_rejects(args.apply_rejects)
        print(json.dumps({"rejected_moved": len(moved), "items": moved}, ensure_ascii=False, indent=2))
        return

    queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8-sig"))
    id_filter = set(args.ids or [])
    pairs = []
    for item in queue["items"]:
        if item.get("shared_from"):
            continue
        if not id_filter and item.get("status") == "approved":
            continue
        if id_filter and item["form_id"] not in id_filter:
            continue
        if args.batch and item.get("batch") != args.batch:
            continue
        gen_path = find_inbox(item["form_id"])
        if not gen_path:
            continue
        orig_path = spec_mod.resolve_ref_path(ROOT, item)
        pairs.append((item, orig_path, gen_path))

    tag = args.batch or ("ids-" + "-".join((args.ids or ["custom"])[:3]))
    sheets = build_sheets(tag, pairs, per_page=args.per_page)
    print(json.dumps({"tag": tag, "pairs": len(pairs), "sheets": sheets}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
