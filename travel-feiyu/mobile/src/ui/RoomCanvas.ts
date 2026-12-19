import {
  FurnitureSlot,
  TravelCatalog,
  bagItemById,
  furnitureById,
  resolveAssetUrl,
  visitorById,
} from "../engine/catalog";
import {
  CLOVER_PLANTER_POSITIONS,
  HomeState,
  ROOM_SLOT_LAYOUT,
  RoomPetAgent,
  VISITOR_ANCHOR,
  WALL_FRAME_RECT,
} from "../engine/homeEngine";
import { Postcard } from "../engine/travelEngine";

interface SpriteClipMeta {
  id: string;
  category: string;
  keyword: string;
  file: string;
  cols: number;
  rows: number;
  frames: number;
  frameW: number;
  frameH: number;
  fps: number;
}

interface FloatingParticle {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  ttl: number;
}

export interface RoomCanvasCallbacks {
  onHarvestSlots: (slots: number[]) => void;
  onTapVisitor: () => void;
  onTapWallFrame: () => void;
  onTapSlotDecorate: (slot: FurnitureSlot) => void;
  onPetPoke: () => void;
}

export class RoomCanvasController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cat: TravelCatalog;
  private cb: RoomCanvasCallbacks;
  private agent = new RoomPetAgent();

  private home!: HomeState;
  private postcards: Postcard[] = [];
  private isTraveling = false;
  private dark = false;
  private night = false;
  private decorateMode = false;

  private images = new Map<string, HTMLImageElement>();
  private clips: SpriteClipMeta[] = [];
  private currentClip: SpriteClipMeta | null = null;
  private clipFrame = 0;
  private clipAccum = 0;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private active = false;

  private particles: FloatingParticle[] = [];
  private hitClovers: Array<{ slot: number; x: number; y: number; r: number }> = [];
  private hitSlots = new Map<FurnitureSlot, { x: number; y: number; w: number; h: number }>();
  private hitPet: { x: number; y: number; w: number; h: number } | null = null;
  private hitVisitor: { x: number; y: number; w: number; h: number } | null = null;
  private hitWall: { x: number; y: number; w: number; h: number } | null = null;
  private draggingClovers = false;
  private sweptSlots = new Set<number>();

  constructor(canvas: HTMLCanvasElement, cat: TravelCatalog, cb: RoomCanvasCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;
    this.cat = cat;
    this.cb = cb;

    this.loadSpriteManifest();
    this.bindPointerEvents();
  }

  private async loadSpriteManifest(): Promise<void> {
    try {
      const res = await fetch("./assets/sprites/manifest.json");
      if (!res.ok) return;
      const data = (await res.json()) as { clips?: SpriteClipMeta[] };
      this.clips = Array.isArray(data.clips) ? data.clips : [];
      this.selectClip(["待机呼吸"], "idle");
    } catch {
      this.clips = [];
    }
  }

  private getImage(url: string): HTMLImageElement | null {
    if (!url) return null;
    const existing = this.images.get(url);
    if (existing) {
      return existing.complete && existing.naturalWidth > 0 ? existing : null;
    }
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    this.images.set(url, img);
    return null;
  }

  private selectClip(keywords: string[], fallbackCategory: string): void {
    if (!this.clips.length) return;
    let found: SpriteClipMeta | undefined;
    for (const kw of keywords) {
      found = this.clips.find((c) => c.keyword.includes(kw) || kw.includes(c.keyword));
      if (found) break;
    }
    if (!found) {
      found =
        this.clips.find((c) => c.category === fallbackCategory) ||
        this.clips.find((c) => c.category === "idle") ||
        this.clips[0];
    }
    if (found && found.id !== this.currentClip?.id) {
      this.currentClip = found;
      this.clipFrame = 0;
      this.clipAccum = 0;
    }
  }

  syncState(opts: {
    home: HomeState;
    postcards: Postcard[];
    isTraveling: boolean;
    dark: boolean;
    night: boolean;
    decorateMode: boolean;
  }): void {
    this.home = opts.home;
    this.postcards = opts.postcards;
    this.isTraveling = opts.isTraveling;
    this.dark = opts.dark;
    this.night = opts.night;
    this.decorateMode = opts.decorateMode;
  }

  spawnParticlesAtSlot(slotIdx: number, text: string, color: string): void {
    if (slotIdx < 0 || slotIdx >= CLOVER_PLANTER_POSITIONS.length) return;
    const [nx, ny] = CLOVER_PLANTER_POSITIONS[slotIdx];
    this.particles.push({ x: nx, y: ny - 0.02, text, color, age: 0, ttl: 1.15 });
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.lastTs = performance.now();
    const loop = (now: number) => {
      if (!this.active) return;
      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.tick(dt);
      this.paint();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    if (!this.isTraveling && this.home) {
      this.agent.step(dt, this.cat, this.home);
      this.selectClip(this.agent.animKeywords, this.agent.animCategory);
    }
    if (this.currentClip) {
      this.clipAccum += dt;
      const frameDur = 1 / Math.max(6, this.currentClip.fps || 10);
      while (this.clipAccum >= frameDur) {
        this.clipAccum -= frameDur;
        this.clipFrame = (this.clipFrame + 1) % this.currentClip.frames;
      }
    }
    for (const p of this.particles) {
      p.age += dt;
      p.y -= dt * 0.045;
    }
    this.particles = this.particles.filter((p) => p.age < p.ttl);
  }

  private bindPointerEvents(): void {
    const toLocal = (ev: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    };

    const trySweepClover = (px: number, py: number) => {
      const newly: number[] = [];
      for (const h of this.hitClovers) {
        if (!this.sweptSlots.has(h.slot) && Math.hypot(px - h.x, py - h.y) <= h.r + 12) {
          this.sweptSlots.add(h.slot);
          newly.push(h.slot);
        }
      }
      if (newly.length) {
        this.cb.onHarvestSlots(newly);
      }
    };

    this.canvas.addEventListener("pointerdown", (ev) => {
      const { x, y } = toLocal(ev);
      this.sweptSlots.clear();
      // 1. Check clover harvest first (tap or drag sweep)
      for (const h of this.hitClovers) {
        if (Math.hypot(x - h.x, y - h.y) <= h.r + 12) {
          this.draggingClovers = true;
          this.canvas.setPointerCapture(ev.pointerId);
          trySweepClover(x, y);
          return;
        }
      }

      // 2. Decorate mode slot hotspot
      if (this.decorateMode) {
        for (const [slot, r] of this.hitSlots.entries()) {
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
            this.cb.onTapSlotDecorate(slot);
            return;
          }
        }
        return;
      }

      // 3. Visitor tap
      if (
        this.hitVisitor &&
        x >= this.hitVisitor.x &&
        x <= this.hitVisitor.x + this.hitVisitor.w &&
        y >= this.hitVisitor.y &&
        y <= this.hitVisitor.y + this.hitVisitor.h
      ) {
        this.cb.onTapVisitor();
        return;
      }

      // 4. Pet poke
      if (
        !this.isTraveling &&
        this.hitPet &&
        x >= this.hitPet.x &&
        x <= this.hitPet.x + this.hitPet.w &&
        y >= this.hitPet.y &&
        y <= this.hitPet.y + this.hitPet.h
      ) {
        this.agent.poke();
        this.selectClip(this.agent.animKeywords, "click");
        this.cb.onPetPoke();
        return;
      }

      // 5. Wall frame
      if (
        this.hitWall &&
        x >= this.hitWall.x &&
        x <= this.hitWall.x + this.hitWall.w &&
        y >= this.hitWall.y &&
        y <= this.hitWall.y + this.hitWall.h
      ) {
        this.cb.onTapWallFrame();
        return;
      }

      // 6. Placed furniture interaction
      if (!this.isTraveling && this.home) {
        for (const [slot, r] of this.hitSlots.entries()) {
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
            this.agent.interactWithSlot(slot, this.cat, this.home);
            this.selectClip(this.agent.animKeywords, "random");
            return;
          }
        }
      }
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      if (!this.draggingClovers) return;
      const { x, y } = toLocal(ev);
      trySweepClover(x, y);
    });

    const endDrag = () => {
      this.draggingClovers = false;
      this.sweptSlots.clear();
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);
  }

  private paint(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(240, Math.floor(rect.width));
    const cssH = Math.max(150, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    // 1. Backdrop
    const bgUrl = resolveAssetUrl(
      this.night ? "images/room/room_night.webp" : "images/room/room_day.webp"
    );
    const bgImg = this.getImage(bgUrl);
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, cssW, cssH);
    } else {
      ctx.fillStyle = this.night ? "#2a2736" : "#efe5d2";
      ctx.fillRect(0, 0, cssW, cssH);
    }

    if (!this.home) {
      ctx.restore();
      return;
    }

    this.hitClovers = [];
    this.hitSlots.clear();
    this.hitPet = null;
    this.hitVisitor = null;

    // 2. Wall frame
    this.paintWallFrame(ctx, cssW, cssH);

    // 3. Back furniture slots
    const placed = this.home.placed_furniture || {};
    const backSlots: FurnitureSlot[] = [
      "window_sill",
      "bed_nook",
      "corner_decor",
      "table_food",
      "desk_corner",
    ];
    for (const s of backSlots) {
      this.paintFurnitureSlot(ctx, cssW, cssH, s, placed[s] || "");
    }

    // 3b. Tabletop bento real food sprite
    if (this.home.table_bento?.enabled) {
      this.paintTableBento(ctx, cssW, cssH);
    }

    // 4. Clovers
    this.paintClovers(ctx, cssW, cssH);

    // 5. Depth-sorted pet + rug_toy
    const rugId = placed.rug_toy || "";
    const rugY = ROOM_SLOT_LAYOUT.rug_toy.ny;
    if (!this.isTraveling && this.agent.y < rugY) {
      this.paintPet(ctx, cssW, cssH);
      this.paintFurnitureSlot(ctx, cssW, cssH, "rug_toy", rugId);
    } else {
      this.paintFurnitureSlot(ctx, cssW, cssH, "rug_toy", rugId);
      this.paintPet(ctx, cssW, cssH);
    }

    // 6. Visitor
    this.paintVisitor(ctx, cssW, cssH);

    // 7. Decorate hotspots
    if (this.decorateMode) {
      this.paintDecorateHotspots(ctx, cssW, cssH);
    }

    // 8. Floating harvest particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.age / p.ttl);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x * cssW, p.y * cssH);
      ctx.restore();
    }

    ctx.restore();
  }

  private paintWallFrame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const [x1, y1, x2, y2] = WALL_FRAME_RECT;
    const rx = x1 * w;
    const ry = y1 * h;
    const rw = (x2 - x1) * w;
    const rh = (y2 - y1) * h;
    this.hitWall = { x: rx, y: ry, w: rw, h: rh };
    this.hitSlots.set("wall_frame", this.hitWall);

    const isGold = this.home.placed_furniture.wall_frame === "frame_gold_gallery";
    ctx.save();
    ctx.fillStyle = isGold ? "#c89d3c" : "#8b6343";
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 6);
    ctx.fill();

    const inner = { x: rx + 4, y: ry + 4, w: rw - 8, h: rh - 8 };
    ctx.fillStyle = this.night ? "#2d2a3a" : "#f7f2e8";
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);

    const hung =
      this.postcards.find((p) => p.id === this.home.wall_postcard_id) ||
      this.postcards.find((p) => p.favorite) ||
      this.postcards[0];
    const img = hung ? this.getImage(resolveAssetUrl(hung.image_rel)) : null;
    if (img) {
      ctx.drawImage(img, inner.x, inner.y, inner.w, inner.h);
    } else {
      ctx.fillStyle = this.night ? "#c2bcce" : "#7c6b58";
      ctx.font = "10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("明信片墙", inner.x + inner.w / 2, inner.y + inner.h / 2);
    }
    ctx.restore();
  }

  private paintFurnitureSlot(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    slot: FurnitureSlot,
    itemId: string
  ): void {
    const layout = ROOM_SLOT_LAYOUT[slot];
    const cx = layout.nx * w;
    const by = layout.ny * h;
    const th = Math.max(22, layout.hr * h);
    const item = itemId ? furnitureById(this.cat, itemId) : undefined;
    if (!item || !item.image_rel) {
      this.hitSlots.set(slot, { x: cx - th * 0.5, y: by - th, w: th, h: th });
      return;
    }
    const img = this.getImage(resolveAssetUrl(item.image_rel));
    if (!img) {
      this.hitSlots.set(slot, { x: cx - th * 0.5, y: by - th, w: th, h: th });
      return;
    }
    const tw = Math.max(18, th * (img.naturalWidth / Math.max(1, img.naturalHeight)));
    const x = cx - tw / 2;
    const y = by - th;

    ctx.save();
    ctx.fillStyle = "rgba(46, 30, 16, 0.16)";
    ctx.beginPath();
    ctx.ellipse(cx, by - th * 0.04, tw * 0.38, th * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(img, x, y, tw, th);
    ctx.restore();
    this.hitSlots.set(slot, { x: x - 4, y: y - 4, w: tw + 8, h: th + 8 });
  }

  private paintTableBento(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const snack = bagItemById(this.cat, this.home.table_bento.snack_id);
    const img = snack?.image_rel ? this.getImage(resolveAssetUrl(snack.image_rel)) : null;
    if (img) {
      const bx = 0.282 * w;
      const by = 0.652 * h;
      const th = Math.max(20, 0.088 * h);
      const tw = Math.max(18, th * (img.naturalWidth / Math.max(1, img.naturalHeight)));
      ctx.save();
      ctx.fillStyle = "rgba(46, 30, 16, 0.18)";
      ctx.beginPath();
      ctx.ellipse(bx, by - th * 0.04, tw * 0.36, th * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, bx - tw / 2, by - th, tw, th);
      ctx.fillStyle = "rgba(232, 247, 240, 0.92)";
      ctx.strokeStyle = "#2d7c62";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - 20, by + 1, 40, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1f5c48";
      ctx.font = "bold 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("已留粮", bx, by + 8);
      ctx.restore();
      return;
    }

    const tx = 0.35 * w;
    const ty = 0.655 * h;
    ctx.save();
    ctx.fillStyle = "rgba(232, 247, 240, 0.92)";
    ctx.strokeStyle = "#2d7c62";
    ctx.beginPath();
    ctx.roundRect(tx - 34, ty - 8, 68, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1f5c48";
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("已留便当", tx, ty);
    ctx.restore();
  }

  private paintClovers(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const s of this.home.clover_patch) {
      if (!s.grown) continue;
      if (s.slot < 0 || s.slot >= CLOVER_PLANTER_POSITIONS.length) continue;
      const [nx, ny] = CLOVER_PLANTER_POSITIONS[s.slot];
      const cx = nx * w;
      const cy = ny * h;
      const sway = Math.sin(this.elapsed * 2.4 + s.slot * 0.7) * 1.4;
      const isFour = s.four_leaf;

      ctx.save();
      ctx.strokeStyle = isFour ? "#7c6a1f" : "#366c3a";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(cx + sway, cy - 3);
      ctx.stroke();

      const r = isFour ? 4.0 : 3.4;
      ctx.fillStyle = isFour ? "#f5c83b" : "#57b85e";
      ctx.strokeStyle = isFour ? "#9a6d10" : "#2a6631";
      ctx.lineWidth = 0.8;
      const angles = isFour ? [0, 90, 180, 270] : [210, 330, 90];
      for (const deg of angles) {
        const rad = (deg * Math.PI) / 180;
        const lx = cx + sway + Math.cos(rad) * r * 0.82;
        const ly = cy - 4 + Math.sin(rad) * r * 0.72;
        ctx.beginPath();
        ctx.ellipse(lx, ly, r, r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      this.hitClovers.push({ slot: s.slot, x: cx, y: cy - 2, r: 9 });
    }
  }

  private paintPet(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.isTraveling) {
      const bx = 0.54 * w;
      const by = 0.76 * h;
      ctx.save();
      ctx.fillStyle = this.dark ? "rgba(39,42,49,0.92)" : "rgba(255,250,240,0.94)";
      ctx.strokeStyle = "#b58b58";
      ctx.beginPath();
      ctx.roundRect(bx - 58, by - 18, 116, 36, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.dark ? "#eceef2" : "#4a3826";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("出门旅行中…", bx, by);
      ctx.restore();
      return;
    }

    const cx = this.agent.x * w;
    const by = this.agent.y * h;
    const ph = Math.max(58, h * 0.255);
    const pw = ph;

    // Ground shadow
    ctx.save();
    ctx.fillStyle = "rgba(38, 25, 14, 0.2)";
    ctx.beginPath();
    ctx.ellipse(cx, by - 2, pw * 0.28, ph * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    const clip = this.currentClip;
    const sheetImg = clip ? this.getImage(`./assets/sprites/${clip.file}`) : null;
    if (clip && sheetImg) {
      const fi = this.clipFrame % clip.frames;
      const col = fi % clip.cols;
      const row = Math.floor(fi / clip.cols);
      ctx.translate(cx, by - ph);
      if (!this.agent.facingLeft) { // 原图面朝左
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        sheetImg,
        col * clip.frameW,
        row * clip.frameH,
        clip.frameW,
        clip.frameH,
        -pw / 2,
        0,
        pw,
        ph
      );
    } else {
      const fb = this.getImage(resolveAssetUrl("images/room/visitors/other_fatfish.webp"));
      if (fb) {
        ctx.drawImage(fb, cx - pw * 0.42, by - ph * 0.85, pw * 0.84, ph * 0.85);
      }
    }
    ctx.restore();
    this.hitPet = { x: cx - pw * 0.36, y: by - ph * 0.92, w: pw * 0.72, h: ph * 0.92 };

    // Clamped dark-aware speech bubble (hidden in decorate mode)
    if (!this.decorateMode && this.agent.bubbleText) {
      this.paintBubble(ctx, w, cx, by - ph - 8, this.agent.bubbleText);
    }
  }

  private paintVisitor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const v = this.home.active_visitor;
    if (!v) return;
    const profile = visitorById(this.cat, v.friend_id);
    if (!profile) return;
    const img = this.getImage(resolveAssetUrl(profile.sprite_rel));
    const cx = VISITOR_ANCHOR[0] * w;
    const by = VISITOR_ANCHOR[1] * h;
    const vh = Math.max(46, h * 0.195);
    const bob = Math.sin(this.elapsed * 2.2) * 2.0;

    if (img) {
      const vw = Math.max(36, vh * (img.naturalWidth / Math.max(1, img.naturalHeight)));
      ctx.save();
      ctx.fillStyle = "rgba(42, 28, 16, 0.2)";
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, vw * 0.38, vh * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, cx - vw / 2, by - vh + bob, vw, vh);

      // Compact badge above visitor head
      const badgeText = v.fed ? "💕" : "💬";
      ctx.fillStyle = this.dark ? "rgba(43,47,56,0.92)" : "rgba(255,252,245,0.95)";
      ctx.strokeStyle = v.fed ? "#c4684b" : "#2d7c62";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx + vw * 0.34, by - vh + 10 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, cx + vw * 0.34, by - vh + 10 + bob);
      ctx.restore();
      this.hitVisitor = { x: cx - vw / 2 - 4, y: by - vh - 4, w: vw + 8, h: vh + 8 };
    }
  }

  private paintDecorateHotspots(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "#2d7c62";
    ctx.fillStyle = "rgba(45, 124, 98, 0.16)";
    ctx.lineWidth = 1.5;
    for (const [slot, r] of this.hitSlots.entries()) {
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#1f5c48";
      ctx.font = "bold 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(slot === "wall_frame" ? "墙画" : "点位", r.x + r.w / 2, Math.max(10, r.y + 10));
      ctx.setLineDash([4, 3]);
      ctx.fillStyle = "rgba(45, 124, 98, 0.16)";
    }
    ctx.restore();
  }

  private paintBubble(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    anchorX: number,
    bottomY: number,
    text: string
  ): void {
    ctx.save();
    ctx.font = "11px system-ui, sans-serif";
    const maxW = Math.min(220, canvasW - 24);
    const trimmed = text.length > 26 ? text.slice(0, 25) + "…" : text;
    const tw = Math.min(maxW - 18, ctx.measureText(trimmed).width);
    const bw = tw + 18;
    const bh = 26;
    const bx = Math.max(8, Math.min(canvasW - bw - 8, anchorX - bw / 2));
    const by = Math.max(8, bottomY - bh);

    ctx.fillStyle = this.dark ? "rgba(36, 40, 48, 0.94)" : "rgba(255, 252, 244, 0.96)";
    ctx.strokeStyle = this.dark ? "#545b6b" : "#d4c8b6";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.dark ? "#eceef2" : "#25231f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(trimmed, bx + bw / 2, by + bh / 2);
    ctx.restore();
  }
}
