import type { Difficulty, PuzzleProgress } from '../types';

export const PROGRESSION_STORAGE_KEY = 'cmp_progression_v1';

export interface ProgressionState {
  xp: number;
  matchesPlayed: number;
  matchesWon: number;
  checkmateWins: number;
  onlineWins: number;
  aiWinsByDifficulty: Record<Difficulty, number>;
  analyzedGames: number;
  used3DBoard: boolean;
  unlockedAchievements: Record<string, number>; // id -> unlocked timestamp
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  target: number;
  getProgress: (p: ProgressionState, puzzleProgress: PuzzleProgress, studiedCount: number) => number;
}

export interface RankInfo {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
}

export interface RewardEvent {
  gainedXp: number;
  label: string;
  leveledUp: boolean;
  newLevel?: number;
  newRankTitle?: string;
  unlockedTitles: string[];
}

const LEVEL_THRESHOLDS: Array<{ xp: number; title: string }> = [
  { xp: 0, title: 'Novice' },
  { xp: 100, title: 'Apprentice' },
  { xp: 250, title: 'Tactician' },
  { xp: 450, title: 'Club Player' },
  { xp: 700, title: 'Expert' },
  { xp: 1050, title: 'Candidate Master' },
  { xp: 1500, title: 'National Master' },
  { xp: 2100, title: 'International Master' },
  { xp: 2850, title: 'Grandmaster' },
  { xp: 3800, title: 'World Champion' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_win',
    title: 'First Victory',
    description: 'Win your first chess match.',
    xpReward: 75,
    target: 1,
    getProgress: (p) => p.matchesWon,
  },
  {
    id: 'checkmate_artist',
    title: 'Checkmate Artist',
    description: 'Win 3 matches by checkmate.',
    xpReward: 120,
    target: 3,
    getProgress: (p) => p.checkmateWins,
  },
  {
    id: 'giant_slayer',
    title: 'Tactician Rising',
    description: 'Defeat the Medium or stronger AI.',
    xpReward: 100,
    target: 1,
    getProgress: (p) =>
      p.aiWinsByDifficulty.medium +
      p.aiWinsByDifficulty.hard +
      p.aiWinsByDifficulty.expert +
      p.aiWinsByDifficulty.grandmaster,
  },
  {
    id: 'master_beater',
    title: 'Engine Breaker',
    description: 'Defeat the Expert or Grandmaster AI.',
    xpReward: 200,
    target: 1,
    getProgress: (p) => p.aiWinsByDifficulty.expert + p.aiWinsByDifficulty.grandmaster,
  },
  {
    id: 'gm_conqueror',
    title: 'Crown of Kings',
    description: 'Defeat the Grandmaster AI.',
    xpReward: 350,
    target: 1,
    getProgress: (p) => p.aiWinsByDifficulty.grandmaster,
  },
  {
    id: 'online_gladiator',
    title: 'Online Contender',
    description: 'Win an online multiplayer match.',
    xpReward: 150,
    target: 1,
    getProgress: (p) => p.onlineWins,
  },
  {
    id: 'veteran_player',
    title: 'Dedicated Competitor',
    description: 'Complete 10 chess matches.',
    xpReward: 140,
    target: 10,
    getProgress: (p) => p.matchesPlayed,
  },
  {
    id: 'puzzle_solver',
    title: 'Sharp Eye',
    description: 'Solve 5 tactical chess puzzles.',
    xpReward: 90,
    target: 5,
    getProgress: (_p, pz) => pz.solvedIds.length,
  },
  {
    id: 'daily_devotee',
    title: 'Daily Tactician',
    description: 'Solve today’s Daily Chess Puzzle.',
    xpReward: 80,
    target: 1,
    getProgress: (_p, pz) => (pz.dailySolvedDate ? 1 : 0),
  },
  {
    id: 'opening_scholar',
    title: 'Opening Scholar',
    description: 'Study 5 openings, gambits, or endgames.',
    xpReward: 90,
    target: 5,
    getProgress: (_p, _pz, studied) => studied,
  },
  {
    id: 'analyst',
    title: 'Deep Analyst',
    description: 'Run post-game move analysis once.',
    xpReward: 70,
    target: 1,
    getProgress: (p) => p.analyzedGames,
  },
  {
    id: 'explorer_3d',
    title: '3D Grandmaster',
    description: 'Play on the 3D chess board.',
    xpReward: 60,
    target: 1,
    getProgress: (p) => (p.used3DBoard ? 1 : 0),
  },
];

