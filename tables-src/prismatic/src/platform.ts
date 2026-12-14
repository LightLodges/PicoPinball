import {
  ART_STYLE_FILTERS,
  BACKGLASS_DECAL_CATALOG,
  DEFAULT_REMIX,
  DEFAULT_UPGRADES,
  EVO_ART_CATALOG,
  FRONT_CABINET_ART_CATALOG,
  VIDEO_MODE_PRESETS,
  WIREFRAME_ART_CATALOG,
} from './config';
import {
  ArtStyleFilterId,
  BackglassDecalId,
  FrontCabinetArtId,
  LeaderboardEntry,
  SavedData,
  WireframeArtId,
} from './types';

const SAVE_KEY = 'prismatic_pinball_save_v1';
const LEADERBOARD_KEY = 'prismatic_pinball_leaderboard_v1';
export const MAX_LEADERBOARD_ENTRIES = 8;
const memoryFallback = new Map<string, unknown>();

export const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'seed_1', initials: 'EVO', score: 50000, timestamp: 1700000001000 },
  { id: 'seed_2', initials: 'LUX', score: 25000, timestamp: 1700000002000 },
  { id: 'seed_3', initials: 'ARC', score: 10000, timestamp: 1700000003000 },
];

const DEFAULT_SAVE: SavedData = {
  schemaVersion: 1,
  highScore: 50000,
  lifetimeCredits: 0,
  unlockedArtTier: 0,
  upgrades: { ...DEFAULT_UPGRADES },
  remix: { ...DEFAULT_REMIX },
  leaderboard: DEFAULT_LEADERBOARD.map((e) => ({ ...e })),
};

export function sanitizeInitials(raw: unknown): string {
  const cleaned = typeof raw === 'string'
    ? raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)
    : '';
  return cleaned.padEnd(3, 'A');
}

export function sanitizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  const list: LeaderboardEntry[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const score = typeof obj.score === 'number' && Number.isFinite(obj.score)
      ? Math.max(0, Math.floor(obj.score))
      : null;
    if (score === null) continue;
    const id = typeof obj.id === 'string' && obj.id.length > 0 ? obj.id : `lb_${i}_${score}`;
    const initials = sanitizeInitials(obj.initials);
    const timestamp = typeof obj.timestamp === 'number' && Number.isFinite(obj.timestamp) ? obj.timestamp : Date.now() - i;
    list.push({ id, initials, score, timestamp });
  }
  if (list.length === 0) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  return list
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.timestamp - a.timestamp))
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

