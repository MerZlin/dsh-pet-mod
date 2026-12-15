"""从主仓 assets/characters/shenshen/frameseq 生成旅行肥鱼独立版轻量化动画素材：
1. Desktop 独立版轻量帧序列（travel-feiyu/desktop/assets/shenshen_lite/）：25 段核心小屋动作，每 4 帧抽 1 帧，高 200px RGBA WebP；
2. Mobile 独立版精灵表（travel-feiyu/mobile/public/assets/sprites/）：18 段核心动作，每段 32 帧 144x144 拼为 8x4 单张 WebP + manifest.json；
3. Desktop 应用图标（travel-feiyu/desktop/assets/icon.ico）与 Mobile 图标（travel-feiyu/mobile/public/icon-512.png）。
"""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image

DESKTOP_CLIP_PATTERNS: tuple[tuple[str, str], ...] = (
    ("idle", "待机呼吸休闲"),
    ("move", "左转奔跑"),
    ("move", "漂浮踏步"),
    ("move", "螃蟹走路"),
    ("turn", "东张西望"),
    ("click", "点击回应-元气挥手"),
    ("click", "点击回应-开心跃动"),
    ("click", "点击回应-挠痒咯咯笑"),
    ("click", "点击回应-害羞惊讶"),
    ("click", "点击回应-傲娇生气"),
    ("random", "吃午餐"),
    ("random", "吃冰淇淋融化"),
    ("random", "吃大闸蟹"),
    ("random", "吃Token"),
    ("random", "中秋赏月吃月饼"),
    ("random", "偷吃零食被抓住"),
    ("random", "写代码"),
    ("random", "写福字"),
    ("random", "原地敲击桌面互动"),
    ("random", "原地小憩沉眠"),
    ("random", "原地蹲下玩玩具汽车"),
    ("random", "原地专心玩魔方"),
    ("random", "下五子棋"),
    ("random", "三球抛接"),
    ("random", "可爱宅舞"),
    ("random", "优雅女仆舞"),
    ("random", "凭空生花"),
    ("random", "动物环绕"),
    ("random", "变鸽子"),
)

MOBILE_CLIP_SPECS: tuple[tuple[str, str, str], ...] = (
    ("idle", "待机呼吸休闲", "idle_breathe"),
    ("move", "漂浮踏步", "move_float"),
    ("move", "左转奔跑", "move_run"),
    ("turn", "东张西望", "turn_look"),
    ("click", "点击回应-元气挥手", "click_wave"),
    ("click", "点击回应-开心跃动", "click_happy"),
    ("click", "点击回应-挠痒咯咯笑", "click_laugh"),
    ("random", "吃午餐", "eat_lunch"),
    ("random", "吃冰淇淋融化", "eat_icecream"),
    ("random", "吃大闸蟹", "eat_crab"),
    ("random", "吃Token", "eat_token"),
    ("random", "中秋赏月吃月饼", "eat_mooncake"),
    ("random", "偷吃零食被抓住", "eat_snacks"),
    ("random", "写代码", "desk_code"),
    ("random", "写福字", "desk_calligraphy"),
    ("random", "原地小憩沉眠", "bed_sleep"),
    ("random", "原地蹲下玩玩具汽车", "play_car"),
    ("random", "原地专心玩魔方", "play_rubik"),
    ("random", "可爱宅舞", "dance_cute"),
    ("random", "凭空生花", "magic_flower"),
)


def _find_clip_dir(frameseq_root: Path, category: str, needle: str) -> Path | None:
    cat_dir = frameseq_root / category
    if not cat_dir.is_dir():
        return None
    for sub in sorted(cat_dir.iterdir()):
        if sub.is_dir() and needle in sub.name:
            return sub
    return None


def _tight_crop_alpha(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.asarray(rgba)
    ys, xs = np.where(arr[:, :, 3] > 20)
    if len(xs) == 0 or len(ys) == 0:
        return rgba
    pad = 4
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.width, int(xs.max()) + pad + 1)
    y1 = min(rgba.height, int(ys.max()) + pad + 1)
    return rgba.crop((x0, y0, x1, y1))


