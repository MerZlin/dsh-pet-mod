"""Strictly single-threaded resumable Google Flow (gflow) batch runner for Whale COS skins."""
from __future__ import annotations

import argparse
import json
import random
import re
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageOps

import generate_visual_specs as spec_mod

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "artifacts/whale-cos"
QUEUE_PATH = WORK / "queue.json"
PROMPTS_DIR = WORK / "prompts-detailed"
INBOX_DIR = WORK / "raw-inbox"
REJECTED_DIR = WORK / "rejected"
STATE_PATH = WORK / "gflow-state.json"
LOG_PATH = WORK / "gflow-run.jsonl"
WHALE_REF = WORK / "references/whale-reference.png"
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")
AUTH_OR_BOT_RE = re.compile(
    r"not signed in|gflow auth login|captcha|recaptcha|403|unauthorized|challenge|session expired",
    re.IGNORECASE,
)


def save_json(path: Path, value: dict) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def append_log(entry: dict) -> None:
    with LOG_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + "\n")


def _extract_json(text: str) -> dict | None:
    text = text.strip()
    if not text:
        return None
    try:
        return json.loads(text)
    except Exception:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except Exception:
            return None
    return None


def run_cmd(cmd: list[str], timeout: int = 300) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)


def get_credits(profile: str) -> dict:
    proc = run_cmd(["gflow", "credits", "user", "--profile", profile, "--json"], timeout=120)
    data = _extract_json(proc.stdout) or {}
    if proc.returncode != 0 or not data.get("authenticated"):
        raise RuntimeError(f"gflow credits check failed (rc={proc.returncode}): {proc.stdout.strip()} {proc.stderr.strip()}")
    return data


