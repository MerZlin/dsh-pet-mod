"""Extract structured Chinese visual specs for unskinned generals and render tailored prompts."""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "artifacts/whale-cos"
QUEUE_PATH = WORK / "queue.json"
SPECS_PATH = WORK / "visual-specs.json"
PROMPTS_DIR = WORK / "prompts-detailed"
API_MODEL = "gemini-flash-lite-latest"

GROUP_THEME = {
    "wei": ("深蓝玄黑鎏金战袍、银甲护肩与玄铁腰扣", "冷蓝暗云与魏军旌旗城楼背景"),
    "shu": ("赤红翠绿织锦战袍、金纹胸甲与玉佩飘带", "暖金晚霞与蜀汉山川营帐背景"),
    "wu": ("绯红银白水师战袍、云纹披风与青玉佩饰", "江面火光与东吴水寨云霞背景"),
    "qun": ("玄金绯紫豪侠战袍、毛领披风与兽面护肩", "风沙火星与古战场群雄旌旗背景"),
    "shen": ("流光金白玄纹神袍、圣洁云带与星纹法饰", "金色神光云海与星辰天穹背景"),
    "jin": ("青玉玄紫高领世家朝服、银雕暗纹与玉带", "幽静竹影宫阶与冷月雾气背景"),
}


def save_json(path: Path, value: dict) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def resolve_ref_path(root: Path, item: dict) -> Path | None:
    work = root / "artifacts/whale-cos"
    full_dir = work / "references-full"
    fid = item["form_id"]
    if full_dir.is_dir():
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            cand = full_dir / f"{fid}{ext}"
            if cand.is_file():
                return cand
    for key in ("original_reference", "original_image"):
        rel = item.get(key)
        if not rel:
            continue
        p1 = work / rel
        if p1.is_file():
            return p1
        p2 = root / rel
        if p2.is_file():
            return p2
    return None


def make_offline_spec(item: dict) -> dict[str, str]:
    costume_base, bg_base = GROUP_THEME.get(item.get("group", "qun"), GROUP_THEME["qun"])
    is_female = item.get("sex") == "female"
    title = item.get("title") or ""
    if is_female:
        costume = f"古风三国女将/名媛{costume_base}，细节融入「{item['name']}」人物气韵"
        headwear = "精细古风玉钗发冠与丝带饰品（不保留女仆发箍，保留鲸鱼娘蓝发、呆毛与鲸鱼耳鳍）"
        pose = "优雅自信立姿，小短手自然配合古风仪态与武器/佩物，眉眼生动贴合角色气质"
    else:
        costume = f"古风三国武将{costume_base}，呈现「{item['name']}」{title}风范".strip()
        headwear = "古风束发战冠或战盔发带（不保留女仆发箍，保留鲸鱼娘蓝发、呆毛与鲸鱼耳鳍）"
        pose = "昂扬持械或谋士挥袖立姿，小短手自然展现原武将英气与威严神态"
    return {"costume": costume, "headwear": headwear, "pose": pose, "bg": bg_base}


