import {
  BagItem,
  FurnitureSlot,
  TravelCatalog,
  bagItemById,
  furnitureById,
  lotteryFurnitureItems,
  starterFurnitureIds,
  titleById,
  visitorById,
} from "./catalog";

export const INITIAL_CLOVERS = 60;
export const INITIAL_TICKETS = 5;
export const CLOVER_SLOTS = 20;
export const CLOVER_INITIAL_GROWN = 12;
export const CLOVER_REGROW_MIN_SEC = 180;
export const CLOVER_REGROW_MAX_SEC = 420;
export const FOUR_LEAF_CHANCE = 0.08;
export const LOTTERY_COST = 5;
export const LOTTERY_GOLD_PITY = 8;

export interface SlotLayout {
  nx: number;
  ny: number;
  hr: number;
  layer: "back" | "front";
  px: number;
  py: number;
}

export const ROOM_SLOT_LAYOUT: Record<FurnitureSlot, SlotLayout> = {
  wall_frame: { nx: 0.605, ny: 0.39, hr: 0.19, layer: "back", px: 0.56, py: 0.8 },
  window_sill: { nx: 0.14, ny: 0.46, hr: 0.115, layer: "back", px: 0.47, py: 0.81 },
  bed_nook: { nx: 0.52, ny: 0.6, hr: 0.135, layer: "back", px: 0.52, py: 0.79 },
  corner_decor: { nx: 0.87, ny: 0.51, hr: 0.21, layer: "back", px: 0.62, py: 0.8 },
  table_food: { nx: 0.35, ny: 0.63, hr: 0.12, layer: "back", px: 0.46, py: 0.81 },
  desk_corner: { nx: 0.94, ny: 0.66, hr: 0.125, layer: "back", px: 0.62, py: 0.84 },
  rug_toy: { nx: 0.68, ny: 0.82, hr: 0.115, layer: "front", px: 0.56, py: 0.83 },
};

export const WALL_FRAME_RECT = [0.51, 0.2, 0.7, 0.39] as const;
export const VISITOR_ANCHOR = [0.21, 0.885] as const;
export const WALK_BOUNDS = [0.46, 0.79, 0.62, 0.89] as const;

export const CLOVER_PLANTER_POSITIONS: ReadonlyArray<[number, number]> = [
  [0.088, 0.528],
  [0.101, 0.522],
  [0.114, 0.516],
  [0.127, 0.51],
  [0.14, 0.504],
  [0.153, 0.498],
  [0.166, 0.492],
  [0.179, 0.486],
  [0.192, 0.48],
  [0.205, 0.474],
  [0.095, 0.542],
  [0.108, 0.536],
  [0.121, 0.53],
  [0.134, 0.524],
  [0.147, 0.518],
  [0.16, 0.512],
  [0.173, 0.506],
  [0.186, 0.5],
  [0.199, 0.494],
  [0.212, 0.488],
];

export interface CloverSprout {
  slot: number;
  grown: boolean;
  four_leaf: boolean;
  ready_at: number;
}

export interface TableBento {
  enabled: boolean;
  snack_id: string;
  charm_id: string;
  duration_min: number;
}

export interface ActiveVisitor {
  friend_id: string;
  arrived_at: number;
  expires_at: number;
  fed: boolean;
  line: string;
}

export interface HomeState {
  clovers: number;
  tickets: number;
  clover_patch: CloverSprout[];
  owned_furniture: string[];
  placed_furniture: Partial<Record<FurnitureSlot, string>>;
  wall_postcard_id: string;
  inventory: Record<string, number>;
  pantry: Record<string, number>;
  table_bento: TableBento;
  active_visitor: ActiveVisitor | null;
  visitor_affinity: Record<string, number>;
  unlocked_titles: string[];
  equipped_title: string;
  lottery_spins: number;
  lottery_pity: number;
  stats: {
    harvested_clovers: number;
    harvested_four_leaf: number;
    visitors_fed: number;
    trips_completed: number;
  };
}

