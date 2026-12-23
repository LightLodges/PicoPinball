import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { LeaderboardEntry } from './types';

const memStore = new Map<string, string>();
const KEY_HIGH_SCORE = 'tower_exile_pinball_highscore_v1';
export const KEY_LEADERBOARD = 'dracul_pinball_leaderboard_v1';
export const MAX_LEADERBOARD_ENTRIES = 10;

export const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { initials: 'VLD', score: 150000, storyPoints: 1800, date: '1476', isDefault: true },
  { initials: 'STP', score: 100000, storyPoints: 1200, date: '1476', isDefault: true },
  { initials: 'STK', score: 65000, storyPoints: 900, date: '1897', isDefault: true },
  { initials: 'MTK', score: 40000, storyPoints: 600, date: '1462', isDefault: true },
  { initials: 'BRS', score: 20000, storyPoints: 350, date: '1463', isDefault: true },
];

export function sanitizeInitials(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z]/g, '');
  return (cleaned + 'AAA').slice(0, 3);
}

function normalizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  const valid: LeaderboardEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<LeaderboardEntry>;
    const score = Number(rec.score);
    if (!Number.isFinite(score) || score < 0) continue;
    const storyPoints = Number(rec.storyPoints);
    valid.push({
      initials: sanitizeInitials(typeof rec.initials === 'string' ? rec.initials : 'VLD'),
      score: Math.floor(score),
      storyPoints: Number.isFinite(storyPoints) && storyPoints >= 0 ? Math.floor(storyPoints) : 0,
      date: typeof rec.date === 'string' && rec.date.trim() ? rec.date.slice(0, 12) : 'TODAY',
      isDefault: Boolean(rec.isDefault),
    });
  }
  if (valid.length === 0) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  valid.sort((a, b) => b.score - a.score);
  return valid.slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function qualifiesForLeaderboard(score: number, entries: LeaderboardEntry[]): boolean {
  const s = Math.floor(score);
  if (!Number.isFinite(s) || s <= 0) return false;
  if (entries.length < MAX_LEADERBOARD_ENTRIES) return true;
  const lowest = entries[entries.length - 1]?.score ?? 0;
  return s > lowest;
}

export function insertLeaderboardEntry(
  entries: LeaderboardEntry[],
  initials: string,
  score: number,
  storyPoints: number
): { entries: LeaderboardEntry[]; rank: number } {
  const now = new Date();
  const dateLabel = `${now.getMonth() + 1}/${now.getDate()}`;
  const entry: LeaderboardEntry = {
    initials: sanitizeInitials(initials),
    score: Math.max(0, Math.floor(score)),
    storyPoints: Math.max(0, Math.floor(storyPoints)),
    date: dateLabel,
    isDefault: false,
  };
  const next = [...entries.map((e) => ({ ...e })), entry];
  next.sort((a, b) => b.score - a.score);
  const trimmed = next.slice(0, MAX_LEADERBOARD_ENTRIES);
  const rank = trimmed.indexOf(entry);
  return { entries: trimmed, rank };
}

export async function loadLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const raw = window.localStorage?.getItem(KEY_LEADERBOARD);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeLeaderboard(parsed);
      memStore.set(KEY_LEADERBOARD, JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // Sandboxed iframe localStorage blocked; try platform bridge below
  }

  try {
    const saved = await loadState<LeaderboardEntry[] | null>(KEY_LEADERBOARD, null);
    if (saved) {
      const normalized = normalizeLeaderboard(saved);
      memStore.set(KEY_LEADERBOARD, JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // Fallback below
  }

  const mem = memStore.get(KEY_LEADERBOARD);
  if (mem) {
    try {
      return normalizeLeaderboard(JSON.parse(mem));
    } catch {
      // Fall through to defaults
    }
  }
  return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
}

export async function saveLeaderboard(entries: LeaderboardEntry[]): Promise<void> {
  const normalized = normalizeLeaderboard(entries);
  const serialized = JSON.stringify(normalized);
  memStore.set(KEY_LEADERBOARD, serialized);
  try {
    window.localStorage?.setItem(KEY_LEADERBOARD, serialized);
  } catch {
    // Sandboxed iframe localStorage blocked
  }
  try {
    await saveState(KEY_LEADERBOARD, normalized);
  } catch {
    // Ignore host timeout/errors
  }
}

export async function loadHighScore(): Promise<number> {
  try {
    const raw = window.localStorage?.getItem(KEY_HIGH_SCORE);
    if (raw != null) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    // Sandboxed iframe localStorage blocked
  }

  try {
    const val = await loadState<number | string | null>(KEY_HIGH_SCORE, null);
    if (val != null) {
      const parsed = typeof val === 'number' ? val : parseInt(String(val), 10);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    // Fallback below
  }

  const mem = memStore.get(KEY_HIGH_SCORE);
  return mem ? parseInt(mem, 10) || 0 : 0;
}

export function saveHighScore(score: number): void {
  const clean = Math.max(0, Math.floor(score));
  const str = String(clean);
  memStore.set(KEY_HIGH_SCORE, str);
  try {
    window.localStorage?.setItem(KEY_HIGH_SCORE, str);
  } catch {
    // Ignore
  }
  try {
    void saveState(KEY_HIGH_SCORE, clean);
  } catch {
    // Ignore
  }
}
