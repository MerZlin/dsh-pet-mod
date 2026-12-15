import {
  BagItem,
  Destination,
  TravelCatalog,
  bagItemById,
  destById,
} from "./catalog";
import { HomeState, equippedTitleBonusKey } from "./homeEngine";

export interface ActiveTrip {
  trip_id: string;
  dest_id: string;
  snack_id: string;
  charm_id: string;
  departed_at: number;
  eta_at: number;
  duration_min: number;
}

export interface Postcard {
  id: string;
  dest_id: string;
  dest_name: string;
  place: string;
  kind: Destination["kind"];
  image_rel: string;
  text: string;
  souvenir_name: string;
  created_at: number;
  favorite: boolean;
}

export function chooseDestination(
  cat: TravelCatalog,
  home: HomeState,
  stamps: Record<string, number>,
  snackId: string,
  charmId: string,
  targetId: string,
  rng: () => number = Math.random
): Destination {
  if (targetId) {
    const exact = destById(cat, targetId);
    if (exact) return exact;
  }

  const snack = bagItemById(cat, snackId);
  const charm = bagItemById(cat, charmId);
  const lockKind = charm?.direction_kind || snack?.direction_kind || "";
  const pool = lockKind
    ? cat.destinations.filter((d) => d.kind === lockKind)
    : cat.destinations;
  const candidates = pool.length ? pool : cat.destinations;

  const bagTags = new Set<string>([
    ...(snack?.weight_tags || []),
    ...(charm?.weight_tags || []),
  ]);
  const titleBonus = equippedTitleBonusKey(cat, home);

  const weights = candidates.map((d) => {
    let w = 1.0;
    for (const tag of d.tags) {
      if (bagTags.has(tag)) w += 1.6;
    }
    if (bagTags.has(d.kind)) w += 1.8;
    const seen = Number(stamps[d.id] || 0);
    if (seen === 0) {
      w *= 1.6;
      if (snackId === "starry_omurice" || charmId === "golden_four_leaf") w *= 2.4;
      if (titleBonus === "unvisited_boost") w *= 1.45;
    }
    if (d.kind === "party" && titleBonus === "party_boost") w *= 1.5;
    return Math.max(0.2, w);
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let cursor = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    cursor -= weights[i];
    if (cursor <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function renderOfflineLetter(
  dest: Destination,
  snack?: BagItem,
  rng: () => number = Math.random
): string {
  const pool = dest.offline_letters;
  const base = pool.length
    ? pool[Math.floor(rng() * pool.length)]
    : `我在「${dest.place}」遇见了${dest.name}，给你带回了${dest.souvenir.name}！`;
  return base
    .replaceAll("{pet}", "小肥鱼")
    .replaceAll("{snack}", snack ? snack.name : "便携点心");
}

export function computeTripRewards(
  dest: Destination,
  durationMin: number,
  snackId: string,
  charmId: string,
  rng: () => number = Math.random
): { clovers: number; tickets: number } {
  let clovers = 18 + Math.min(40, Math.floor(durationMin / 2)) + Math.floor(rng() * 10);
  let tickets = 1 + (durationMin >= 30 ? 1 : 0);
  if (snackId === "deluxe_crab_bento") {
    clovers += 15;
    tickets += 1;
  }
  if (charmId === "golden_four_leaf") {
    clovers += 20;
    tickets += 2;
  }
  if (dest.kind === "party" || dest.kind === "witness") {
    clovers += 6;
  }
  return { clovers, tickets };
}
