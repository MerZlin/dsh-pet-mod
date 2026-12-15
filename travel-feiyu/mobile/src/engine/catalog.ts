export type DestKind = "visit" | "party" | "anecdote" | "witness";
export type FurnitureSlot =
  | "rug_toy"
  | "table_food"
  | "desk_corner"
  | "bed_nook"
  | "wall_frame"
  | "window_sill"
  | "corner_decor";

export const FURNITURE_SLOTS: ReadonlyArray<[FurnitureSlot, string]> = [
  ["rug_toy", "地毯玩具"],
  ["table_food", "餐桌美食"],
  ["desk_corner", "书桌角"],
  ["bed_nook", "休息软窝"],
  ["wall_frame", "墙面挂画"],
  ["window_sill", "窗台摆件"],
  ["corner_decor", "角落大件"],
];

export function slotLabel(slot: string): string {
  const found = FURNITURE_SLOTS.find(([k]) => k === slot);
  return found ? found[1] : slot;
}

export interface BagItem {
  id: string;
  slot_type: "snack" | "charm";
  name: string;
  hint: string;
  weight_tags: string[];
  price: number;
  consumable: boolean;
  free_default: boolean;
  lottery_only: boolean;
  direction_kind: "" | DestKind;
  image_rel?: string;
}

export interface Souvenir {
  id: string;
  name: string;
  note: string;
}

export interface Destination {
  id: string;
  kind: DestKind;
  name: string;
  place: string;
  tagline: string;
  stamp_title: string;
  souvenir: Souvenir;
  image_rel: string;
  tags: string[];
  llm_hint: string;
  mid_glimpses: string[];
  offline_letters: string[];
  return_visit_lines: string[];
}

export interface FurnitureItem {
  id: string;
  slot: FurnitureSlot;
  name: string;
  description: string;
  price: number;
  source: "starter" | "shop" | "lottery";
  image_rel: string;
  anim_keywords: string[];
  pet_bubbles: string[];
}

export interface VisitorProfile {
  id: string;
  name: string;
  sprite_rel: string;
  favorite_souvenir_ids: string[];
  liked_tags: string[];
  arrive_lines: string[];
  fed_favorite_lines: string[];
  fed_normal_lines: string[];
}

export interface TitleDef {
  id: string;
  name: string;
  desc: string;
  rule: string;
  threshold: number;
  bonus_key: string;
  bonus_hint: string;
}

export interface TravelCatalog {
  schema: number;
  bag_items: BagItem[];
  destinations: Destination[];
  furniture_items: FurnitureItem[];
  visitors: VisitorProfile[];
  titles: TitleDef[];
}

export function resolveAssetUrl(imageRel: string): string {
  const rel = String(imageRel || "").trim().replace(/\\/g, "/");
  if (!rel) return "";
  return `./assets/travel/${rel}`;
}

export function bagItemById(cat: TravelCatalog, id: string): BagItem | undefined {
  return cat.bag_items.find((x) => x.id === id);
}

export function destById(cat: TravelCatalog, id: string): Destination | undefined {
  return cat.destinations.find((x) => x.id === id);
}

export function furnitureById(cat: TravelCatalog, id: string): FurnitureItem | undefined {
  return cat.furniture_items.find((x) => x.id === id);
}

export function visitorById(cat: TravelCatalog, id: string): VisitorProfile | undefined {
  return cat.visitors.find((x) => x.id === id);
}

export function titleById(cat: TravelCatalog, id: string): TitleDef | undefined {
  return cat.titles.find((x) => x.id === id);
}

export function starterFurnitureIds(cat: TravelCatalog): string[] {
  return cat.furniture_items.filter((f) => f.source === "starter").map((f) => f.id);
}

export function lotteryFurnitureItems(cat: TravelCatalog): FurnitureItem[] {
  return cat.furniture_items.filter((f) => f.source === "lottery");
}
