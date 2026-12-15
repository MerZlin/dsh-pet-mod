import { TravelCatalog, destById } from "./catalog";
import { HomeState, defaultHomeState } from "./homeEngine";
import { ActiveTrip, Postcard } from "./travelEngine";

const STORAGE_KEY = "travel_feiyu_state_v2";

export interface AppState {
  schema: 2;
  dark: boolean;
  default_duration_min: number;
  active_trip: ActiveTrip | null;
  stamps: Record<string, number>;
  souvenirs: Record<string, number>;
  postcards: Postcard[];
  home: HomeState;
}

export function createInitialState(cat: TravelCatalog, nowTs: number): AppState {
  return {
    schema: 2,
    dark: false,
    default_duration_min: 15,
    active_trip: null,
    stamps: {},
    souvenirs: {},
    postcards: [],
    home: defaultHomeState(cat, nowTs),
  };
}

export function loadState(cat: TravelCatalog, nowTs: number): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState(cat, nowTs);
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialState(cat, nowTs);
    return {
      ...base,
      ...parsed,
      stamps: { ...(parsed.stamps || {}) },
      souvenirs: { ...(parsed.souvenirs || {}) },
      postcards: Array.isArray(parsed.postcards) ? parsed.postcards : [],
      home: {
        ...base.home,
        ...(parsed.home || {}),
        stats: {
          ...base.home.stats,
          ...(parsed.home?.stats || {}),
        },
        table_bento: {
          ...base.home.table_bento,
          ...(parsed.home?.table_bento || {}),
        },
      },
    };
  } catch {
    return createInitialState(cat, nowTs);
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota/private-mode storage failure
  }
}

export function countByKind(cat: TravelCatalog, stamps: Record<string, number>): Record<string, number> {
  const counts: Record<string, number> = { visit: 0, party: 0, anecdote: 0, witness: 0 };
  for (const [destId, n] of Object.entries(stamps)) {
    if (n <= 0) continue;
    const d = destById(cat, destId);
    if (d) counts[d.kind] = (counts[d.kind] || 0) + 1;
  }
  return counts;
}