export function createInitialProgression(): ProgressionState {
  return {
    xp: 0,
    matchesPlayed: 0,
    matchesWon: 0,
    checkmateWins: 0,
    onlineWins: 0,
    aiWinsByDifficulty: {
      easy: 0,
      medium: 0,
      hard: 0,
      expert: 0,
      grandmaster: 0,
    },
    analyzedGames: 0,
    used3DBoard: false,
    unlockedAchievements: {},
  };
}

export function loadProgression(): ProgressionState {
  const base = createInitialProgression();
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    return {
      ...base,
      ...parsed,
      aiWinsByDifficulty: {
        ...base.aiWinsByDifficulty,
        ...(parsed.aiWinsByDifficulty ?? {}),
      },
      unlockedAchievements: { ...(parsed.unlockedAchievements ?? {}) },
    };
  } catch {
    return base;
  }
}

export function saveProgression(state: ProgressionState): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage limits
  }
}

export function getRankInfo(xp: number): RankInfo {
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i].xp) idx = i;
    else break;
  }
  const current = LEVEL_THRESHOLDS[idx];
  const next = LEVEL_THRESHOLDS[idx + 1];
  if (!next) {
    return {
      level: idx + 1,
      title: current.title,
      xpIntoLevel: xp - current.xp,
      xpForNextLevel: 0,
      progressPct: 100,
    };
  }
  const span = next.xp - current.xp;
  const into = Math.max(0, xp - current.xp);
  return {
    level: idx + 1,
    title: current.title,
    xpIntoLevel: into,
    xpForNextLevel: span,
    progressPct: Math.min(100, Math.round((into / span) * 100)),
  };
}

export function getMatchWinXp(mode: 'ai' | 'local' | 'online', difficulty?: Difficulty): number {
  if (mode === 'online') return 180;
  if (mode === 'local') return 75;
  switch (difficulty) {
    case 'grandmaster':
      return 350;
    case 'expert':
      return 220;
    case 'hard':
      return 150;
    case 'medium':
      return 100;
    case 'easy':
    default:
      return 60;
  }
}

export function applyProgressionReward(
  prev: ProgressionState,
  deltaXp: number,
  label: string,
  puzzleProgress: PuzzleProgress,
  studiedCount: number,
  patch?: (draft: ProgressionState) => void
): { next: ProgressionState; reward: RewardEvent } {
  const prevRank = getRankInfo(prev.xp);
  const next: ProgressionState = {
    ...prev,
    aiWinsByDifficulty: { ...prev.aiWinsByDifficulty },
    unlockedAchievements: { ...prev.unlockedAchievements },
  };
  if (patch) patch(next);

  let totalGain = Math.max(0, deltaXp);
  const unlockedTitles: string[] = [];
  const now = Date.now();

  for (const ach of ACHIEVEMENTS) {
    if (next.unlockedAchievements[ach.id]) continue;
    const progress = ach.getProgress(next, puzzleProgress, studiedCount);
    if (progress >= ach.target) {
      next.unlockedAchievements[ach.id] = now;
      totalGain += ach.xpReward;
      unlockedTitles.push(ach.title);
    }
  }

  next.xp = prev.xp + totalGain;
  const newRank = getRankInfo(next.xp);

  return {
    next,
    reward: {
      gainedXp: totalGain,
      label,
      leveledUp: newRank.level > prevRank.level,
      newLevel: newRank.level,
      newRankTitle: newRank.title,
      unlockedTitles,
    },
  };
}
