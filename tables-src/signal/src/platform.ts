import { HighScoreEntry, PinballSaveData } from './types';

const STORAGE_KEY = 'crimson_signal_pinball_v1';

const DEFAULT_HIGH_SCORES: HighScoreEntry[] = [
  { initials: 'CRN', score: 185000, city: 'MEDELLIN', sketchId: 0 },
  { initials: 'CLK', score: 142000, city: 'BARCELONA', sketchId: 1 },
  { initials: 'SIG', score: 98500, city: 'OAKLAND', sketchId: 2 },
  { initials: 'SPK', score: 64000, city: 'MIAMI', sketchId: 3 },
  { initials: 'VEX', score: 38000, city: 'LOS ANGELES', sketchId: 4 },
];

export const DEFAULT_SAVE: PinballSaveData = {
  schemaVersion: 1,
  highScores: DEFAULT_HIGH_SCORES.map((e) => ({ ...e })),
  bestScore: 185000,
  citiesVisited: ['los-angeles'],
  muted: false,
  voEnabled: true,
};

const memFallback = new Map<string, string>();

function readFallback(): PinballSaveData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PinballSaveData;
  } catch {
    const mem = memFallback.get(STORAGE_KEY);
    if (mem) {
      try {
        return JSON.parse(mem) as PinballSaveData;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function writeFallback(data: PinballSaveData): void {
  const json = JSON.stringify(data);
  memFallback.set(STORAGE_KEY, json);
  try {
    window.localStorage.setItem(STORAGE_KEY, json);
  } catch {
    // Sandboxed iframe — in-memory fallback already updated.
  }
}

function sanitizeSave(raw: unknown): PinballSaveData {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SAVE);
  }
  const obj = raw as Partial<PinballSaveData>;
  const rawScores = Array.isArray(obj.highScores) ? obj.highScores : DEFAULT_SAVE.highScores;
  const highScores: HighScoreEntry[] = rawScores
    .filter((e): e is HighScoreEntry => Boolean(e && typeof e === 'object' && typeof e.initials === 'string'))
    .map((e, idx) => ({
      initials: e.initials.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X'),
      score: Number.isFinite(e.score) ? Math.max(0, Math.floor(e.score)) : 0,
      city: typeof e.city === 'string' ? e.city.slice(0, 14) : 'LOS ANGELES',
      sketchId: Number.isFinite(e.sketchId) ? e.sketchId : idx % 5,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  while (highScores.length < 5) {
    highScores.push({ ...DEFAULT_HIGH_SCORES[highScores.length] });
  }

  return {
    schemaVersion: 1,
    highScores,
    bestScore: Number.isFinite(obj.bestScore) ? Math.max(obj.bestScore!, highScores[0].score) : highScores[0].score,
    citiesVisited: Array.isArray(obj.citiesVisited)
      ? obj.citiesVisited.filter((c): c is string => typeof c === 'string')
      : ['los-angeles'],
    muted: Boolean(obj.muted),
    voEnabled: obj.voEnabled !== false,
  };
}

export async function loadSaveData(): Promise<PinballSaveData> {
  try {
    const storage = window.pillowfort?.storage;
    if (storage) {
      const raw = await Promise.race([
        storage.get<PinballSaveData>(STORAGE_KEY, null as unknown as PinballSaveData),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
      ]);
      if (raw) return sanitizeSave(raw);
    }
  } catch {
    // Fall back gracefully
  }
  return sanitizeSave(readFallback());
}

export async function persistSaveData(data: PinballSaveData): Promise<void> {
  const clean = sanitizeSave(data);
  writeFallback(clean);
  try {
    const storage = window.pillowfort?.storage;
    if (storage) {
      await storage.set(STORAGE_KEY, clean);
    }
  } catch {
    // Ignore host storage errors
  }
}

export function registerAutoSave(getData: () => PinballSaveData): () => void {
  try {
    const storage = window.pillowfort?.storage;
    if (storage?.onAutoSave) {
      return storage.onAutoSave(
        () => ({ [STORAGE_KEY]: sanitizeSave(getData()) }),
        { intervalMs: 12000 },
      );
    }
  } catch {
    // Ignore
  }
  return () => {};
}
