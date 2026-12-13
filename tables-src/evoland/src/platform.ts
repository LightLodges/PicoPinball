import { HighScoreEntry } from './types';

const memoryStore = new Map<string, string>();
const HIGHSCORES_KEY = 'evoland_pinball_highscores';

export const DEFAULT_HIGH_SCORES: HighScoreEntry[] = [
  { initials: 'EVO', score: 285000, rides: 18 },
  { initials: 'SKY', score: 210000, rides: 15 },
  { initials: 'GOG', score: 165000, rides: 14 },
  { initials: 'LUX', score: 125000, rides: 12 },
  { initials: 'RAY', score: 95000, rides: 11 },
  { initials: 'FIN', score: 72000, rides: 9 },
  { initials: 'ZAP', score: 54000, rides: 8 },
  { initials: 'JET', score: 38000, rides: 6 },
  { initials: 'DOT', score: 24000, rides: 5 },
  { initials: 'ACE', score: 12000, rides: 3 },
];

export interface SaveData {
  highScore: number;
  bestShopsCompleted: number;
  muted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  voMuted: boolean;
  highScores: HighScoreEntry[];
}

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  bestShopsCompleted: 0,
  muted: false,
  musicMuted: false,
  sfxMuted: false,
  voMuted: false,
  highScores: DEFAULT_HIGH_SCORES.map((e) => ({ ...e })),
};

export function sanitizeInitials(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return cleaned.padEnd(3, 'A');
}

export function normalizeHighScores(raw: unknown): HighScoreEntry[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_HIGH_SCORES.map((e) => ({ ...e }));
  }
  const valid: HighScoreEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<HighScoreEntry>;
    const score = Number.isFinite(rec.score) ? Math.max(0, Math.round(rec.score as number)) : -1;
    if (score <= 0) continue;
    valid.push({
      initials: sanitizeInitials(typeof rec.initials === 'string' ? rec.initials : 'AAA'),
      score,
      rides: Number.isFinite(rec.rides) ? Math.max(0, Math.min(18, Math.round(rec.rides as number))) : undefined,
      date: typeof rec.date === 'string' ? rec.date : undefined,
    });
  }
  if (valid.length === 0) {
    return DEFAULT_HIGH_SCORES.map((e) => ({ ...e }));
  }
  valid.sort((a, b) => b.score - a.score);
  return valid.slice(0, 10);
}

export function isQualifyingHighScore(score: number, board: HighScoreEntry[]): boolean {
  if (!Number.isFinite(score) || score <= 0) return false;
  if (board.length < 10) return true;
  return score > board[board.length - 1].score;
}

export function insertHighScore(
  board: HighScoreEntry[],
  entry: HighScoreEntry
): { board: HighScoreEntry[]; rank: number } {
  const sanitized: HighScoreEntry = {
    initials: sanitizeInitials(entry.initials),
    score: Math.max(0, Math.round(entry.score)),
    rides: entry.rides,
    date: entry.date ?? new Date().toISOString().slice(0, 10),
  };
  const next = [...board.map((e) => ({ ...e })), sanitized];
  next.sort((a, b) => b.score - a.score);
  const trimmed = next.slice(0, 10);
  const rankIdx = trimmed.indexOf(sanitized);
  return {
    board: trimmed,
    rank: rankIdx >= 0 ? rankIdx + 1 : -1,
  };
}

function hydrateSaveData(raw: Partial<SaveData>, fallbackBoard?: HighScoreEntry[]): SaveData {
  const legacyMuted = Boolean(raw.muted);
  const musicMuted = typeof raw.musicMuted === 'boolean' ? raw.musicMuted : legacyMuted;
  const sfxMuted = typeof raw.sfxMuted === 'boolean' ? raw.sfxMuted : legacyMuted;
  const voMuted = typeof raw.voMuted === 'boolean' ? raw.voMuted : legacyMuted;
  const highScores =
    Array.isArray(raw.highScores) && raw.highScores.length > 0
      ? normalizeHighScores(raw.highScores)
      : fallbackBoard && fallbackBoard.length > 0
      ? normalizeHighScores(fallbackBoard)
      : DEFAULT_HIGH_SCORES.map((e) => ({ ...e }));
  const savedBest = Number.isFinite(raw.highScore) ? Math.max(0, raw.highScore as number) : 0;
  return {
    ...DEFAULT_SAVE,
    ...raw,
    highScore: savedBest,
    muted: musicMuted && sfxMuted && voMuted,
    musicMuted,
    sfxMuted,
    voMuted,
    highScores,
  };
}

function readLocalFallback(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeLocalFallback(key: string, val: string): void {
  memoryStore.set(key, val);
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Sandboxed iframe without localStorage; memoryStore handles session persistence.
  }
}

export async function loadSaveData(): Promise<SaveData> {
  let localBoard: HighScoreEntry[] | undefined;
  const rawBoard = readLocalFallback(HIGHSCORES_KEY);
  if (rawBoard) {
    try {
      localBoard = normalizeHighScores(JSON.parse(rawBoard));
    } catch {
      localBoard = undefined;
    }
  }

  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const res = await Promise.race([
        storage.get<Partial<SaveData>>('evoland_pinball_save', DEFAULT_SAVE),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 900)),
      ]);
      if (res && typeof res.highScore === 'number') {
        return hydrateSaveData(res, localBoard);
      }
    } catch {
      // Fall through to local fallback
    }
  }
  const raw = readLocalFallback('evoland_pinball_save');
  if (raw) {
    try {
      return hydrateSaveData(JSON.parse(raw) as Partial<SaveData>, localBoard);
    } catch {
      return hydrateSaveData({}, localBoard);
    }
  }
  return hydrateSaveData({}, localBoard);
}

export async function persistSaveData(data: SaveData): Promise<void> {
  const normalized = hydrateSaveData(data);
  writeLocalFallback('evoland_pinball_save', JSON.stringify(normalized));
  writeLocalFallback(HIGHSCORES_KEY, JSON.stringify(normalized.highScores));
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      await storage.set('evoland_pinball_save', normalized);
    } catch {
      // Ignore storage quota or network errors gracefully
    }
  }
}

export function setTouchGamepadControls(playing: boolean): void {
  if (!playing) {
    window.pillowfort?.gamepad?.setControls(null);
    return;
  }
  window.pillowfort?.gamepad?.setControls({
    b: { label: 'L Flip', key: 'ArrowLeft' },
    a: { label: 'R Flip', key: 'ArrowRight' },
    y: { label: 'Launch', key: 'Space' },
    x: { label: 'Nudge', key: 'ArrowUp' },
  });
}