def upload_whale_ref(profile: str, project_id: str | None, project_title: str) -> dict:
    if not WHALE_REF.is_file():
        raise FileNotFoundError(f"Missing whale identity reference: {WHALE_REF}")
    cmd = ["gflow", "image", "upload", str(WHALE_REF), "--profile", profile, "--json"]
    if project_id:
        cmd.extend(["--project", project_id])
    proc = run_cmd(cmd, timeout=240)
    combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
    if proc.returncode != 0:
        if AUTH_OR_BOT_RE.search(combined):
            raise PermissionError(f"Auth/bot check during upload: {combined.strip()}")
        raise RuntimeError(f"gflow upload failed (rc={proc.returncode}): {combined.strip()}")
    parsed = _extract_json(proc.stdout) or {}
    project_id = parsed.get("project_id") or parsed.get("projectId") or parsed.get("project") or project_id
    media_id = (
        parsed.get("media_id")
        or parsed.get("mediaId")
        or parsed.get("media_name")
        or parsed.get("id")
        or parsed.get("uuid")
    )
    if not project_id or not media_id:
        raise RuntimeError(f"Unable to parse project_id/media_id from gflow upload output: {parsed}")
    state = {
        "profile": profile,
        "project_title": project_title,
        "project_id": str(project_id),
        "whale_media_id": str(media_id),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    save_json(STATE_PATH, state)
    return state


def ensure_state(profile: str, project_title: str, explicit_project: str | None = None) -> dict:
    state = json.loads(STATE_PATH.read_text(encoding="utf-8")) if STATE_PATH.exists() else {}
    if state.get("profile") == profile and state.get("project_id") and state.get("whale_media_id"):
        return state
    project_id = explicit_project or state.get("project_id")
    if not project_id:
        p_proc = run_cmd(["gflow", "project", "list", "--profile", profile, "--json"], timeout=120)
        p_data = _extract_json(p_proc.stdout) or {}
        projects = p_data.get("projects") or []
        if projects and projects[0].get("project_id"):
            project_id = str(projects[0]["project_id"])
    return upload_whale_ref(profile, project_id, project_title)


def find_existing_inbox(form_id: str) -> Path | None:
    for ext in IMAGE_EXTS:
        p = INBOX_DIR / f"{form_id}{ext}"
        if p.is_file():
            return p
    return None


def parse_jitter(spec: str) -> tuple[float, float]:
    if "-" in spec:
        a, b = spec.split("-", 1)
        return float(a), float(b)
    v = float(spec)
    return 0.0, v


def generate_one(
    item: dict,
    state: dict,
    model: str,
    profile: str,
    force_single_ref: bool = False,
) -> dict:
    fid = item["form_id"]
    prompt_path = PROMPTS_DIR / f"{fid}.txt"
    if not prompt_path.is_file():
        raise FileNotFoundError(f"Missing prompt file {prompt_path}; run generate_visual_specs.py first")
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    out_file = INBOX_DIR / f"{fid}.png"
    cmd = [
        "gflow",
        "image",
        "generate",
        prompt,
        "--provider",
        "flow",
        "--model",
        model,
        "--aspect",
        "3:4",
        "--project",
        state["project_id"],
        "--profile",
        profile,
        "--ref",
        state["whale_media_id"],
        "--out-file",
        str(out_file),
        "--json",
    ]
    if not force_single_ref and item.get("ref_mode") != "single":
        ref2 = spec_mod.resolve_ref_path(ROOT, item)
        if not ref2:
            raise FileNotFoundError(f"Missing Reference 2 portrait for {fid}")
        cmd.extend(["--ref", str(ref2.resolve())])

    t0 = time.monotonic()
    proc = run_cmd(cmd, timeout=360)
    combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
    if proc.returncode == 32 or "reference-not-found" in combined:
        new_state = upload_whale_ref(profile, state["project_id"], state.get("project_title", "feiyu-whale-skins"))
        state.update(new_state)
        ref_idx = cmd.index("--ref") + 1
        cmd[ref_idx] = state["whale_media_id"]
        proc = run_cmd(cmd, timeout=360)
        combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
    elapsed = round(time.monotonic() - t0, 2)
    if proc.returncode != 0:
        if AUTH_OR_BOT_RE.search(combined):
            raise PermissionError(f"Auth/bot check on {fid}: {combined.strip()[:500]}")
        raise RuntimeError(f"gflow generate failed on {fid} (rc={proc.returncode}): {combined.strip()[:500]}")
    actual_file = out_file if out_file.is_file() else find_existing_inbox(fid)
    if not actual_file:
        parsed = _extract_json(proc.stdout) or {}
        img0 = (parsed.get("images") or [{}])[0] if isinstance(parsed.get("images"), list) else {}
        alt = parsed.get("path") or parsed.get("file") or parsed.get("out_file") or img0.get("path") or img0.get("file") or img0.get("local_path")
        if alt and Path(alt).is_file():
            actual_file = INBOX_DIR / f"{fid}{Path(alt).suffix.lower() or '.png'}"
            shutil.copyfile(alt, actual_file)
        else:
            raise RuntimeError(f"gflow exited 0 but output file missing for {fid}: {proc.stdout.strip()[:400]}")
    with Image.open(actual_file) as im:
        im = ImageOps.exif_transpose(im)
        w, h = im.size
    if w < 700 or h < 932:
        rej = REJECTED_DIR / fid
        rej.mkdir(parents=True, exist_ok=True)
        shutil.move(str(actual_file), str(rej / f"{fid}-small-{w}x{h}{actual_file.suffix.lower()}"))
        raise ValueError(f"Generated image too small ({w}x{h} < 700x932) for {fid}")
    return {"form_id": fid, "file": str(actual_file), "width": w, "height": h, "elapsed_s": elapsed}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default="eagermerlin0")
    parser.add_argument("--model", default="nano2")
    parser.add_argument("--batch", help="Batch ID from queue.json")
    parser.add_argument("--ids", nargs="*", help="Explicit form_ids to generate")
    parser.add_argument("--calibration", action="store_true", help="Run 2-image calibration gate (dc_sb_lusu_shadow + caocao)")
    parser.add_argument("--limit", type=int, default=0, help="Max items to generate in this run")
    parser.add_argument("--min-credits", type=int, default=50, help="Halt if remaining credits drop below this floor")
    parser.add_argument("--jitter", default="3-8", help="Sleep range MIN-MAX seconds between single-threaded requests")
    parser.add_argument(
        "--single-ref-ids",
        nargs="*",
        help="Skip Reference 2 portrait for these form_ids to avoid adult-body silhouette pull",
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8-sig"))
    items = queue["items"]
    if args.calibration:
        target_ids = ["dc_sb_lusu_shadow", "caocao"]
        by_id = {it["form_id"]: it for it in items}
        selected = [by_id[fid] for fid in target_ids if fid in by_id]
    else:
        id_filter = set(args.ids or [])
        selected = [
            it
            for it in items
            if it.get("status") != "approved"
            and not it.get("shared_from")
            and (not id_filter or it["form_id"] in id_filter)
            and (not args.batch or it.get("batch") == args.batch)
        ]

    todo = [it for it in selected if not find_existing_inbox(it["form_id"])]
    if args.limit > 0:
        todo = todo[: args.limit]

    if args.dry_run:
        print(json.dumps({"selected": len(selected), "already_in_inbox": len(selected) - len(todo), "todo": [it["form_id"] for it in todo]}, ensure_ascii=False, indent=2))
        return

    credits_before_info = get_credits(args.profile)
    credits_before = credits_before_info.get("credits")
    if isinstance(credits_before, (int, float)) and credits_before < args.min_credits:
        print(json.dumps({"halted": True, "halt_reason": "low_credits", "credits": credits_before}, ensure_ascii=False))
        raise SystemExit(4)

    state = ensure_state(args.profile, "feiyu-whale-skins")
    j_min, j_max = parse_jitter(args.jitter)
    generated = []
    errors = []
    consecutive_failures = 0
    halt_reason = None

    single_ref_ids = set(args.single_ref_ids or [])
    for idx, item in enumerate(todo):
        try:
            res = generate_one(
                item,
                state,
                args.model,
                args.profile,
                force_single_ref=(item["form_id"] in single_ref_ids),
            )
            generated.append(res)
            consecutive_failures = 0
            append_log({"ts": datetime.now(timezone.utc).isoformat(), "ok": True, "model": args.model, **res})
        except PermissionError as exc:
            halt_reason = "auth_or_bot_check"
            errors.append({"form_id": item["form_id"], "error": str(exc)})
            append_log({"ts": datetime.now(timezone.utc).isoformat(), "ok": False, "halt": halt_reason, "form_id": item["form_id"], "error": str(exc)})
            break
        except Exception as exc:
            consecutive_failures += 1
            errors.append({"form_id": item["form_id"], "error": str(exc)})
            append_log({"ts": datetime.now(timezone.utc).isoformat(), "ok": False, "form_id": item["form_id"], "error": str(exc)})
            if consecutive_failures >= 3:
                halt_reason = "consecutive_failures"
                break
        if idx + 1 < len(todo):
            if (idx + 1) % 10 == 0:
                cur_credits = get_credits(args.profile).get("credits")
                if isinstance(cur_credits, (int, float)) and cur_credits < args.min_credits:
                    halt_reason = "low_credits"
                    break
            pause = random.uniform(j_min, j_max)
            if pause > 0:
                time.sleep(pause)

    credits_after_info = get_credits(args.profile)
    credits_after = credits_after_info.get("credits")
    spent = (credits_before - credits_after) if isinstance(credits_before, (int, float)) and isinstance(credits_after, (int, float)) else None
    cost_per_image = (spent / len(generated)) if (spent is not None and generated) else None
    remaining_forms = sum(1 for it in items if it.get("status") != "approved" and not it.get("shared_from")) - len(generated)
    projected_total = (cost_per_image * remaining_forms) if cost_per_image is not None else None
    budget_sufficient = (projected_total <= credits_after) if (projected_total is not None and isinstance(credits_after, (int, float))) else None

    summary = {
        "calibration": args.calibration,
        "model": args.model,
        "generated_count": len(generated),
        "error_count": len(errors),
        "halt_reason": halt_reason,
        "credits_before": credits_before,
        "credits_after": credits_after,
        "spent": spent,
        "cost_per_image": round(cost_per_image, 3) if cost_per_image is not None else None,
        "remaining_forms": max(0, remaining_forms),
        "projected_total_credits": round(projected_total, 1) if projected_total is not None else None,
        "budget_sufficient": budget_sufficient,
        "outputs": generated,
        "errors": errors,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if halt_reason == "auth_or_bot_check":
        raise SystemExit(3)
    if halt_reason or errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
