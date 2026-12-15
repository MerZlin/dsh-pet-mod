"""Batch scan & import helper for Web-Gemini downloads placed in artifacts/whale-cos/raw-inbox/."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

import process_whale_skins

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'artifacts' / 'whale-cos'
DEFAULT_INBOX = WORK / 'raw-inbox'
IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp'}


def discover_inbox(inbox: Path, queue: dict) -> list[dict]:
    valid_ids = {item['form_id']: item for item in queue['items']}
    found = []
    if not inbox.exists():
        return found
    for path in sorted(inbox.iterdir()):
        if not path.is_file() or path.suffix.lower() not in IMAGE_EXTS:
            continue
        stem = path.stem
        if stem not in valid_ids:
            found.append({'file': str(path), 'form_id': stem, 'matched': False, 'error': 'Unknown form_id'})
            continue
        try:
            with Image.open(path) as im:
                im = ImageOps.exif_transpose(im)
                w, h = im.size
            ok_size = w >= 700 and h >= 932
            found.append({
                'file': str(path),
                'form_id': stem,
                'name': valid_ids[stem]['name'],
                'label': valid_ids[stem]['label'],
                'matched': True,
                'width': w,
                'height': h,
                'size_ok': ok_size,
                'status': valid_ids[stem]['status'],
            })
        except Exception as exc:
            found.append({'file': str(path), 'form_id': stem, 'matched': True, 'error': str(exc)})
    return found


def make_preview_sheet(matched_rows: list[dict], out_path: Path) -> str | None:
    usable = [r for r in matched_rows if 'width' in r]
    if not usable:
        return None
    cols = min(4, len(usable))
    rows = math.ceil(len(usable) / cols)
    cw, ch, pad, lbl = 260, 346, 12, 34
    canvas = Image.new('RGB', (cols * (cw + pad) + pad, rows * (ch + lbl + pad) + pad), (22, 26, 34))
    draw = ImageDraw.Draw(canvas)
    for idx, row in enumerate(usable):
        r, c = divmod(idx, cols)
        x = pad + c * (cw + pad)
        y = pad + r * (ch + lbl + pad)
        with Image.open(row['file']) as im:
            im = ImageOps.exif_transpose(im).convert('RGB')
            fitted = ImageOps.contain(im, (cw, ch), Image.Resampling.LANCZOS)
            canvas.paste(fitted, (x + (cw - fitted.width) // 2, y + (ch - fitted.height) // 2))
        draw.text((x + 4, y + ch + 6), f"{row['form_id']} ({row['width']}x{row['height']})", fill=(230, 240, 255))
    canvas.save(out_path, quality=92)
    return str(out_path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--inbox', type=Path, default=DEFAULT_INBOX)
    parser.add_argument('--scan', action='store_true', help='List matched candidate downloads and render preview sheet')
    parser.add_argument('--review-file', type=Path, help='JSON mapping {form_id: {identity,costume,pose,anatomy,composition,position?}}')
    args = parser.parse_args()

    queue = json.loads((WORK / 'queue.json').read_text(encoding='utf-8-sig'))
    rows = discover_inbox(args.inbox, queue)

    if args.scan or not args.review_file:
        preview = make_preview_sheet([r for r in rows if r.get('matched')], WORK / 'raw-inbox-preview.jpg')
        print(json.dumps({
            'inbox': str(args.inbox),
            'count': len(rows),
            'matched': sum(1 for r in rows if r.get('matched')),
            'preview_sheet': preview,
            'rows': rows,
        }, ensure_ascii=False, indent=2))
        return

    review_map = json.loads(args.review_file.read_text(encoding='utf-8-sig'))
    imported = []
    errors = []
    by_id = {r['form_id']: r for r in rows if r.get('matched') and 'width' in r}
    for form_id, entry in review_map.items():
        if form_id not in by_id:
            errors.append({'form_id': form_id, 'error': 'Missing image file in inbox'})
            continue
        review = {k: bool(entry.get(k)) for k in process_whale_skins.REVIEW_KEYS}
        pos = tuple(entry.get('position', [50, 25]))
        try:
            res = process_whale_skins.import_skin(ROOT, form_id, Path(by_id[form_id]['file']), review, pos)
            imported.append(res)
        except Exception as exc:
            errors.append({'form_id': form_id, 'error': str(exc)})
    print(json.dumps({'imported': len(imported), 'errors': errors, 'results': imported}, ensure_ascii=False, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
