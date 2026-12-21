import {
  BoutRecord,
  CompletedCampaignRun,
  LeaderboardEntry,
  LeaderboardSort,
} from './types';

export const LEADERBOARD_STORAGE_KEY = 'grinch_punchout_leaderboard_v1';
export const MAX_PLAYER_NAME_LENGTH = 14;
export const MAX_LEADERBOARD_ENTRIES = 50;

export function normalizePlayerName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYER_NAME_LENGTH);
}

export function roundTenths(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.round(seconds * 10) / 10;
}

/**
 * Deterministic Spanish thousands separator (e.g. 4550 -> "4.550").
 */
export function formatScore(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Formats seconds with tenths precision (e.g. 38.4 -> "0:38.4", 155 -> "2:35.0").
 */
export function formatFightTime(seconds: number): string {
  const totalTenths =
    Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 10) : 0;
  const mins = Math.floor(totalTenths / 600);
  const secs = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}.${tenths}`;
}

export function sortLeaderboard(
  entries: LeaderboardEntry[],
  sortBy: LeaderboardSort = 'score'
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (sortBy === 'time') {
      return (
        a.totalTimeSec - b.totalTimeSec ||
        b.totalScore - a.totalScore ||
        a.createdAt - b.createdAt
      );
    }
    return (
      b.totalScore - a.totalScore ||
      a.totalTimeSec - b.totalTimeSec ||
      a.createdAt - b.createdAt
    );
  });
}

function sanitizeBout(bout: BoutRecord): BoutRecord {
  return {
    score: Number.isFinite(bout.score) ? Math.max(0, Math.round(bout.score)) : 0,
    timeSec: roundTenths(bout.timeSec),
  };
}

export function createLeaderboardEntry(run: CompletedCampaignRun): LeaderboardEntry {
  const elf = sanitizeBout(run.bouts.elf);
  const reindeer = sanitizeBout(run.bouts.reindeer);
  const santa = sanitizeBout(run.bouts.santa);

  const totalScore = elf.score + reindeer.score + santa.score;
  const totalTenths =
    Math.round(elf.timeSec * 10) +
    Math.round(reindeer.timeSec * 10) +
    Math.round(santa.timeSec * 10);

  const createdAt = Date.now();
  const suffix = Math.random().toString(36).slice(2, 8);

  return {
    id: `${createdAt}-${suffix}`,
    createdAt,
    playerName: normalizePlayerName(run.playerName) || 'EL GRINCH',
    bouts: { elf, reindeer, santa },
    totalScore,
    totalTimeSec: totalTenths / 10,
  };
}

export function insertLeaderboardEntry(
  existing: LeaderboardEntry[],
  entry: LeaderboardEntry
): LeaderboardEntry[] {
  if (existing.some((item) => item.id === entry.id)) {
    return existing;
  }
  return sortLeaderboard([...existing, entry], 'score').slice(0, MAX_LEADERBOARD_ENTRIES);
}

function isValidBoutRecord(value: unknown): value is BoutRecord {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.score === 'number' &&
    Number.isFinite(rec.score) &&
    rec.score >= 0 &&
    typeof rec.timeSec === 'number' &&
    Number.isFinite(rec.timeSec) &&
    rec.timeSec >= 0
  );
}

function parseEntry(value: unknown): LeaderboardEntry | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.playerName !== 'string') return null;
  const playerName = normalizePlayerName(raw.playerName);
  if (!playerName) return null;
  if (!raw.bouts || typeof raw.bouts !== 'object') return null;

  const bouts = raw.bouts as Record<string, unknown>;
  if (
    !isValidBoutRecord(bouts.elf) ||
    !isValidBoutRecord(bouts.reindeer) ||
    !isValidBoutRecord(bouts.santa)
  ) {
    return null;
  }

  const elf = sanitizeBout(bouts.elf);
  const reindeer = sanitizeBout(bouts.reindeer);
  const santa = sanitizeBout(bouts.santa);
  const totalScore = elf.score + reindeer.score + santa.score;
  const totalTimeSec =
    (Math.round(elf.timeSec * 10) +
      Math.round(reindeer.timeSec * 10) +
      Math.round(santa.timeSec * 10)) /
    10;
  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? raw.createdAt
      : 0;

  return {
    id: raw.id,
    createdAt,
    playerName,
    bouts: { elf, reindeer, santa },
    totalScore,
    totalTimeSec,
  };
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LeaderboardEntry[] = [];
    for (const item of parsed) {
      const entry = parseEntry(item);
      if (entry) valid.push(entry);
    }
    return sortLeaderboard(valid, 'score').slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota / privacy-mode errors so gameplay keeps working
  }
}