def build_desktop_lite(frameseq_root: Path, out_root: Path, *, stride: int = 4, target_h: int = 196) -> tuple[int, int]:
    if out_root.exists():
        shutil.rmtree(out_root)
    out_root.mkdir(parents=True, exist_ok=True)
    clips_built = 0
    total_bytes = 0
    for cat, needle in DESKTOP_CLIP_PATTERNS:
        src_dir = _find_clip_dir(frameseq_root, cat, needle)
        if src_dir is None:
            continue
        frames = sorted(src_dir.glob("f_*.webp"))
        if not frames:
            continue
        picked = frames[::stride]
        # Clean short ASCII-safe folder name keeping Chinese keyword for RoomSpritePlayer matching
        clip_slug = src_dir.name.split(".")[0]
        dst_dir = out_root / cat / clip_slug
        dst_dir.mkdir(parents=True, exist_ok=True)
        for idx, fp in enumerate(picked):
            with Image.open(fp) as im:
                cropped = _tight_crop_alpha(im)
                scale = target_h / max(1, cropped.height)
                tw = max(1, int(round(cropped.width * scale)))
                resized = cropped.resize((tw, target_h), Image.Resampling.LANCZOS)
                out_fp = dst_dir / f"f_{idx:04d}.webp"
                resized.save(out_fp, format="WEBP", quality=76, method=4)
                total_bytes += out_fp.stat().st_size
        clips_built += 1
    return clips_built, total_bytes


def build_mobile_spritesheets(
    frameseq_root: Path,
    out_root: Path,
    *,
    num_frames: int = 32,
    cols: int = 8,
    cell: int = 144,
) -> tuple[int, int]:
    if out_root.exists():
        shutil.rmtree(out_root)
    out_root.mkdir(parents=True, exist_ok=True)
    rows = (num_frames + cols - 1) // cols
    manifest: list[dict[str, object]] = []
    total_bytes = 0

    for cat, needle, slug in MOBILE_CLIP_SPECS:
        src_dir = _find_clip_dir(frameseq_root, cat, needle)
        if src_dir is None:
            continue
        frames = sorted(src_dir.glob("f_*.webp"))
        if not frames:
            continue
        indices = np.linspace(0, len(frames) - 1, num_frames, dtype=int)
        sheet = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
        for i, fi in enumerate(indices):
            with Image.open(frames[int(fi)]) as im:
                cropped = _tight_crop_alpha(im)
                cropped.thumbnail((cell - 8, cell - 8), Image.Resampling.LANCZOS)
                r, c = divmod(i, cols)
                px = c * cell + (cell - cropped.width) // 2
                # 底对齐，保证小肥鱼双脚贴地不上下乱跳
                py = r * cell + (cell - cropped.height - 4)
                sheet.paste(cropped, (px, py), cropped)
        filename = f"{slug}.webp"
        out_fp = out_root / filename
        sheet.save(out_fp, format="WEBP", quality=76, method=4)
        total_bytes += out_fp.stat().st_size
        manifest.append(
            {
                "id": slug,
                "category": cat,
                "keyword": needle,
                "file": filename,
                "cols": cols,
                "rows": rows,
                "frames": num_frames,
                "frameW": cell,
                "frameH": cell,
                "fps": 10,
            }
        )

    (out_root / "manifest.json").write_text(
        json.dumps({"schema": 1, "clips": manifest}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return len(manifest), total_bytes


def build_app_icons(visitor_sprite: Path, desktop_ico: Path, mobile_icon_png: Path) -> None:
    desktop_ico.parent.mkdir(parents=True, exist_ok=True)
    mobile_icon_png.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(visitor_sprite) as raw:
        sp = _tight_crop_alpha(raw)
        # Warm cream rounded badge background for crisp icon on both light & dark launchers
        bg = Image.new("RGBA", (512, 512), (247, 242, 232, 255))
        sp_big = sp.copy()
        sp_big.thumbnail((420, 420), Image.Resampling.LANCZOS)
        bg.paste(sp_big, ((512 - sp_big.width) // 2, (512 - sp_big.height) // 2), sp_big)
        bg.save(mobile_icon_png, format="PNG")
        bg.save(
            desktop_ico,
            format="ICO",
            sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
        )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--frameseq", type=Path, required=True)
    parser.add_argument("--travel-root", type=Path, required=True)
    args = parser.parse_args()

    d_clips, d_bytes = build_desktop_lite(
        args.frameseq, args.travel_root / "desktop" / "assets" / "shenshen_lite"
    )
    m_clips, m_bytes = build_mobile_spritesheets(
        args.frameseq, args.travel_root / "mobile" / "public" / "assets" / "sprites"
    )
    visitor_icon = (
        args.travel_root / "mod" / "fun.travel" / "resources" / "images" / "room" / "visitors" / "other_fatfish.webp"
    )
    build_app_icons(
        visitor_icon,
        args.travel_root / "desktop" / "assets" / "icon.ico",
        args.travel_root / "mobile" / "public" / "icon-512.png",
    )
    print(
        f"Desktop lite: {d_clips} clips, {d_bytes/1024/1024:.2f} MB | "
        f"Mobile sprites: {m_clips} sheets, {m_bytes/1024/1024:.2f} MB"
    )


if __name__ == "__main__":
    main()