export function defaultHomeState(cat: TravelCatalog, nowTs: number): HomeState {
  const patch: CloverSprout[] = [];
  for (let i = 0; i < CLOVER_SLOTS; i++) {
    const grown = i < CLOVER_INITIAL_GROWN;
    patch.push({
      slot: i,
      grown,
      four_leaf: i === 3,
      ready_at: grown ? 0 : nowTs + CLOVER_REGROW_MIN_SEC + i * 18,
    });
  }
  const starters = starterFurnitureIds(cat);
  const placed: Partial<Record<FurnitureSlot, string>> = {};
  for (const fid of starters) {
    const item = furnitureById(cat, fid);
    if (item) placed[item.slot] = item.id;
  }
  return {
    clovers: INITIAL_CLOVERS,
    tickets: INITIAL_TICKETS,
    clover_patch: patch,
    owned_furniture: [...starters],
    placed_furniture: placed,
    wall_postcard_id: "",
    inventory: {},
    pantry: {},
    table_bento: {
      enabled: false,
      snack_id: "fish_biscuits",
      charm_id: "clover_bookmark",
      duration_min: 15,
    },
    active_visitor: null,
    visitor_affinity: {},
    unlocked_titles: [],
    equipped_title: "",
    lottery_spins: 0,
    lottery_pity: 0,
    stats: {
      harvested_clovers: 0,
      harvested_four_leaf: 0,
      visitors_fed: 0,
      trips_completed: 0,
    },
  };
}

export function equippedTitleBonusKey(cat: TravelCatalog, home: HomeState): string {
  const t = titleById(cat, home.equipped_title);
  return t ? t.bonus_key : "";
}

export function bagItemCount(home: HomeState, item: BagItem): number | null {
  if (item.free_default && !item.consumable) return null;
  return Math.max(0, Number(home.inventory[item.id] || 0));
}

export function bagItemAvailable(home: HomeState, item: BagItem): boolean {
  const c = bagItemCount(home, item);
  return c === null || c > 0;
}

export function syncCloverGarden(
  home: HomeState,
  nowTs: number,
  rng: () => number = Math.random
): number {
  let newlyGrown = 0;
  for (const s of home.clover_patch) {
    if (!s.grown && s.ready_at > 0 && nowTs >= s.ready_at) {
      s.grown = true;
      s.ready_at = 0;
      s.four_leaf = rng() < FOUR_LEAF_CHANCE;
      newlyGrown += 1;
    }
  }
  return newlyGrown;
}

export function countGrownClovers(home: HomeState): { grown: number; fourLeaf: number } {
  let grown = 0;
  let fourLeaf = 0;
  for (const s of home.clover_patch) {
    if (s.grown) {
      grown += 1;
      if (s.four_leaf) fourLeaf += 1;
    }
  }
  return { grown, fourLeaf };
}

export function harvestCloverSlots(
  cat: TravelCatalog,
  home: HomeState,
  slots: number[] | null,
  nowTs: number,
  rng: () => number = Math.random
): { cloversGained: number; fourLeafGained: number; harvestedSlots: number[] } {
  syncCloverGarden(home, nowTs, rng);
  const bonusRate = equippedTitleBonusKey(cat, home) === "clover_rate" ? 0.85 : 1.0;
  const targets =
    slots === null
      ? home.clover_patch.map((s) => s.slot)
      : [...new Set(slots)];

  let cloversGained = 0;
  let fourLeafGained = 0;
  const harvestedSlots: number[] = [];

  for (const idx of targets) {
    const entry = home.clover_patch.find((s) => s.slot === idx);
    if (!entry || !entry.grown) continue;
    const isFour = entry.four_leaf;
    entry.grown = false;
    entry.four_leaf = false;
    const span = CLOVER_REGROW_MAX_SEC - CLOVER_REGROW_MIN_SEC;
    entry.ready_at = nowTs + (CLOVER_REGROW_MIN_SEC + rng() * span) * bonusRate;
    harvestedSlots.push(idx);
    if (isFour) {
      cloversGained += 4;
      fourLeafGained += 1;
      home.inventory["golden_four_leaf"] = (home.inventory["golden_four_leaf"] || 0) + 1;
    } else {
      cloversGained += 1;
    }
  }
  home.clovers += cloversGained;
  home.stats.harvested_clovers += cloversGained;
  home.stats.harvested_four_leaf += fourLeafGained;
  return { cloversGained, fourLeafGained, harvestedSlots };
}