def extract_spec_via_gemini(api_key: str, item: dict, ref_path: Path) -> dict[str, str]:
    with Image.open(ref_path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((512, 512), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=82)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    instruction = (
        f"观察这张三国杀武将「{item['name']}」({item['form_id']}，{item['label']})立绘原画，"
        "提炼用于 Q 版鲸鱼娘 COS 重绘的 4 个极简精准中文视觉字段，返回严格 JSON 对象："
        '{"costume":"服装甲胄配色层次与手持武器","headwear":"头冠发饰发带特点(保留蓝发与鲸鱼耳鳍)","pose":"姿态动作手势朝向与神态气质","bg":"背景场景光影与色调"}。'
        "每个字段 25~65 个汉字，忠实于画面实际可见细节，不编造无关人物，不输出 Markdown 代码块。"
    )
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": instruction},
                    {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "maxOutputTokens": 400,
        },
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{API_MODEL}:generateContent?key={api_key}"
    body = json.dumps(payload).encode("utf-8")
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            text = re.sub(r"^```json\s*|\s*```$", "", text).strip()
            parsed = json.loads(text)
            if all(isinstance(parsed.get(k), str) and parsed[k].strip() for k in ("costume", "headwear", "pose", "bg")):
                return {k: parsed[k].strip() for k in ("costume", "headwear", "pose", "bg")}
            raise ValueError("Incomplete JSON fields from Gemini vision")
        except urllib.error.HTTPError as exc:
            last_err = RuntimeError(f"HTTP {exc.code}")
            if exc.code in (400, 401, 403):
                raise last_err from exc
            wait_s = (8 * (attempt + 1)) if exc.code == 429 else (3 * (attempt + 1))
            time.sleep(wait_s)
        except Exception as exc:
            last_err = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Gemini vision failed for {item['form_id']}: {last_err}")


def render_prompt(item: dict, spec: dict[str, str], force_single_ref: bool = False) -> str:
    is_pair = item["form_id"] == "guanzhang"
    is_single_ref = force_single_ref or item.get("ref_mode") == "single"
    count_note = "（本张需同框画出左右两只 Q 版鲸鱼娘，两只都必须严格保持 2 头身超大圆头团子比例）" if is_pair else ""
    en_subject = (
        "two super-deformed 2-head-tall Nendoroid / mochi-dango chibi characters side by side"
        if is_pair
        else "super-deformed 2-head-tall Nendoroid / mochi-dango chibi character"
    )
    if is_single_ref:
        return "\n".join([
            f"请直接生成一张 3:4 竖版完整 Q 版大头武将立绘插画（单张完整图，不要三视图，不要拼图，不要文字、卡牌边框或 UI 水印）{count_note}。",
            f"核心任务：参照《三国杀：一将成名》×《猪猪侠》联动变身武将图鉴的造皮方法，以参考图1「DeepSeek 鲸鱼娘」为唯一 Q 版大头团子本体，为三国杀武将「{item['name']}」{item['label']}（{item['form_id']}）创作高还原古风 COS 立绘——把人物体态彻底 Q 版成 2 头身大头娃娃，饱满构图铺满画面。",
            "【强锁定 2 头身大头团子比例】：严格保持参考图1的「2 头身超大头团子 / 粘土人偶」Q 版体态：头部圆润饱满，脸颊呈宽圆弧形；整个头部（含头发）占角色渲染高度的 50%～60%，头部宽度明显比双肩宽出许多，几乎没有脖子，严禁画成写实成年身材或 3 头身以上少女比例。",
            "【保留鲸鱼娘本体，彻底去掉女仆发箍与女仆裙】：完整保留参考图1的大圆深蓝闪亮眼睛、柔和精致五官、蓝至浅青渐变长发、头顶呆毛、左右两侧带小蓝蝴蝶结与小小白色蕾丝边的鲸鱼耳鳍，以及蓝色鲸鱼尾；采用参考图1清晰的二次元 Q 版赛璐璐线稿与饱满上色。绝不要保留女仆围裙裙装，也绝不要保留头顶白色荷叶边女仆发箍。",
            f"【古风服饰与头饰细节】：按 2 头身比例精致微缩穿戴：{spec['costume']}；{spec['headwear']}。",
            f"【动作与人物气质】：{spec['pose']}。",
            f"【满幅背景与构图规范】：用「{spec['bg']}」完整铺满整张 3:4 竖版背景与光影氛围（不留大片空白白底），角色居中饱满。",
            f"Proportion & style lock: {en_subject}, oversized round chubby head taking 50%-60% of rendered character height and wider than shoulders, low-set large sparkling deep-blue eyes, stubby arms; remove maid dress and white ruffled maid headband completely; full painted Three Kingdoms atmospheric background, clean cel-shaded chibi anime art, zero adult proportions, no text or frame.",
        ])
    return "\n".join([
        f"请直接生成一张 3:4 竖版完整 Q 版大头武将立绘插画（单张完整图，不要三视图，不要拼图，不要文字、卡牌边框或 UI 水印）{count_note}。",
        f"核心任务：参照《三国杀：一将成名》×《猪猪侠》联动变身武将图鉴的造皮方法，以参考图1「DeepSeek 鲸鱼娘」为唯一 Q 版大头团子本体，高还原 COS 参考图2三国杀武将「{item['name']}」{item['label']}（{item['form_id']}）——保留原立绘的景别透视、服装甲胄、标志武器、手势动作与满幅战场光影，把人物体态彻底 Q 版成 2 头身大头娃娃（不刻意搞怪或“反差萌”）。",
        "【强锁定 2 头身大头团子比例与卡牌充实景别】：",
        "1. 严格保持参考图1的「2 头身超大头团子 / 粘土人偶」Q 版体态：头部圆润饱满，脸颊呈宽圆弧形；整个头部（含头发）占角色渲染高度的 50%～60%，头部宽度明显比双肩宽出许多，真正做到“头比身体更大更宽”。",
        "2. 几乎没有脖子，躯干与四肢浓缩成矮墩墩的 Q 版小短身与小短手小短腿，但景别直接对齐参考图2与三国杀联动变身卡面（该坐姿、半身特写或前伸手透视就按原图景别饱满占满画面，绝不把人物缩小丢在空洞白底中央）。",
        "3. 严禁继承参考图2的写实成年人骨架、宽厚成人肩膀/手臂/手掌、尖窄V字小脸、细腰、大长腿或 3 头身以上的身材——绝不要画成“Q版大头接成人身体”。",
        "【保留鲸鱼娘本体，彻底去掉女仆发箍、女仆裙、胡须与原画发色】：完整保留参考图1的大圆深蓝闪亮眼睛、清秀光滑无须面容、100% 纯正蓝至浅青渐变长发（绝不混入参考图2的棕发/黑发/白发，绝不画任何胡须/八字胡/长须）、头顶呆毛、左右两侧带小蓝蝴蝶结与小小白色蕾丝边的鲸鱼耳鳍，以及蓝色鲸鱼尾；采用参考图1清晰的二次元 Q 版赛璐璐线稿与饱满上色。绝不要保留女仆围裙裙装，也绝不要保留头顶那一整圈白色荷叶边女仆发箍（仅耳鳍根部保留小蝴蝶结装饰）。",
        f"【高还原复刻参考图2的服饰、头饰与武装细节】：仔细对照参考图2并按 2 头身比例等比微缩穿戴，保留全部标志护肩、胸甲/战纹、腰扣、披风与头冠发饰：{spec['costume']}；{spec['headwear']}。",
        f"【高还原复刻参考图2的武器动作与人物气质】：用 2 头身小短手与原版透视精准还原参考图2的握持兵器形制、左右手分工、朝向角度与原本神态（按原武将原本的威严、肃穆、英气或温婉气质自然刻画眉眼与嘴型，绝不要画成无故委屈瘪嘴或刻意卖萌表情）：{spec['pose']}。",
        f"【满幅背景与构图规范】：用「{spec['bg']}」完整铺满整张 3:4 竖版背景与光影氛围（不留大片空白白底），让角色大头、头冠、武器与动作张力紧实居中。",
        f"Proportion & style lock: {en_subject} (Piggy-Hero x Three Kingdoms transformation card skin proportions), oversized round chubby head taking 50%-60% of rendered character height and MUCH wider than narrow tiny shoulders, stubby short chibi arms and small mitten-like chibi hands (NEVER paste a chibi head onto an adult male torso or adult hands), low-set large sparkling deep-blue eyes, ZERO beard/ZERO moustache (clean smooth cute face), strictly 100% blue-to-cyan gradient hair (NEVER mix reference brown/black/white hair); remove maid dress and remove the top white ruffled maid headband completely; recreate Reference 2's exact camera crop, pose, perspective, weapon shapes, armor details, expression aura, and full painted atmospheric background (no empty white background void) in clean cel-shaded chibi anime art, zero adult or tall proportions.",
    ])


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", help="Only process items in this batch ID")
    parser.add_argument("--ids", nargs="*", help="Only process specific form_ids")
    parser.add_argument("--limit", type=int, default=0, help="Max new specs to extract (0 = unlimited)")
    parser.add_argument("--workers", type=int, default=4, help="Concurrent Gemini Flash text extraction threads")
    parser.add_argument("--offline-fallback", action="store_true", help="Skip Gemini API and synthesize offline specs")
    parser.add_argument("--overwrite", action="store_true", help="Re-extract even if already in visual-specs.json")
    parser.add_argument(
        "--single-ref-ids",
        nargs="*",
        help="Force single-ref prompt mode (Whale Girl ref1 only, omitting adult ref2) for these form_ids",
    )
    args = parser.parse_args()

    queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8-sig"))
    specs = json.loads(SPECS_PATH.read_text(encoding="utf-8-sig")) if SPECS_PATH.exists() else {}
    PROMPTS_DIR.mkdir(parents=True, exist_ok=True)

    id_filter = set(args.ids or [])
    selected = []
    for item in queue["items"]:
        if item.get("shared_from"):
            continue
        if id_filter and item["form_id"] not in id_filter:
            continue
        if args.batch and item.get("batch") != args.batch:
            continue
        selected.append(item)

    api_key = "" if args.offline_fallback else os.environ.get("GEMINI_API_KEY", "").strip()
    need_extract = [it for it in selected if args.overwrite or it["form_id"] not in specs]
    if args.limit > 0:
        need_extract = need_extract[: args.limit]

    extracted = 0
    offline_used = 0
    errors = []

    def worker(it: dict) -> tuple[str, dict[str, str], str]:
        fid = it["form_id"]
        ref_path = resolve_ref_path(ROOT, it)
        if it.get("ref_mode") == "single" or not ref_path or not api_key:
            return fid, make_offline_spec(it), "offline"
        return fid, extract_spec_via_gemini(api_key, it, ref_path), "gemini"

    if need_extract:
        with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            futures = {pool.submit(worker, it): it for it in need_extract}
            for fut in as_completed(futures):
                it = futures[fut]
                try:
                    fid, spec, mode = fut.result()
                    specs[fid] = spec
                    extracted += 1
                    if mode == "offline":
                        offline_used += 1
                    if extracted % 10 == 0:
                        save_json(SPECS_PATH, specs)
                except Exception as exc:
                    errors.append({"form_id": it["form_id"], "error": str(exc)})
        save_json(SPECS_PATH, specs)

    single_ref_ids = set(args.single_ref_ids or [])
    prompts_written = 0
    for it in selected:
        fid = it["form_id"]
        if fid in specs:
            text = render_prompt(it, specs[fid], force_single_ref=(fid in single_ref_ids))
            (PROMPTS_DIR / f"{fid}.txt").write_text(text + "\n", encoding="utf-8")
            prompts_written += 1

    print(
        json.dumps(
            {
                "selected": len(selected),
                "extracted": extracted,
                "offline_used": offline_used,
                "prompts_written": prompts_written,
                "total_specs": len(specs),
                "errors": errors,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
