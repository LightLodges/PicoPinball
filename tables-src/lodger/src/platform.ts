export interface LeaderboardEntry {
  initials: string;
  score: number;
  date: string;
}

const memoryStore = new Map<string, unknown>();

const HIGH_SCORE_KEY = 'neon_lodge_high_score';
const LEADERBOARD_KEY = 'lodger_pinball_leaderboard_v1';
const LAST_INITIALS_KEY = 'lodger_pinball_last_initials';
const REDUCE_FLASHING_KEY = 'lodger_pinball_reduce_flashing_v1';
const PHOTO_NOTICE_SEEN_KEY = 'lodger_pinball_photo_notice_seen_v1';
const MAX_LEADERBOARD_ENTRIES = 10;

function readLocalFallback<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Sandboxed iframe without localStorage access
  }
  return memoryStore.has(key) ? (memoryStore.get(key) as T) : fallback;
}

function writeLocalFallback(key: string, value: unknown): void {
  memoryStore.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sandboxed iframe without localStorage access
  }
}

export function sanitizeInitials(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 8);
  return cleaned.length > 0 ? cleaned : 'AAA';
}

function normalizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: LeaderboardEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<LeaderboardEntry>;
    const score = Number.isFinite(rec.score) ? Math.max(0, Math.floor(rec.score as number)) : 0;
    if (score <= 0) continue;
    const initials = sanitizeInitials(typeof rec.initials === 'string' ? rec.initials : 'AAA');
    const date = typeof rec.date === 'string' && rec.date.length > 0 ? rec.date.slice(0, 10) : '';
    valid.push({ initials, score, date });
  }
  valid.sort((a, b) => b.score - a.score);
  return valid.slice(0, MAX_LEADERBOARD_ENTRIES);
}

export async function loadHighScore(): Promise<number> {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const val = await Promise.race([
        storage.get<number>(HIGH_SCORE_KEY, 0),
        new Promise<number>((resolve) => setTimeout(() => resolve(0), 600)),
      ]);
      const localVal = readLocalFallback<number>(HIGH_SCORE_KEY, 0);
      const best = Math.max(
        Number.isFinite(val) && val > 0 ? Math.floor(val) : 0,
        Number.isFinite(localVal) && localVal > 0 ? Math.floor(localVal) : 0
      );
      return best;
    } catch {
      // Fallback below
    }
  }
  const fallback = readLocalFallback<number>(HIGH_SCORE_KEY, 0);
  return Number.isFinite(fallback) && fallback > 0 ? Math.floor(fallback) : 0;
}

export function saveHighScore(score: number): void {
  const clean = Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
  writeLocalFallback(HIGH_SCORE_KEY, clean);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      Promise.resolve(storage.set(HIGH_SCORE_KEY, clean)).catch(() => {});
    } catch {
      // Ignore host storage errors
    }
  }
}

export async function loadLeaderboard(): Promise<LeaderboardEntry[]> {
  const localEntries = normalizeLeaderboard(readLocalFallback<unknown>(LEADERBOARD_KEY, []));
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const remoteRaw = await Promise.race([
        storage.get<unknown>(LEADERBOARD_KEY, []),
        new Promise<unknown>((resolve) => setTimeout(() => resolve([]), 600)),
      ]);
      const remoteEntries = normalizeLeaderboard(remoteRaw);
      if (remoteEntries.length > 0) {
        // Merge remote and local entries, deduplicating identical (initials, score, date)
        const merged = [...remoteEntries];
        for (const le of localEntries) {
          if (!merged.some((e) => e.initials === le.initials && e.score === le.score && e.date === le.date)) {
            merged.push(le);
          }
        }
        return normalizeLeaderboard(merged);
      }
    } catch {
      // Fall back to local entries
    }
  }
  return localEntries;
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  const clean = normalizeLeaderboard(entries);
  writeLocalFallback(LEADERBOARD_KEY, clean);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      Promise.resolve(storage.set(LEADERBOARD_KEY, clean)).catch(() => {});
    } catch {
      // Ignore host storage errors
    }
  }
}

export function addLeaderboardEntry(
  current: LeaderboardEntry[],
  rawInitials: string,
  score: number
): { entries: LeaderboardEntry[]; rank: number; entry: LeaderboardEntry } {
  const cleanScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const initials = sanitizeInitials(rawInitials);
  const today = new Date().toISOString().slice(0, 10);
  const entry: LeaderboardEntry = { initials, score: cleanScore, date: today };
  const combined = [...current, entry].sort((a, b) => b.score - a.score);
  const trimmed = combined.slice(0, MAX_LEADERBOARD_ENTRIES);
  const rankIdx = trimmed.indexOf(entry);
  return {
    entries: trimmed,
    rank: rankIdx >= 0 ? rankIdx + 1 : -1,
    entry,
  };
}

export async function loadLastInitials(): Promise<string> {
  const local = readLocalFallback<string>(LAST_INITIALS_KEY, '');
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const remote = await Promise.race([
        storage.get<string>(LAST_INITIALS_KEY, local),
        new Promise<string>((resolve) => setTimeout(() => resolve(local), 500)),
      ]);
      if (typeof remote === 'string' && remote.trim().length > 0) {
        return sanitizeInitials(remote);
      }
    } catch {
      // Fallback below
    }
  }
  return typeof local === 'string' && local.trim().length > 0 ? sanitizeInitials(local) : '';
}

export function saveLastInitials(initials: string): void {
  const clean = sanitizeInitials(initials);
  writeLocalFallback(LAST_INITIALS_KEY, clean);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      Promise.resolve(storage.set(LAST_INITIALS_KEY, clean)).catch(() => {});
    } catch {
      // Ignore host storage errors
    }
  }
}

export function loadReduceFlashing(): boolean {
  return Boolean(readLocalFallback<boolean>(REDUCE_FLASHING_KEY, false));
}

export function saveReduceFlashing(enabled: boolean): void {
  writeLocalFallback(REDUCE_FLASHING_KEY, Boolean(enabled));
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      Promise.resolve(storage.set(REDUCE_FLASHING_KEY, Boolean(enabled))).catch(() => {});
    } catch {
      // Ignore host storage errors
    }
  }
}

export function hasSeenPhotoNotice(): boolean {
  return Boolean(readLocalFallback<boolean>(PHOTO_NOTICE_SEEN_KEY, false));
}

export function markPhotoNoticeSeen(): void {
  writeLocalFallback(PHOTO_NOTICE_SEEN_KEY, true);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      Promise.resolve(storage.set(PHOTO_NOTICE_SEEN_KEY, true)).catch(() => {});
    } catch {
      // Ignore host storage errors
    }
  }
}

export function registerAutoSave(getHighScore: () => number): () => void {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    try {
      return storage.onAutoSave(
        () => ({
          [HIGH_SCORE_KEY]: Math.max(0, Math.floor(getHighScore())),
        }),
        { intervalMs: 12000 }
      );
    } catch {
      return () => {};
    }
  }
  return () => {};
}