export function buyFurniture(
  cat: TravelCatalog,
  home: HomeState,
  itemId: string
): { ok: boolean; msg: string } {
  const item = furnitureById(cat, itemId);
  if (!item) return { ok: false, msg: "找不到该家具" };
  if (home.owned_furniture.includes(item.id)) return { ok: false, msg: "已经拥有这件家具啦" };
  if (item.source === "lottery") return { ok: false, msg: "这是福引摇奖机金球限定家具" };
  if (home.clovers < item.price) return { ok: false, msg: `三叶草不足（需要 ${item.price} 🍀）` };
  home.clovers -= item.price;
  home.owned_furniture.push(item.id);
  home.placed_furniture[item.slot] = item.id;
  return { ok: true, msg: `购入「${item.name}」并已摆进小屋！` };
}

export function buyBagItem(
  cat: TravelCatalog,
  home: HomeState,
  itemId: string
): { ok: boolean; msg: string } {
  const item = bagItemById(cat, itemId);
  if (!item || item.price <= 0 || item.lottery_only) return { ok: false, msg: "商品不可购买" };
  if (home.clovers < item.price) return { ok: false, msg: `三叶草不足（需要 ${item.price} 🍀）` };
  home.clovers -= item.price;
  home.inventory[item.id] = (home.inventory[item.id] || 0) + 1;
  return { ok: true, msg: `买下「${item.name}」×1！` };
}

export interface LotteryOutcome {
  ball: "gold" | "green" | "blue" | "white";
  ball_label: string;
  reward_text: string;
}

export function spinLottery(
  cat: TravelCatalog,
  home: HomeState,
  rng: () => number = Math.random
): { ok: boolean; msg: string; outcome?: LotteryOutcome } {
  if (home.tickets < LOTTERY_COST) {
    return { ok: false, msg: `抽奖券不足（每次需要 ${LOTTERY_COST} 🎟）` };
  }
  home.tickets -= LOTTERY_COST;
  home.lottery_spins += 1;
  home.lottery_pity += 1;

  const unownedGold = lotteryFurnitureItems(cat).filter(
    (f) => !home.owned_furniture.includes(f.id)
  );
  const hitGold = home.lottery_pity >= LOTTERY_GOLD_PITY || rng() < 0.1;

  let outcome: LotteryOutcome;
  if (hitGold) {
    home.lottery_pity = 0;
    if (unownedGold.length > 0) {
      const picked = unownedGold[Math.floor(rng() * unownedGold.length)];
      home.owned_furniture.push(picked.id);
      home.placed_furniture[picked.slot] = picked.id;
      outcome = {
        ball: "gold",
        ball_label: "金球 · 传说限定",
        reward_text: `解锁限定家具「${picked.name}」并摆进小屋！`,
      };
    } else {
      home.clovers += 80;
      home.inventory["golden_four_leaf"] = (home.inventory["golden_four_leaf"] || 0) + 1;
      outcome = {
        ball: "gold",
        ball_label: "金球 · 满图鉴返利",
        reward_text: "获得 80 🍀 + 金闪闪四叶草 ×1！",
      };
    }
  } else {
    const roll = rng();
    if (roll < 0.25) {
      home.inventory["golden_four_leaf"] = (home.inventory["golden_four_leaf"] || 0) + 1;
      outcome = {
        ball: "green",
        ball_label: "绿球 · 强运四叶草",
        reward_text: "获得「金闪闪四叶草」×1！",
      };
    } else if (roll < 0.6) {
      const tickets = ["ticket_visit", "ticket_party", "ticket_anecdote", "ticket_witness"];
      const tid = tickets[Math.floor(rng() * tickets.length)];
      const item = bagItemById(cat, tid);
      home.inventory[tid] = (home.inventory[tid] || 0) + 1;
      outcome = {
        ball: "blue",
        ball_label: "蓝球 · 定向车票",
        reward_text: `获得「${item ? item.name : tid}」×1！`,
      };
    } else {
      home.clovers += 25;
      outcome = {
        ball: "white",
        ball_label: "白球 · 补给三叶草",
        reward_text: "获得 25 🍀 三叶草补给！",
      };
    }
  }
  return { ok: true, msg: `【${outcome.ball_label}】${outcome.reward_text}`, outcome };
}