function sanitizeSave(raw: unknown, fallbackLeaderboard?: unknown): SavedData {
  if (!raw || typeof raw !== 'object') {
    const lb = sanitizeLeaderboard(fallbackLeaderboard);
    return {
      schemaVersion: 1,
      highScore: Math.max(DEFAULT_SAVE.highScore, lb[0]?.score ?? 0),
      lifetimeCredits: DEFAULT_SAVE.lifetimeCredits,
      unlockedArtTier: 0,
      upgrades: { ...DEFAULT_UPGRADES },
      remix: { ...DEFAULT_REMIX },
      leaderboard: lb,
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawRemix = (obj.remix && typeof obj.remix === 'object' ? obj.remix : {}) as Record<string, unknown>;

  const validArt = (id: unknown, fallback: string) =>
    typeof id === 'string' && EVO_ART_CATALOG.some((a) => a.id === id) ? id : fallback;

  const validArtStyle = (id: unknown, fallback: ArtStyleFilterId): ArtStyleFilterId =>
    typeof id === 'string' && ART_STYLE_FILTERS.some((s) => s.id === id)
      ? (id as ArtStyleFilterId)
      : fallback;

  const validWireframeArt = (id: unknown, fallback: WireframeArtId): WireframeArtId =>
    typeof id === 'string' && WIREFRAME_ART_CATALOG.some((w) => w.id === id)
      ? (id as WireframeArtId)
      : fallback;

  const validDecal = (id: unknown, fallback: BackglassDecalId): BackglassDecalId =>
    typeof id === 'string' && BACKGLASS_DECAL_CATALOG.some((d) => d.id === id)
      ? (id as BackglassDecalId)
      : fallback;

  const validFrontArt = (id: unknown, fallback: FrontCabinetArtId): FrontCabinetArtId =>
    typeof id === 'string' && FRONT_CABINET_ART_CATALOG.some((f) => f.id === id)
      ? (id as FrontCabinetArtId)
      : fallback;

  const validPreset = (id: unknown, fallback: string) =>
    typeof id === 'string' && VIDEO_MODE_PRESETS.some((p) => p.id === id) ? id : fallback;

  const leaderboard = sanitizeLeaderboard(obj.leaderboard ?? fallbackLeaderboard);
  const topLbScore = leaderboard[0]?.score ?? 0;
  const savedHigh = typeof obj.highScore === 'number' && Number.isFinite(obj.highScore)
    ? Math.max(0, Math.floor(obj.highScore))
    : 0;
  const unlockedArtTier = typeof obj.unlockedArtTier === 'number' && Number.isFinite(obj.unlockedArtTier)
    ? Math.max(0, Math.min(3, Math.floor(obj.unlockedArtTier)))
    : 0;

  return {
    schemaVersion: 1,
    highScore: Math.max(savedHigh, topLbScore),
    lifetimeCredits: 0,
    unlockedArtTier,
    upgrades: { ...DEFAULT_UPGRADES },
    remix: {
      backglassId: validArt(rawRemix.backglassId, DEFAULT_REMIX.backglassId),
      cityId: validArt(rawRemix.cityId, DEFAULT_REMIX.cityId),
      artStyleId: validArtStyle(rawRemix.artStyleId, DEFAULT_REMIX.artStyleId),
      wireframeArtId: validWireframeArt(rawRemix.wireframeArtId, DEFAULT_REMIX.wireframeArtId),
      backglassDecalId: validDecal(rawRemix.backglassDecalId, DEFAULT_REMIX.backglassDecalId),
      frontCabinetArtId: validFrontArt(rawRemix.frontCabinetArtId, DEFAULT_REMIX.frontCabinetArtId),
      videoPresetId: validPreset(rawRemix.videoPresetId, DEFAULT_REMIX.videoPresetId),
      customPrompt: typeof rawRemix.customPrompt === 'string' ? rawRemix.customPrompt.slice(0, 120) : '',
      wireframeGrid: typeof rawRemix.wireframeGrid === 'boolean' ? rawRemix.wireframeGrid : true,
      voiceoversEnabled: typeof rawRemix.voiceoversEnabled === 'boolean' ? rawRemix.voiceoversEnabled : true,
      bgmEnabled: typeof rawRemix.bgmEnabled === 'boolean' ? rawRemix.bgmEnabled : true,
      sfxEnabled: typeof rawRemix.sfxEnabled === 'boolean' ? rawRemix.sfxEnabled : true,
    },
    leaderboard,
  };
}

export async function loadSavedData(): Promise<SavedData> {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 800));
      const loaded = await Promise.race([storage.get(SAVE_KEY, null), timeout]);
      const loadedLb = await Promise.race([storage.get(LEADERBOARD_KEY, null), timeout]);
      return sanitizeSave(loaded, loadedLb);
    } catch {
      return sanitizeSave(null);
    }
  }
  try {
    const rawStr = window.localStorage.getItem(SAVE_KEY);
    const rawLbStr = window.localStorage.getItem(LEADERBOARD_KEY);
    const parsed = rawStr ? JSON.parse(rawStr) : null;
    const parsedLb = rawLbStr ? JSON.parse(rawLbStr) : undefined;
    return sanitizeSave(parsed, parsedLb);
  } catch {
    const mem = memoryFallback.get(SAVE_KEY);
    const memLb = memoryFallback.get(LEADERBOARD_KEY);
    return sanitizeSave(mem, memLb);
  }
}

export function persistSavedData(data: SavedData): void {
  const storage = window.pillowfort?.storage;
  if (storage) {
    storage.set(SAVE_KEY, data).catch(() => {});
    storage.set(LEADERBOARD_KEY, data.leaderboard).catch(() => {});
    return;
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(data.leaderboard));
  } catch {
    memoryFallback.set(SAVE_KEY, data);
    memoryFallback.set(LEADERBOARD_KEY, data.leaderboard);
  }
}

export function registerAutoSave(getSnapshot: () => SavedData): () => void {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    return storage.onAutoSave(
      () => {
        const snap = getSnapshot();
        return {
          [SAVE_KEY]: snap,
          [LEADERBOARD_KEY]: snap.leaderboard,
        };
      },
      { intervalMs: 12000 }
    );
  }
  return () => {};
}
