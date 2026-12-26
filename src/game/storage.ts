import { PlayerProgress } from './types';

const STORAGE_KEY = 'sunfire_island_progress_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  wins: 0,
  matches: 0,
  totalKills: 0,
  bestKills: 0,
  bestPlacement: 0,
  shrinesUnlocked: 0,
  coins: 0,
  bestScore: 0,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      wins: Number(parsed.wins) || 0,
      matches: Number(parsed.matches) || 0,
      totalKills: Number(parsed.totalKills) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      bestPlacement: Number(parsed.bestPlacement) || 0,
      shrinesUnlocked: Number(parsed.shrinesUnlocked) || 0,
      coins: Number(parsed.coins) || 0,
      bestScore: Number(parsed.bestScore) || 0,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveMatchProgress(params: {
  won: boolean;
  kills: number;
  placement: number;
  shrines: number;
  coinsEarned: number;
  score: number;
}): PlayerProgress {
  const prev = loadProgress();
  const next: PlayerProgress = {
    wins: prev.wins + (params.won ? 1 : 0),
    matches: prev.matches + 1,
    totalKills: prev.totalKills + params.kills,
    bestKills: Math.max(prev.bestKills, params.kills),
    bestPlacement:
      prev.bestPlacement === 0
        ? params.placement
        : Math.min(prev.bestPlacement, params.placement),
    shrinesUnlocked: prev.shrinesUnlocked + params.shrines,
    coins: prev.coins + params.coinsEarned,
    bestScore: Math.max(prev.bestScore, params.score),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
  return next;
}