export function spawnVisitor(
  cat: TravelCatalog,
  home: HomeState,
  friendId: string | null,
  nowTs: number,
  rng: () => number = Math.random
): { ok: boolean; msg: string } {
  const pool = cat.visitors;
  if (!pool.length) return { ok: false, msg: "暂无访客" };
  const target = friendId
    ? visitorById(cat, friendId)
    : pool[Math.floor(rng() * pool.length)];
  if (!target) return { ok: false, msg: "找不到该伙伴" };
  const line = target.arrive_lines.length
    ? target.arrive_lines[Math.floor(rng() * target.arrive_lines.length)]
    : `${target.name}来串门啦！`;
  home.active_visitor = {
    friend_id: target.id,
    arrived_at: nowTs,
    expires_at: nowTs + 3600,
    fed: false,
    line,
  };
  return { ok: true, msg: `${target.name}提着小礼盒来小屋做客啦！` };
}

export function feedVisitor(
  cat: TravelCatalog,
  home: HomeState,
  souvenirId: string,
  rng: () => number = Math.random
): { ok: boolean; msg: string } {
  const v = home.active_visitor;
  if (!v) return { ok: false, msg: "目前门口没有访客哦" };
  if (v.fed) return { ok: false, msg: "已经招待过这位伙伴啦" };
  const have = Number(home.pantry[souvenirId] || 0);
  if (have <= 0) return { ok: false, msg: "特产柜里没有这份特产了" };

  const profile = visitorById(cat, v.friend_id);
  if (!profile) return { ok: false, msg: "访客信息缺失" };
  home.pantry[souvenirId] = have - 1;
  if (home.pantry[souvenirId] <= 0) delete home.pantry[souvenirId];

  const isFav = profile.favorite_souvenir_ids.includes(souvenirId);
  const titleMult = equippedTitleBonusKey(cat, home) === "visitor_reward" ? 1.35 : 1.0;
  const cloverReward = Math.round((isFav ? 32 : 16) * titleMult);
  const ticketReward = isFav ? 2 : 1;

  home.clovers += cloverReward;
  home.tickets += ticketReward;
  home.visitor_affinity[v.friend_id] = (home.visitor_affinity[v.friend_id] || 0) + (isFav ? 2 : 1);
  home.stats.visitors_fed += 1;
  v.fed = true;
  const lines = isFav ? profile.fed_favorite_lines : profile.fed_normal_lines;
  v.line = lines.length ? lines[Math.floor(rng() * lines.length)] : "谢谢款待！";

  return {
    ok: true,
    msg: `${profile.name}${isFav ? "超喜欢这份本命特产！" : "开心地收下了招待！"} 回赠 ${cloverReward} 🍀 + ${ticketReward} 🎟`,
  };
}

export function evaluateTitles(
  cat: TravelCatalog,
  home: HomeState,
  stampsCount: number,
  souvenirsCount: number,
  witnessCount: number,
  partyCount: number,
  anecdoteCount: number
): string[] {
  const newly: string[] = [];
  const metrics: Record<string, number> = {
    trips: home.stats.trips_completed,
    stamps: stampsCount,
    souvenirs: souvenirsCount,
    witness: witnessCount,
    party: partyCount,
    anecdote: anecdoteCount,
    furniture: home.owned_furniture.length,
    harvested_clovers: home.stats.harvested_clovers,
    four_leaf: home.stats.harvested_four_leaf,
    visitors_fed: home.stats.visitors_fed,
    lottery_spins: home.lottery_spins,
  };
  for (const t of cat.titles) {
    if (home.unlocked_titles.includes(t.id)) continue;
    const val = metrics[t.rule] || 0;
    if (val >= t.threshold) {
      home.unlocked_titles.push(t.id);
      newly.push(t.name);
    }
  }
  return newly;
}

export class RoomPetAgent {
  x = 0.54;
  y = 0.81;
  targetX = 0.54;
  targetY = 0.81;
  facingLeft = false;
  mode: "idle" | "walk" | "interact" = "idle";
  stateRemaining = 3.0;
  animKeywords: string[] = ["待机呼吸"];
  animCategory: "idle" | "move" | "turn" | "click" | "random" = "idle";
  bubbleText = "";
  bubbleRemaining = 0;

  step(dt: number, cat: TravelCatalog, home: HomeState, rng: () => number = Math.random): void {
    const clampedDt = Math.min(0.25, Math.max(0, dt));
    if (this.bubbleRemaining > 0) {
      this.bubbleRemaining = Math.max(0, this.bubbleRemaining - clampedDt);
      if (this.bubbleRemaining <= 0) this.bubbleText = "";
    }

    if (this.mode === "walk") {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.008) {
        this.x = this.targetX;
        this.y = this.targetY;
        this.mode = "idle";
        this.animCategory = "idle";
        this.animKeywords = ["待机呼吸"];
        this.stateRemaining = 2.8 + rng() * 3.0;
      } else {
        const speed = 0.085;
        const step = Math.min(dist, speed * clampedDt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.002) this.facingLeft = dx < 0;
      }
      return;
    }

    this.stateRemaining -= clampedDt;
    if (this.stateRemaining > 0) return;

    const roll = rng();
    const placedEntries = Object.entries(home.placed_furniture || {}).filter(
      ([slot, fid]) => Boolean(fid) && slot !== "wall_frame"
    );

    if (roll < 0.48 && placedEntries.length > 0) {
      const [slot, fid] = placedEntries[Math.floor(rng() * placedEntries.length)];
      const item = furnitureById(cat, String(fid));
      const layout = ROOM_SLOT_LAYOUT[slot as FurnitureSlot];
      if (item && layout) {
        this.x = layout.px;
        this.y = layout.py;
        this.mode = "interact";
        this.animCategory = "random";
        this.animKeywords = item.anim_keywords.length ? [...item.anim_keywords] : ["待机呼吸"];
        this.stateRemaining = 5.5 + rng() * 3.5;
        if (item.pet_bubbles.length) {
          this.bubbleText = item.pet_bubbles[Math.floor(rng() * item.pet_bubbles.length)];
          this.bubbleRemaining = 4.2;
        }
        return;
      }
    }

    if (roll < 0.8) {
      const [x0, y0, x1, y1] = WALK_BOUNDS;
      this.targetX = x0 + rng() * (x1 - x0);
      this.targetY = y0 + rng() * (y1 - y0);
      this.mode = "walk";
      this.animCategory = "move";
      this.animKeywords = ["漂浮踏步", "左转奔跑"];
      this.stateRemaining = 4.0;
    } else {
      this.mode = "idle";
      this.animCategory = "turn";
      this.animKeywords = ["东张西望", "待机呼吸"];
      this.stateRemaining = 3.5 + rng() * 2.5;
    }
  }

  poke(rng: () => number = Math.random): void {
    const lines = [
      "嘿嘿，再戳我就要掏出小鱼干啦！",
      "今天想去哪位 AI 娘小伙伴家串门呢？",
      "窗台的三叶草好像又冒新芽了哦～",
      "摸摸头！一会儿就帮你写超长明信片！",
    ];
    this.mode = "interact";
    this.animCategory = "click";
    this.animKeywords = ["元气挥手", "开心跃动", "挠痒咯咯笑"];
    this.stateRemaining = 3.2;
    this.bubbleText = lines[Math.floor(rng() * lines.length)];
    this.bubbleRemaining = 3.6;
  }

  interactWithSlot(slot: FurnitureSlot, cat: TravelCatalog, home: HomeState, rng: () => number = Math.random): void {
    const fid = home.placed_furniture[slot];
    const item = fid ? furnitureById(cat, fid) : undefined;
    const layout = ROOM_SLOT_LAYOUT[slot];
    if (!item || !layout) return;
    this.x = layout.px;
    this.y = layout.py;
    this.mode = "interact";
    this.animCategory = "random";
    this.animKeywords = item.anim_keywords.length ? [...item.anim_keywords] : ["待机呼吸"];
    this.stateRemaining = 6.0;
    if (item.pet_bubbles.length) {
      this.bubbleText = item.pet_bubbles[Math.floor(rng() * item.pet_bubbles.length)];
      this.bubbleRemaining = 4.5;
    }
  }
}
