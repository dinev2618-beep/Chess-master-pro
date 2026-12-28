import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Award,
  BarChart3,
  BookOpen,
  Box,
  Clock,
  Cpu,
  Globe,
  History,
  Play,
  Puzzle,
  Store,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { GameView } from './components/GameView';
import { OnlineLobby } from './components/OnlineLobby';
import { AnalysisView } from './components/AnalysisView';
import { HistoryView } from './components/HistoryView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { PuzzlesView } from './components/PuzzlesView';
import { StrategyLibraryView } from './components/StrategyLibraryView';
import { ApkGuideModal } from './components/ApkGuideModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AnimeIntro } from './components/AnimeIntro';
import { RulesIntroOverlay } from './components/RulesIntroOverlay';
import type { BoardArrow } from './components/ChessBoard';
import {
  apiDeleteGame,
  apiFetchGames,
  apiFetchRooms,
  apiInitProfile,
  apiSaveAnalysis,
  apiSaveGame,
  apiUpdateProfile,
  getSessionToken,
} from './utils/api';
import { soundManager } from './utils/sound';
import { getDailyFeaturedStrategy } from './utils/openingDetector';
import {
  applyProgressionReward,
  getMatchWinXp,
  getRankInfo,
  loadProgression,
  saveProgression,
  type ProgressionState,
  type RewardEvent,
} from './utils/progression';
import { TRANSLATIONS } from './i18n';
import { createInitialPuzzleProgress } from './data/puzzles';
import { CHESS_LIBRARY } from './data/chessLibrary';
import type {
  AppTab,
  Difficulty,
  EngineMoveResponse,
  GameAnalysisResult,
  GameMode,
  OnlineRoomState,
  PieceColor,
  PieceType,
  PlayerProfile,
  PublicRoomListing,
  PuzzleProgress,
  SavedGameRecord,
  StrategyEntry,
  TimeControlMinutes,
  UserSettings,
} from './types';

const APP_BACKGROUND = '/assets/aistudio/file_00000000b6389211aa3ecdc379c45f00_25badd25.png';
const HERO_BACKDROP = '/assets/aistudio/file_0000000037b8820ab50cdb00f6d815b0_7ce187df.png';
const APP_EMBLEM = '/src/assets/images/chess_master_emblem_1798040616317.jpg';

const SETTINGS_KEY = 'cmp_settings_v1';
const PROFILE_ID_KEY = 'cmp_profile_id_v1';
const PUZZLE_PROGRESS_KEY = 'cmp_puzzles_v1';
const LOCAL_GAMES_KEY = 'cmp_local_games_v1';

const DEFAULT_SETTINGS: UserSettings = {
  language: 'en',
  boardTheme: 'obsidian-gold',
  soundEnabled: true,
  showCoordinates: true,
  showLegalMoves: true,
  autoFlipLocal: false,
  showEvalBar: true,
  showBestMoveArrow: true,
  analysisDepth: 2,
  boardMode: '2d',
};

const TIME_CONTROLS: TimeControlMinutes[] = [5, 10, 15, 30, 60, 0];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert', 'grandmaster'];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// Clones a Chess instance while preserving full move history, custom starting FEN,
// and exact position counts required for threefold repetition & 50-move draw rules.
function cloneChessWithHistory(source: Chess): Chess {
  const clone = new Chess();
  const pgn = source.pgn();
  if (pgn) {
    clone.loadPgn(pgn);
  }
  return clone;
}

// Exact FIDE repetition key: piece placement, turn, castling rights, en passant square.
function getPositionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

function getRepetitionCount(source: Chess): number {
  const targetKey = getPositionKey(source.fen());
  const replay = new Chess();
  const headers = source.getHeaders();
  if (headers.FEN) {
    try {
      replay.load(headers.FEN);
    } catch {
      // Fallback to standard starting position
    }
  }
  let count = getPositionKey(replay.fen()) === targetKey ? 1 : 0;
  for (const san of source.history()) {
    try {
      replay.move(san);
      if (getPositionKey(replay.fen()) === targetKey) count++;
    } catch {
      break;
    }
  }
  return count;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('play');
  const [settings, setSettings] = useState<UserSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<UserSettings>>(SETTINGS_KEY, {}),
  }));
  const [puzzleProgress, setPuzzleProgress] = useState<PuzzleProgress>(() =>
    loadJson<PuzzleProgress>(PUZZLE_PROGRESS_KEY, createInitialPuzzleProgress())
  );
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [rewardToast, setRewardToast] = useState<RewardEvent | null>(null);
  const [lastMatchXp, setLastMatchXp] = useState<number>(0);
  const rewardTimerRef = useRef<number | null>(null);
  const prevPuzzleSolvedCountRef = useRef<number>(puzzleProgress.solvedIds.length);

  const [profile, setProfile] = useState<PlayerProfile>({
    id: 'loading',
    username: 'Grandmaster',
    country: 'LK',
    rating: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    gamesPlayed: 0,
    createdAt: Date.now(),
  });
  const [showIntro, setShowIntro] = useState(true);
  const [showRulesIntro, setShowRulesIntro] = useState(false);
  const handleIntroFinish = useCallback(() => {
    setShowIntro(false);
    setShowRulesIntro(true);
  }, []);
  const handleRulesIntroFinish = useCallback(() => {
    setShowRulesIntro(false);
  }, []);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [apkModalTab, setApkModalTab] = useState<'install' | 'apk' | 'playstore'>('install');

  // Setup configuration state on Home screen
  const [setupMode, setSetupMode] = useState<'ai' | 'local'>('ai');
  const [setupDifficulty, setSetupDifficulty] = useState<Difficulty>('easy');
  const [setupSide, setSetupSide] = useState<'w' | 'b' | 'random'>('w');
  const [setupTc, setSetupTc] = useState<TimeControlMinutes>(30);

  // Active Local / AI game state
  const [inGame, setInGame] = useState(false);
  const [activeGameId, setActiveGameId] = useState<string>(`g_${Date.now()}`);
  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const [gameDifficulty, setGameDifficulty] = useState<Difficulty>('easy');
  const [chessObj, setChessObj] = useState<Chess>(() => new Chess());
  const [moves, setMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [timeControl, setTimeControl] = useState<TimeControlMinutes>(30);
  const [whiteMs, setWhiteMs] = useState(1800000);
  const [blackMs, setBlackMs] = useState(1800000);
  const [evalCp, setEvalCp] = useState(0);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [isEngineThinking, setIsEngineThinking] = useState(false);
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [gameOver, setGameOver] = useState<{ result: 'white' | 'black' | 'draw'; reason: string; ratingDelta?: number } | null>(null);
  const [illegalMoves, setIllegalMoves] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [illegalMoveWarning, setIllegalMoveWarning] = useState<string | null>(null);
  const illegalWarningTimerRef = useRef<number | null>(null);

  // Analysis view state
  const [analyzingGame, setAnalyzingGame] = useState<SavedGameRecord | null>(null);

  // History state
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() =>
    loadJson<SavedGameRecord[]>(LOCAL_GAMES_KEY, [])
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Online Multiplayer WebSocket state
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [isSearching, setIsSearching] = useState(false);
  const [searchingTc, setSearchingTc] = useState<TimeControlMinutes | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [openRooms, setOpenRooms] = useState<PublicRoomListing[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const wsReconnectTimerRef = useRef<number | null>(null);
  const profileIdRef = useRef<string>(profile.id);
  profileIdRef.current = profile.id;
  const isUnmountedRef = useRef(false);
  const engineWorkerRef = useRef<Worker | null>(null);
  const activeEngineReqIdRef = useRef<string>('');
  const activeEngineForHintRef = useRef<boolean>(false);
  const activeEngineDiffRef = useRef<Difficulty>('medium');
  const moveDelayTimerRef = useRef<number | null>(null);
  const chessRef = useRef<Chess>(chessObj);
  chessRef.current = chessObj;
  const applyLocalMoveRef = useRef<(from: string, to: string, promotion?: PieceType, isEngineMove?: boolean) => void>(() => {});
  const clockRef = useRef<number | null>(null);
  const lastClockTickRef = useRef<number>(Date.now());
  const lowTimeBeepedRef = useRef<boolean>(false);
  const timeoutHandledRef = useRef<boolean>(false);
  const whiteMsRef = useRef<number>(whiteMs);
  const blackMsRef = useRef<number>(blackMs);
  whiteMsRef.current = whiteMs;
  blackMsRef.current = blackMs;

  const t = TRANSLATIONS[settings.language];

  // Sync sound preference
  useEffect(() => {
    soundManager.setEnabled(settings.soundEnabled);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  // Allow free rotation in both portrait and landscape modes
  useEffect(() => {
    const orientationApi = (
      typeof window !== 'undefined' && 'screen' in window
        ? (window.screen.orientation as (ScreenOrientation & { unlock?: () => void }) | undefined)
        : undefined
    );
    try {
      orientationApi?.unlock?.();
    } catch {
      // Ignore if orientation unlock is unsupported in the current browsing context.
    }
  }, []);

  useEffect(() => {
    saveProgression(progression);
  }, [progression]);

  const getStudiedCount = useCallback((): number => {
    try {
      const raw = localStorage.getItem('cmp_studied_strategies_v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }, []);

  const grantReward = useCallback(
    (deltaXp: number, label: string, patch?: (draft: ProgressionState) => void): number => {
      let gained = 0;
      setProgression((prev) => {
        const { next, reward } = applyProgressionReward(
          prev,
          deltaXp,
          label,
          puzzleProgress,
          getStudiedCount(),
          patch
        );
        gained = reward.gainedXp;
        setRewardToast(reward);
        if (rewardTimerRef.current) window.clearTimeout(rewardTimerRef.current);
        rewardTimerRef.current = window.setTimeout(() => {
          setRewardToast(null);
        }, 4200);
        return next;
      });
      return gained;
    },
    [getStudiedCount, puzzleProgress]
  );

  // Reward XP when solving tactical chess puzzles
  useEffect(() => {
    const cur = puzzleProgress.solvedIds.length;
    if (cur > prevPuzzleSolvedCountRef.current) {
      const delta = cur - prevPuzzleSolvedCountRef.current;
      prevPuzzleSolvedCountRef.current = cur;
      grantReward(delta * 35, 'Puzzle Solved');
    }
  }, [puzzleProgress.solvedIds.length, grantReward]);

  useEffect(() => {
    return () => {
      if (rewardTimerRef.current) window.clearTimeout(rewardTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(puzzleProgress));
    } catch {
      // ignore
    }
  }, [puzzleProgress]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(savedGames.slice(0, 50)));
    } catch {
      // ignore
    }
  }, [savedGames]);

  // Initialize profile against backend & fetch saved games
  useEffect(() => {
    const existingId = (() => {
      try {
        return localStorage.getItem(PROFILE_ID_KEY) || undefined;
      } catch {
        return undefined;
      }
    })();

    apiInitProfile(existingId)
      .then(({ profile: loaded }) => {
        setProfile(loaded);
        try {
          localStorage.setItem(PROFILE_ID_KEY, loaded.id);
        } catch {
          // ignore
        }
        apiFetchGames()
          .then((g) => {
            if (g.length > 0) setSavedGames(g);
          })
          .catch(() => {});
      })
      .catch(() => {});

    apiFetchRooms()
      .then(setOpenRooms)
      .catch(() => {});
  }, []);

  // Connect WebSocket once authenticated token exists
  const connectWebSocket = useCallback(() => {
    const token = getSessionToken();
    if (!token) return;
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'auth:ok') {
          setWsStatus('connected');
          setOpenRooms(msg.openRooms ?? []);
          setOnlineError(null);
        } else if (msg.type === 'rooms:updated') {
          setOpenRooms(msg.openRooms ?? []);
        } else if (msg.type === 'queue:searching') {
          setIsSearching(true);
          setSearchingTc(msg.timeControlMinutes);
        } else if (msg.type === 'queue:cancelled') {
          setIsSearching(false);
          setSearchingTc(null);
        } else if (msg.type === 'room:created') {
          setOnlineRoom(msg.room);
          setOnlineError(null);
        } else if (msg.type === 'game:started') {
          setIsSearching(false);
          setSearchingTc(null);
          setOnlineError(null);
          const rm = msg.room as OnlineRoomState;
          setOnlineRoom(rm);
          const myColor: PieceColor = rm.white?.id === profileIdRef.current ? 'w' : 'b';
          setGameMode('online');
          setPlayerColor(myColor);
          setOrientation(myColor);
          setInGame(true);
          setAnalyzingGame(null);
          setGameOver(null);
          setIllegalMoves(rm.illegalMoves ?? { w: 0, b: 0 });
          setIllegalMoveWarning(null);
          setHintArrow(null);
          soundManager.notify();
        } else if (msg.type === 'game:illegal_move') {
          const rm = msg.room as OnlineRoomState;
          setOnlineRoom(rm);
          if (rm.illegalMoves) setIllegalMoves(rm.illegalMoves);
          soundManager.lowTime();
          const myColor: PieceColor = rm.white?.id === profileIdRef.current ? 'w' : 'b';
          const illegalBy: PieceColor = msg.illegalBy === 'w' || msg.illegalBy === 'b' ? msg.illegalBy : myColor;
          const strikeCount = rm.illegalMoves?.[illegalBy] ?? 1;
          const msgText =
            illegalBy === myColor
              ? `Illegal move (${strikeCount}/2) — 1 more loses`
              : `Opponent illegal move (${strikeCount}/2)`;
          setIllegalMoveWarning(msgText);
          if (illegalWarningTimerRef.current) window.clearTimeout(illegalWarningTimerRef.current);
          illegalWarningTimerRef.current = window.setTimeout(() => setIllegalMoveWarning(null), 3200);
        } else if (msg.type === 'game:state') {
          const rm = msg.room as OnlineRoomState;
          setOnlineRoom((prev) => {
            if (prev && rm.moves.length > prev.moves.length) {
              const lastSan = rm.moves[rm.moves.length - 1];
              if (lastSan.includes('x')) soundManager.capture();
              else if (lastSan.startsWith('O-O')) soundManager.castle();
              else soundManager.move();
            }
            return rm;
          });
        } else if (msg.type === 'game:clock') {
          setOnlineRoom((prev) =>
            prev && prev.code === msg.code ? { ...prev, whiteMs: msg.whiteMs, blackMs: msg.blackMs } : prev
          );
        } else if (msg.type === 'game:ended') {
          const rm = msg.room as OnlineRoomState;
          setOnlineRoom(rm);
          const myColor: PieceColor = rm.white?.id === profileIdRef.current ? 'w' : 'b';
          const delta = myColor === 'w' ? rm.whiteRatingDelta : rm.blackRatingDelta;
          setGameOver({
            result: rm.result ?? 'draw',
            reason: rm.resultReason ?? 'completed',
            ratingDelta: delta,
          });
          const won = (rm.result === 'white' && myColor === 'w') || (rm.result === 'black' && myColor === 'b');
          if (rm.result === 'draw') {
            soundManager.draw();
            const earned = 40;
            setLastMatchXp(earned);
            grantReward(earned, 'Online Draw', (d) => { d.matchesPlayed++; });
          } else if (won) {
            if (rm.resultReason === 'checkmate') soundManager.checkmate();
            else soundManager.victory();
            const earned = getMatchWinXp('online');
            setLastMatchXp(earned);
            grantReward(earned, 'Online Victory', (d) => {
              d.matchesPlayed++;
              d.matchesWon++;
              d.onlineWins++;
              if (rm.resultReason === 'checkmate') d.checkmateWins++;
            });
          } else {
            soundManager.defeat();
            const earned = 20;
            setLastMatchXp(earned);
            grantReward(earned, 'Match Completed', (d) => { d.matchesPlayed++; });
          }
          // Refresh profile rating & saved games
          apiInitProfile(profileIdRef.current).then(({ profile: p }) => setProfile(p)).catch(() => {});
          apiFetchGames().then(setSavedGames).catch(() => {});
        } else if (msg.type === 'error') {
          setOnlineError(msg.message || 'Connection error.');
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onclose = () => {
      if (isUnmountedRef.current) return;
      setWsStatus('reconnecting');
      if (wsReconnectTimerRef.current) window.clearTimeout(wsReconnectTimerRef.current);
      wsReconnectTimerRef.current = window.setTimeout(() => {
        wsReconnectTimerRef.current = null;
        if (!isUnmountedRef.current) connectWebSocket();
      }, 2200);
    };
  }, [grantReward]);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      if (wsReconnectTimerRef.current) window.clearTimeout(wsReconnectTimerRef.current);
      if (illegalWarningTimerRef.current) window.clearTimeout(illegalWarningTimerRef.current);
      try {
        wsRef.current?.close();
      } catch {
        // ignore close error
      }
      wsRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (profile.id !== 'loading') {
      connectWebSocket();
    }
  }, [profile.id, connectWebSocket]);

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  // Cancel any in-flight engine search cleanly
  const cancelEngineSearch = useCallback((terminateBusy = false) => {
    const hadActive = activeEngineReqIdRef.current !== '';
    activeEngineReqIdRef.current = '';
    if (moveDelayTimerRef.current !== null) {
      window.clearTimeout(moveDelayTimerRef.current);
      moveDelayTimerRef.current = null;
    }
    if (terminateBusy && hadActive && engineWorkerRef.current) {
      engineWorkerRef.current.terminate();
      engineWorkerRef.current = null;
    }
    setIsEngineThinking(false);
  }, []);

  // Lazily create & reuse a single persistent AI Engine Web Worker for zero startup delay
  const getOrCreateEngineWorker = useCallback((): Worker => {
    if (engineWorkerRef.current) return engineWorkerRef.current;
    const worker = new Worker(new URL('./engine/engineWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<EngineMoveResponse>) => {
      const msg = event.data;
      if (!activeEngineReqIdRef.current || msg.id !== activeEngineReqIdRef.current) return;
      const forHint = activeEngineForHintRef.current;
      const diff = activeEngineDiffRef.current;
      activeEngineReqIdRef.current = '';

      if (typeof msg.score === 'number') setEvalCp(msg.score);
      setEvalMate(msg.mate ?? null);

      if (msg.move) {
        if (forHint) {
          setHintArrow({ from: msg.move.from, to: msg.move.to, color: 'gold' });
        } else {
          const mv = msg.move;
          moveDelayTimerRef.current = window.setTimeout(() => {
            moveDelayTimerRef.current = null;
            applyLocalMoveRef.current(mv.from, mv.to, mv.promotion as PieceType | undefined, true);
            setIsEngineThinking(false);
          }, diff === 'easy' ? 60 : 40);
        }
      } else {
        setIsEngineThinking(false);
      }
    };

    worker.onerror = () => {
      activeEngineReqIdRef.current = '';
      setIsEngineThinking(false);
    };

    engineWorkerRef.current = worker;
    return worker;
  }, []);

  useEffect(() => {
    return () => {
      if (moveDelayTimerRef.current !== null) window.clearTimeout(moveDelayTimerRef.current);
      engineWorkerRef.current?.terminate();
      engineWorkerRef.current = null;
    };
  }, []);

  // Dedicated AI Engine Web Worker request (reuses warm worker)
  const requestEngineMove = useCallback(
    (fen: string, diff: Difficulty, forHint = false) => {
      if (!forHint) setIsEngineThinking(true);
      if (moveDelayTimerRef.current !== null) {
        window.clearTimeout(moveDelayTimerRef.current);
        moveDelayTimerRef.current = null;
      }

      try {
        const worker = getOrCreateEngineWorker();
        const reqId = `mv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        activeEngineReqIdRef.current = reqId;
        activeEngineForHintRef.current = forHint;
        activeEngineDiffRef.current = diff;

        worker.postMessage({
          type: 'bestmove',
          id: reqId,
          fen,
          difficulty: forHint ? 'grandmaster' : diff,
        });
      } catch {
        activeEngineReqIdRef.current = '';
        setIsEngineThinking(false);
      }
    },
    [getOrCreateEngineWorker]
  );

  // Persist current local/AI game record
  const persistCurrentGame = useCallback(
    async (
      c: Chess,
      moveList: string[],
      wMs: number,
      bMs: number,
      status: 'in_progress' | 'completed',
      result?: 'white' | 'black' | 'draw',
      reason?: string
    ): Promise<SavedGameRecord> => {
      const diffName =
        gameDifficulty === 'grandmaster'
          ? 'Grandmaster Engine'
          : gameDifficulty === 'expert'
          ? 'Expert Engine'
          : gameDifficulty === 'hard'
          ? 'Hard Engine'
          : gameDifficulty === 'medium'
          ? 'Medium Engine'
          : 'Easy Engine';
      const wName = gameMode === 'ai' ? (playerColor === 'w' ? profile.username : diffName) : 'White';
      const bName = gameMode === 'ai' ? (playerColor === 'b' ? profile.username : diffName) : 'Black';

      const payload: SavedGameRecord = {
        id: activeGameId,
        ownerId: profile.id,
        mode: gameMode,
        difficulty: gameMode === 'ai' ? gameDifficulty : undefined,
        whiteName: wName,
        blackName: bName,
        whiteRating: gameMode === 'ai' && playerColor === 'w' ? profile.rating : undefined,
        blackRating: gameMode === 'ai' && playerColor === 'b' ? profile.rating : undefined,
        playerColor,
        timeControlMinutes: timeControl,
        pgn: c.pgn(),
        fen: c.fen(),
        moves: moveList,
        whiteMs: Math.round(wMs),
        blackMs: Math.round(bMs),
        status,
        result,
        resultReason: reason,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      setSavedGames((prev) => {
        const rest = prev.filter((g) => g.id !== payload.id);
        return [payload, ...rest];
      });
      setIsSaved(true);

      try {
        const res = await apiSaveGame(payload);
        if (res.profile) setProfile(res.profile);
        return res.game;
      } catch {
        return payload;
      }
    },
    [activeGameId, gameDifficulty, gameMode, playerColor, profile.id, profile.rating, profile.username, timeControl]
  );

  // Check game over after a local/AI move
  const checkLocalGameOver = useCallback(
    (c: Chess, moveList: string[], wMs: number, bMs: number): boolean => {
      let res: 'white' | 'black' | 'draw' | null = null;
      let reason = '';
      if (c.isCheckmate()) {
        res = c.turn() === 'w' ? 'black' : 'white';
        reason = 'checkmate';
      } else if (c.isStalemate()) {
        res = 'draw';
        reason = 'stalemate';
      } else if (c.isInsufficientMaterial()) {
        res = 'draw';
        reason = 'insufficient_material';
      } else if (c.isThreefoldRepetition() || getRepetitionCount(c) >= 3) {
        res = 'draw';
        reason = 'repetition';
      } else if (c.isDraw()) {
        res = 'draw';
        reason = 'fifty_move';
      }

      if (!res) return false;
      setGameOver({ result: res, reason });
      if (res === 'draw') {
        soundManager.draw();
        const earned = 40;
        setLastMatchXp(earned);
        grantReward(earned, 'Match Draw', (d) => { d.matchesPlayed++; });
      } else if (gameMode === 'local') {
        if (reason === 'checkmate') soundManager.checkmate();
        else soundManager.victory();
        const earned = getMatchWinXp('local');
        setLastMatchXp(earned);
        grantReward(earned, 'Match Victory', (d) => {
          d.matchesPlayed++;
          d.matchesWon++;
          if (reason === 'checkmate') d.checkmateWins++;
        });
      } else if ((res === 'white' && playerColor === 'w') || (res === 'black' && playerColor === 'b')) {
        if (reason === 'checkmate') soundManager.checkmate();
        else soundManager.victory();
        const earned = getMatchWinXp('ai', gameDifficulty);
        setLastMatchXp(earned);
        grantReward(earned, reason === 'checkmate' ? 'Checkmate Victory!' : 'Victory!', (d) => {
          d.matchesPlayed++;
          d.matchesWon++;
          d.aiWinsByDifficulty[gameDifficulty] = (d.aiWinsByDifficulty[gameDifficulty] ?? 0) + 1;
          if (reason === 'checkmate') d.checkmateWins++;
        });
      } else {
        soundManager.defeat();
        const earned = 20;
        setLastMatchXp(earned);
        grantReward(earned, 'Match Completed', (d) => { d.matchesPlayed++; });
      }
      persistCurrentGame(c, moveList, wMs, bMs, 'completed', res, reason);
      return true;
    },
    [gameDifficulty, gameMode, grantReward, persistCurrentGame, playerColor]
  );

  // Apply move for AI or Local 2-player games
  const applyLocalMove = useCallback(
    (from: string, to: string, promotion?: PieceType, isEngineMove = false) => {
      if (gameOver) return;
      const next = cloneChessWithHistory(chessRef.current);
      try {
        const mv = next.move({ from: from as Square, to: to as Square, promotion });
        if (!mv) return;

        chessRef.current = next;
        setChessObj(next);
        setHintArrow(null);
        setIsSaved(false);
        setLastMove({ from: mv.from, to: mv.to });

        const updatedMoves = [...moves, mv.san];
        setMoves(updatedMoves);

        if (mv.flags.includes('k') || mv.flags.includes('q')) soundManager.castle();
        else if (mv.promotion) soundManager.promote();
        else if (mv.captured) soundManager.capture();
        else soundManager.move();

        const ended = checkLocalGameOver(next, updatedMoves, whiteMs, blackMs);
        if (ended) {
          cancelEngineSearch(false);
        } else {
          if (gameMode === 'local' && settings.autoFlipLocal) {
            setOrientation(next.turn() as PieceColor);
          }
          if (gameMode === 'ai' && !isEngineMove && next.turn() !== playerColor) {
            requestEngineMove(next.fen(), gameDifficulty, false);
          }
        }
      } catch {
        // Ignore invalid moves safely
      }
    },
    [blackMs, cancelEngineSearch, checkLocalGameOver, gameDifficulty, gameMode, gameOver, moves, playerColor, requestEngineMove, settings.autoFlipLocal, whiteMs]
  );

  applyLocalMoveRef.current = applyLocalMove;

  // Unified move handler for active board
  const handleBoardMove = (from: string, to: string, promotion?: PieceType) => {
    if (gameOver) return;
    if (gameMode === 'online' && onlineRoom) {
      sendWs({ type: 'game:move', code: onlineRoom.code, from, to, promotion });
      return;
    }
    if (gameMode === 'ai' && (isEngineThinking || chessObj.turn() !== playerColor)) return;
    applyLocalMove(from, to, promotion, false);
  };

  // Enforce 2-illegal-move loss rule across AI, local, and online multiplayer
  const handleIllegalMove = useCallback(
    (from: string, to: string, color: PieceColor) => {
      if (gameOver) return;
      if (gameMode === 'online' && onlineRoom) {
        sendWs({ type: 'game:move', code: onlineRoom.code, from, to });
        return;
      }
      if (gameMode === 'ai' && (isEngineThinking || chessObj.turn() !== playerColor)) return;

      const nextCount = (illegalMoves[color] ?? 0) + 1;
      const updated = { ...illegalMoves, [color]: nextCount };
      setIllegalMoves(updated);

      if (illegalWarningTimerRef.current) window.clearTimeout(illegalWarningTimerRef.current);

      if (nextCount >= 2) {
        cancelEngineSearch(true);
        setIllegalMoveWarning(null);
        const winner: 'white' | 'black' = color === 'w' ? 'black' : 'white';
        setGameOver({ result: winner, reason: 'illegal_moves' });
        if (gameMode === 'ai') {
          soundManager.defeat();
          const earned = 10;
          setLastMatchXp(earned);
          grantReward(earned, 'Match Completed', (d) => { d.matchesPlayed++; });
        } else {
          soundManager.victory();
          const earned = getMatchWinXp('local');
          setLastMatchXp(earned);
          grantReward(earned, 'Match Victory', (d) => {
            d.matchesPlayed++;
            d.matchesWon++;
          });
        }
        persistCurrentGame(chessRef.current, moves, whiteMs, blackMs, 'completed', winner, 'illegal_moves');
      } else {
        soundManager.lowTime();
        const label = gameMode === 'local' ? (color === 'w' ? t.white : t.black) : 'You';
        setIllegalMoveWarning(`${label}: Illegal move (1/2) — 1 more loses`);
        illegalWarningTimerRef.current = window.setTimeout(() => setIllegalMoveWarning(null), 3200);
      }
    },
    [blackMs, cancelEngineSearch, chessObj, gameMode, gameOver, grantReward, illegalMoves, isEngineThinking, moves, onlineRoom, persistCurrentGame, playerColor, t.black, t.white, whiteMs]
  );

  // Clean timeout handler (runs outside React state updaters to save history & XP reliably)
  const handleLocalTimeout = useCallback(
    (loser: PieceColor, finalWhiteMs: number, finalBlackMs: number) => {
      if (timeoutHandledRef.current || gameOver) return;
      timeoutHandledRef.current = true;
      cancelEngineSearch(true);
      const winner: 'white' | 'black' = loser === 'w' ? 'black' : 'white';
      setGameOver({ result: winner, reason: 'timeout' });

      const playerWon =
        gameMode === 'local' ||
        (winner === 'white' && playerColor === 'w') ||
        (winner === 'black' && playerColor === 'b');

      if (playerWon) {
        soundManager.victory();
        const earned = getMatchWinXp(gameMode === 'local' ? 'local' : 'ai', gameDifficulty);
        setLastMatchXp(earned);
        grantReward(earned, 'Time Victory', (d) => {
          d.matchesPlayed++;
          d.matchesWon++;
        });
      } else {
        soundManager.defeat();
        const earned = 15;
        setLastMatchXp(earned);
        grantReward(earned, 'Match Completed', (d) => {
          d.matchesPlayed++;
        });
      }

      persistCurrentGame(chessRef.current, moves, finalWhiteMs, finalBlackMs, 'completed', winner, 'timeout');
    },
    [cancelEngineSearch, gameDifficulty, gameMode, gameOver, grantReward, moves, persistCurrentGame, playerColor]
  );

  // Local / AI chess clock loop
  useEffect(() => {
    if (!inGame || gameMode === 'online' || gameOver || timeControl === 0 || moves.length === 0) {
      if (clockRef.current) window.clearInterval(clockRef.current);
      return;
    }
    lastClockTickRef.current = Date.now();
    clockRef.current = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastClockTickRef.current;
      lastClockTickRef.current = now;
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        const nextW = Math.max(0, whiteMsRef.current - elapsed);
        if (nextW < 10000 && nextW > 0 && !lowTimeBeepedRef.current) {
          soundManager.lowTime();
          lowTimeBeepedRef.current = true;
        }
        whiteMsRef.current = nextW;
        setWhiteMs(nextW);
        if (nextW === 0) {
          if (clockRef.current) window.clearInterval(clockRef.current);
          handleLocalTimeout('w', 0, blackMsRef.current);
        }
      } else {
        const nextB = Math.max(0, blackMsRef.current - elapsed);
        if (nextB < 10000 && nextB > 0 && !lowTimeBeepedRef.current) {
          soundManager.lowTime();
          lowTimeBeepedRef.current = true;
        }
        blackMsRef.current = nextB;
        setBlackMs(nextB);
        if (nextB === 0) {
          if (clockRef.current) window.clearInterval(clockRef.current);
          handleLocalTimeout('b', whiteMsRef.current, 0);
        }
      }
    }, 200);

    return () => {
      if (clockRef.current) window.clearInterval(clockRef.current);
    };
  }, [inGame, gameMode, gameOver, timeControl, moves.length, handleLocalTimeout]);

  // Start a new AI or Local 2-player game
  const startNewGame = (mode: 'ai' | 'local', diff: Difficulty = setupDifficulty, sideChoice: 'w' | 'b' | 'random' = setupSide, tc: TimeControlMinutes = setupTc) => {
    cancelEngineSearch(true);
    const chosenColor: PieceColor =
      mode === 'local' ? 'w' : sideChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sideChoice;
    const fresh = new Chess();
    const initMs = tc === 0 ? 0 : tc * 60 * 1000;

    setActiveGameId(`g_${Date.now()}`);
    setGameMode(mode);
    setGameDifficulty(diff);
    chessRef.current = fresh;
    setChessObj(fresh);
    setMoves([]);
    setLastMove(null);
    setPlayerColor(chosenColor);
    setOrientation(chosenColor);
    setTimeControl(tc);
    setWhiteMs(initMs);
    setBlackMs(initMs);
    setEvalCp(0);
    setEvalMate(null);
    setIsEngineThinking(false);
    setHintArrow(null);
    setIsSaved(false);
    setGameOver(null);
    setIllegalMoves({ w: 0, b: 0 });
    setIllegalMoveWarning(null);
    setAnalyzingGame(null);
    setOnlineRoom(null);
    setInGame(true);
    lowTimeBeepedRef.current = false;
    timeoutHandledRef.current = false;

    if (mode === 'ai' && chosenColor === 'b') {
      requestEngineMove(fresh.fen(), diff, false);
    }
  };

  // Resume a saved game
  const handleResumeSavedGame = (g: SavedGameRecord) => {
    cancelEngineSearch(true);
    const c = new Chess();
    if (g.pgn) {
      try {
        c.loadPgn(g.pgn);
      } catch {
        for (const san of g.moves) {
          try {
            c.move(san);
          } catch {
            break;
          }
        }
      }
    } else {
      for (const san of g.moves) {
        try {
          c.move(san);
        } catch {
          break;
        }
      }
    }
    const hist = c.history({ verbose: true });
    const prev = hist[hist.length - 1];
    setActiveGameId(g.id);
    setGameMode(g.mode === 'online' ? 'local' : g.mode);
    setGameDifficulty(g.difficulty ?? 'medium');
    chessRef.current = c;
    setChessObj(c);
    setMoves([...g.moves]);
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setPlayerColor(g.playerColor);
    setOrientation(g.playerColor);
    setTimeControl(g.timeControlMinutes);
    setWhiteMs(g.whiteMs);
    setBlackMs(g.blackMs);
    setEvalCp(0);
    setEvalMate(null);
    setGameOver(null);
    setIllegalMoves({ w: 0, b: 0 });
    setIllegalMoveWarning(null);
    setHintArrow(null);
    setIsSaved(true);
    setAnalyzingGame(null);
    setInGame(true);
    setActiveTab('play');
    lowTimeBeepedRef.current = false;
    timeoutHandledRef.current = false;

    if (g.mode === 'ai' && c.turn() !== g.playerColor && !c.isGameOver()) {
      requestEngineMove(c.fen(), g.difficulty ?? 'medium', false);
    }
  };

  // Start practicing any opening, gambit, middlegame, or endgame position vs GM Engine
  const handlePracticeStrategy = (
    entry: StrategyEntry,
    currentFen: string,
    playedMoves: string[],
    difficultyOverride: Difficulty = 'grandmaster'
  ) => {
    cancelEngineSearch(true);
    let c: Chess;
    let activeMoves: string[] = [];
    if (entry.fen) {
      try {
        c = new Chess(currentFen);
      } catch {
        c = new Chess(entry.fen);
      }
    } else {
      c = new Chess();
      for (const san of playedMoves) {
        try {
          if (c.move(san)) activeMoves.push(san);
        } catch {
          break;
        }
      }
    }
    const hist = c.history({ verbose: true });
    const prev = hist[hist.length - 1];
    const initMs = setupTc === 0 ? 0 : setupTc * 60 * 1000;

    setActiveGameId(`g_prac_${Date.now()}`);
    setGameMode('ai');
    setGameDifficulty(difficultyOverride);
    chessRef.current = c;
    setChessObj(c);
    setMoves(activeMoves);
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setPlayerColor(entry.side);
    setOrientation(entry.side);
    setTimeControl(setupTc);
    setWhiteMs(initMs);
    setBlackMs(initMs);
    setEvalCp(0);
    setEvalMate(null);
    setHintArrow(null);
    setIsSaved(false);
    setGameOver(null);
    setIllegalMoves({ w: 0, b: 0 });
    setIllegalMoveWarning(null);
    setAnalyzingGame(null);
    setOnlineRoom(null);
    setInGame(true);
    setActiveTab('play');
    lowTimeBeepedRef.current = false;
    timeoutHandledRef.current = false;

    if (c.turn() !== entry.side && !c.isGameOver()) {
      requestEngineMove(c.fen(), difficultyOverride, false);
    }
  };

  // Open current or saved game in Post-Game Analysis Studio
  const handleOpenAnalysis = async (targetGame?: SavedGameRecord) => {
    if (targetGame) {
      setAnalyzingGame(targetGame);
      setInGame(false);
      return;
    }

    if (gameMode === 'online' && onlineRoom) {
      const record: SavedGameRecord = {
        id: `online_${onlineRoom.code}`,
        ownerId: profile.id,
        mode: 'online',
        whiteName: onlineRoom.white?.username ?? 'White',
        blackName: onlineRoom.black?.username ?? 'Black',
        whiteRating: onlineRoom.white?.rating,
        blackRating: onlineRoom.black?.rating,
        playerColor,
        timeControlMinutes: onlineRoom.timeControlMinutes,
        pgn: onlineRoom.pgn,
        fen: onlineRoom.fen,
        moves: [...onlineRoom.moves],
        whiteMs: onlineRoom.whiteMs,
        blackMs: onlineRoom.blackMs,
        status: onlineRoom.status === 'finished' ? 'completed' : 'in_progress',
        result: onlineRoom.result ?? undefined,
        resultReason: onlineRoom.resultReason ?? undefined,
        createdAt: onlineRoom.createdAt,
        updatedAt: Date.now(),
      };
      setAnalyzingGame(record);
      setInGame(false);
      return;
    }

    const saved = await persistCurrentGame(
      chessObj,
      moves,
      whiteMs,
      blackMs,
      gameOver ? 'completed' : 'in_progress',
      gameOver?.result,
      gameOver?.reason
    );
    setAnalyzingGame(saved);
    setInGame(false);
  };

  const handleUndo = () => {
    if (gameMode === 'online' && onlineRoom) {
      sendWs({ type: 'game:undo_request', code: onlineRoom.code });
      return;
    }
    if (isEngineThinking || moves.length === 0) return;

    const next = cloneChessWithHistory(chessRef.current);
    const countToUndo = gameMode === 'ai' && next.turn() === playerColor && moves.length >= 2 ? 2 : 1;
    let undoneCount = 0;
    for (let i = 0; i < countToUndo; i++) {
      if (next.undo()) undoneCount++;
    }
    if (undoneCount === 0) return;
    const hist = next.history({ verbose: true });
    const prev = hist[hist.length - 1];
    chessRef.current = next;
    setChessObj(next);
    setMoves(moves.slice(0, moves.length - undoneCount));
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    setHintArrow(null);
    setGameOver(null);
  };

  const handleResign = () => {
    if (gameMode === 'online' && onlineRoom) {
      sendWs({ type: 'game:resign', code: onlineRoom.code });
      return;
    }
    cancelEngineSearch(true);
    const loser = gameMode === 'local' ? chessObj.turn() : playerColor;
    const winner: 'white' | 'black' = loser === 'w' ? 'black' : 'white';
    setGameOver({ result: winner, reason: 'resignation' });
    soundManager.defeat();
    const earned = 10;
    setLastMatchXp(earned);
    grantReward(earned, 'Match Completed', (d) => { d.matchesPlayed++; });
    persistCurrentGame(chessObj, moves, whiteMs, blackMs, 'completed', winner, 'resignation');
  };

  const refreshHistory = useCallback(() => {
    setHistoryLoading(true);
    setHistoryError(null);
    apiFetchGames()
      .then((g) => {
        setSavedGames(g);
      })
      .catch(() => {
        // Fallback smoothly to already-loaded local cache
      })
      .finally(() => setHistoryLoading(false));
  }, []);

  const handleDeleteGame = async (id: string) => {
    setSavedGames((prev) => prev.filter((g) => g.id !== id));
    try {
      await apiDeleteGame(id);
    } catch {
      // ignore
    }
  };

  const handleAnalysisSaved = (gameId: string, analysis: GameAnalysisResult) => {
    setSavedGames((prev) => prev.map((g) => (g.id === gameId ? { ...g, analysis } : g)));
    setAnalyzingGame((prev) => (prev && prev.id === gameId ? { ...prev, analysis } : prev));
    apiSaveAnalysis(gameId, analysis).catch(() => {});
    grantReward(30, 'Game Analyzed', (d) => { d.analyzedGames++; });
  };

  const handleToggleBoardMode = useCallback(
    (mode: '2d' | '3d') => {
      setSettings((prev) => ({ ...prev, boardMode: mode }));
      if (mode === '3d' && !progression.used3DBoard) {
        grantReward(30, '3D Board Unlocked', (d) => { d.used3DBoard = true; });
      }
    },
    [grantReward, progression.used3DBoard]
  );

  const latestInProgress = useMemo(
    () => savedGames.find((g) => g.status === 'in_progress' && g.moves.length > 0),
    [savedGames]
  );

  const dailyStrategy = useMemo(() => getDailyFeaturedStrategy(), []);

  const studiedCount = useMemo(() => getStudiedCount(), [activeTab, getStudiedCount]);

  const rankInfo = useMemo(() => getRankInfo(progression.xp), [progression.xp]);

  const totalDecided = profile.wins + profile.losses + profile.draws;
  const winRate = totalDecided > 0 ? Math.round((profile.wins / totalDecided) * 100) : 0;
  const viewKey = analyzingGame ? `analysis-${analyzingGame.id}` : inGame ? `game-${gameMode}-${activeGameId}` : `tab-${activeTab}`;

  const activeRepetitionCount = useMemo(() => {
    if (gameMode === 'online' && onlineRoom) {
      try {
        const oc = new Chess();
        if (onlineRoom.pgn) {
          oc.loadPgn(onlineRoom.pgn);
        } else {
          for (const san of onlineRoom.moves) oc.move(san);
        }
        return getRepetitionCount(oc);
      } catch {
        return 1;
      }
    }
    return getRepetitionCount(chessObj);
  }, [gameMode, onlineRoom, chessObj]);

  // Derived active game props (works seamlessly for online & local/AI!)
  const activeWhiteName =
    gameMode === 'online' && onlineRoom
      ? onlineRoom.white?.username ?? t.white
      : gameMode === 'ai'
      ? playerColor === 'w'
        ? profile.username
        : `${t[gameDifficulty]} Engine`
      : t.white;

  const activeBlackName =
    gameMode === 'online' && onlineRoom
      ? onlineRoom.black?.username ?? t.black
      : gameMode === 'ai'
      ? playerColor === 'b'
        ? profile.username
        : `${t[gameDifficulty]} Engine`
      : t.black;

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'play', label: t.navPlay, icon: <Swords className="h-[19px] w-[19px]" /> },
    { id: 'online', label: t.navOnline, icon: <Globe className="h-[19px] w-[19px]" /> },
    { id: 'puzzles', label: t.navPuzzles, icon: <Puzzle className="h-[19px] w-[19px]" /> },
    { id: 'learn', label: t.navLearn, icon: <BookOpen className="h-[19px] w-[19px]" /> },
    { id: 'history', label: t.navHistory, icon: <History className="h-[19px] w-[19px]" /> },
    { id: 'leaderboard', label: t.navLeaderboard, icon: <Trophy className="h-[19px] w-[19px]" /> },
  ];

  const handleNavClick = (tab: AppTab) => {
    setActiveTab(tab);
    setAnalyzingGame(null);
    if (tab !== 'play' && tab !== 'online') setInGame(false);
    if (tab === 'online' && onlineRoom?.status !== 'playing') setInGame(false);
  };

  return (
    <div className="relative min-h-screen bg-[#09090B] text-[#F5F1E8] flex flex-col">
      {showIntro && <AnimeIntro onFinish={handleIntroFinish} />}
      {!showIntro && showRulesIntro && <RulesIntroOverlay onFinish={handleRulesIntroFinish} />}
      {/* Global Full-App Background Image */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={APP_BACKGROUND}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/65 via-[#09090B]/72 to-[#09090B]/88" />
      </div>

      <OfflineIndicator />

      {/* Floating XP & Achievement Reward Toast */}
      {rewardToast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-[95] -translate-x-1/2 px-3 w-full max-w-sm">
          <div className="view-enter flex items-center gap-3 rounded-2xl bg-[#16140F]/95 border border-[#E8CA68]/65 px-4 py-2.5 shadow-2xl">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#F6E5A6]">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#F6E5A6] truncate">
                {rewardToast.leveledUp
                  ? `Level ${rewardToast.newLevel} · ${rewardToast.newRankTitle}!`
                  : rewardToast.unlockedTitles.length > 0
                  ? `Achievement: ${rewardToast.unlockedTitles[0]}`
                  : rewardToast.label}
              </p>
              <p className="font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]">
                +{rewardToast.gainedXp} XP
                {rewardToast.unlockedTitles.length > 1 ? ` · +${rewardToast.unlockedTitles.length - 1} more` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#D4AF37]/15 bg-[#09090B]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => { setActiveTab('play'); setInGame(false); setAnalyzingGame(null); }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img
              src={APP_EMBLEM}
              alt="Chess Master Pro"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-md object-cover border border-[#D4AF37]/30"
            />
            <span className="font-display text-sm sm:text-base font-bold tracking-wide gold-shimmer-text">
              {t.appName}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#A8A092]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === item.id && !analyzingGame
                    ? 'text-[#E8CA68]'
                    : 'hover:text-[#F5F1E8]'
                }`}
              >
                {item.label}
                {activeTab === item.id && !analyzingGame && (
                  <span className="absolute -bottom-[17px] left-0 right-0 h-[2px] bg-[#D4AF37]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Install App, Play Store / APK & Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton
              compact
              label="Install"
              onFallback={() => {
                setApkModalTab('install');
                setApkModalOpen(true);
              }}
            />
            <button
              type="button"
              onClick={() => {
                setApkModalTab('playstore');
                setApkModalOpen(true);
              }}
              className="hidden sm:flex h-9 items-center gap-1.5 rounded-lg bg-[#151419] border border-[#D4AF37]/30 px-3 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Play Store</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[#D4AF37] border-[#E8CA68] text-[#09090B]'
                  : 'bg-[#151419] border-[#D4AF37]/30 text-[#E8CA68] hover:border-[#D4AF37]'
              }`}
              aria-label={t.navProfile}
              title={t.navProfile}
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1">
        <div key={viewKey} className="view-enter">
        {analyzingGame ? (
          <AnalysisView
            game={analyzingGame}
            settings={settings}
            t={t}
            onBack={() => setAnalyzingGame(null)}
            onAnalysisSaved={handleAnalysisSaved}
            onChangeDepth={(d) => setSettings((s) => ({ ...s, analysisDepth: d }))}
            onToggleBestArrow={() => setSettings((s) => ({ ...s, showBestMoveArrow: !s.showBestMoveArrow }))}
          />
        ) : inGame ? (
          <GameView
            mode={gameMode}
            difficulty={gameDifficulty}
            fen={gameMode === 'online' && onlineRoom ? onlineRoom.fen : chessObj.fen()}
            moves={gameMode === 'online' && onlineRoom ? onlineRoom.moves : moves}
            lastMove={gameMode === 'online' && onlineRoom ? onlineRoom.lastMove : lastMove}
            playerColor={playerColor}
            orientation={orientation}
            whiteName={activeWhiteName}
            blackName={activeBlackName}
            whiteRating={
              gameMode === 'online' && onlineRoom
                ? onlineRoom.white?.rating
                : gameMode === 'ai' && playerColor === 'w'
                ? profile.rating
                : undefined
            }
            blackRating={
              gameMode === 'online' && onlineRoom
                ? onlineRoom.black?.rating
                : gameMode === 'ai' && playerColor === 'b'
                ? profile.rating
                : undefined
            }
            whiteMs={gameMode === 'online' && onlineRoom ? onlineRoom.whiteMs : whiteMs}
            blackMs={gameMode === 'online' && onlineRoom ? onlineRoom.blackMs : blackMs}
            timeControlMinutes={gameMode === 'online' && onlineRoom ? onlineRoom.timeControlMinutes : timeControl}
            evalCp={evalCp}
            evalMate={evalMate}
            isEngineThinking={isEngineThinking}
            hintArrow={hintArrow}
            isSaved={isSaved}
            gameOver={gameOver}
            repetitionCount={activeRepetitionCount}
            illegalMoves={gameMode === 'online' && onlineRoom ? (onlineRoom.illegalMoves ?? illegalMoves) : illegalMoves}
            illegalMoveWarning={illegalMoveWarning}
            drawOfferFrom={onlineRoom?.drawOfferFrom}
            undoRequestFrom={onlineRoom?.undoRequestFrom}
            rematchOfferFrom={onlineRoom?.rematchOfferFrom}
            messages={onlineRoom?.messages}
            settings={settings}
            t={t}
            onMove={handleBoardMove}
            onIllegalMove={handleIllegalMove}
            onUndo={handleUndo}
            onRestart={() => startNewGame(gameMode === 'local' ? 'local' : 'ai', gameDifficulty, setupSide, timeControl)}
            onResign={handleResign}
            onOfferDraw={() => onlineRoom && sendWs({ type: 'game:offer_draw', code: onlineRoom.code })}
            onRespondDraw={(accept) => onlineRoom && sendWs({ type: 'game:respond_draw', code: onlineRoom.code, accept })}
            onRespondUndo={(accept) => onlineRoom && sendWs({ type: 'game:respond_undo', code: onlineRoom.code, accept })}
            onRematch={() => {
              if (gameMode === 'online' && onlineRoom) sendWs({ type: 'game:offer_rematch', code: onlineRoom.code });
              else startNewGame(gameMode === 'local' ? 'local' : 'ai', gameDifficulty, setupSide, timeControl);
            }}
            onFlip={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            onHint={() => requestEngineMove(chessObj.fen(), 'grandmaster', true)}
            onSave={() => {
              persistCurrentGame(
                chessObj,
                moves,
                whiteMs,
                blackMs,
                gameOver ? 'completed' : 'in_progress',
                gameOver?.result,
                gameOver?.reason
              );
            }}
            onAnalyze={() => handleOpenAnalysis()}
            onBack={() => {
              if (gameMode === 'online' && onlineRoom) {
                sendWs({ type: 'room:leave', code: onlineRoom.code });
                setOnlineRoom(null);
              }
              cancelEngineSearch(true);
              setInGame(false);
            }}
            onSendChat={(text) => onlineRoom && sendWs({ type: 'game:chat', code: onlineRoom.code, text })}
            onToggleBoardMode={handleToggleBoardMode}
            lastMatchXp={lastMatchXp}
          />
        ) : activeTab === 'online' ? (
          <OnlineLobby
            wsStatus={wsStatus}
            isSearching={isSearching}
            searchingTc={searchingTc}
            waitingRoom={onlineRoom?.status === 'waiting' ? onlineRoom : null}
            openRooms={openRooms}
            error={onlineError}
            t={t}
            onFindMatch={(tc) => sendWs({ type: 'queue:join', timeControlMinutes: tc })}
            onCancelSearch={() => sendWs({ type: 'queue:leave' })}
            onCreateRoom={(tc, isPrivate, color) =>
              sendWs({ type: 'room:create', timeControlMinutes: tc, isPrivate, preferredColor: color })
            }
            onJoinRoom={(code) => sendWs({ type: 'room:join', code })}
            onLeaveWaitingRoom={() => {
              sendWs({ type: 'room:leave' });
              setOnlineRoom(null);
            }}
            onRefreshRooms={() => {
              sendWs({ type: 'rooms:list' });
              apiFetchRooms().then(setOpenRooms).catch(() => {});
            }}
          />
        ) : activeTab === 'puzzles' ? (
          <PuzzlesView
            progress={puzzleProgress}
            settings={settings}
            t={t}
            onUpdateProgress={setPuzzleProgress}
          />
        ) : activeTab === 'learn' ? (
          <StrategyLibraryView
            settings={settings}
            t={t}
            onPracticePosition={handlePracticeStrategy}
          />
        ) : activeTab === 'history' ? (
          <HistoryView
            games={savedGames}
            loading={historyLoading}
            error={historyError}
            t={t}
            onResumeGame={handleResumeSavedGame}
            onAnalyzeGame={(g) => handleOpenAnalysis(g)}
            onImportPgn={(record) => {
              const withOwner: SavedGameRecord = { ...record, ownerId: profile.id };
              setSavedGames((prev) => [withOwner, ...prev]);
              apiSaveGame(withOwner).catch(() => {});
              setAnalyzingGame(withOwner);
            }}
            onDeleteGame={handleDeleteGame}
            onRefresh={refreshHistory}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView currentPlayerId={profile.id} t={t} />
        ) : activeTab === 'profile' ? (
          <ProfileSettingsView
            profile={profile}
            settings={settings}
            t={t}
            progression={progression}
            puzzleProgress={puzzleProgress}
            studiedCount={studiedCount}
            onSaveProfile={async (username, country) => {
              const updated = await apiUpdateProfile(username, country);
              setProfile(updated);
            }}
            onUpdateSettings={(partial) => {
              if (partial.boardMode === '3d' && !progression.used3DBoard) {
                handleToggleBoardMode('3d');
              } else {
                setSettings((prev) => ({ ...prev, ...partial }));
              }
            }}
            onReplayIntro={() => setShowIntro(true)}
            onReplayRulesIntro={() => setShowRulesIntro(true)}
          />
        ) : (
          /* Home / Play Setup Arena */
          <div className="relative flex-1 overflow-x-clip">
            <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-8 pb-24 lg:pb-12">
            {/* Hero Feature Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-8">
              <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-[#D4AF37]/40 min-h-[300px] sm:min-h-[380px] flex flex-col justify-end p-4 sm:p-6 bg-[#09090B] shadow-2xl">
                <img
                  src={HERO_BACKDROP}
                  alt="CHESS anime throne hero artwork"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/25 to-transparent" />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div>
                    <p className="text-xs font-semibold text-[#E8CA68]">
                      {profile.username} · {t.rating} {profile.rating}
                    </p>
                    <p className="text-xs sm:text-sm text-[#D2C9B8]">
                      {t.tagline}
                    </p>
                  </div>

                  {latestInProgress && (
                    <button
                      type="button"
                      onClick={() => handleResumeSavedGame(latestInProgress)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1A1812]/90 border border-[#D4AF37]/45 px-4 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] transition-colors backdrop-blur-sm shrink-0"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        {t.resumeSaved} ({latestInProgress.moves.length} {t.moves.toLowerCase()})
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Match Launcher Card */}
              <div className="lg:col-span-5 rounded-3xl bg-[#121216]/90 backdrop-blur-md border border-[#D4AF37]/30 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-2xl">
                <div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#09090B] p-1 border border-[#D4AF37]/15 mb-4">
                    <button
                      type="button"
                      onClick={() => setSetupMode('ai')}
                      className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        setupMode === 'ai' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
                      }`}
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      <span>{t.playComputer}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupMode('local')}
                      className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        setupMode === 'local' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{t.playLocal}</span>
                    </button>
                  </div>

                  {setupMode === 'ai' && (
                    <>
                      <p className="text-xs font-medium text-[#A8A092] mb-2">{t.selectDifficulty}</p>
                      <div className="grid grid-cols-5 gap-1.5 mb-4">
                        {DIFFICULTIES.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setSetupDifficulty(d)}
                            className={`h-10 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
                              setupDifficulty === d
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                                : 'bg-[#19181F] border-transparent text-[#A8A092] hover:text-[#F5F1E8]'
                            }`}
                            title={t[d]}
                            aria-label={t[d]}
                          >
                            {d === 'grandmaster' ? 'GM' : t[d]}
                          </button>
                        ))}
                      </div>

                      <p className="text-xs font-medium text-[#A8A092] mb-2">{t.selectSide}</p>
                      <div className="grid grid-cols-3 gap-1.5 mb-4">
                        {(['w', 'random', 'b'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSetupSide(s)}
                            className={`h-10 rounded-xl text-xs font-semibold border transition-colors ${
                              setupSide === s
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                                : 'bg-[#19181F] border-transparent text-[#A8A092] hover:text-[#F5F1E8]'
                            }`}
                          >
                            {s === 'w' ? t.white : s === 'b' ? t.black : t.random}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <p className="text-xs font-medium text-[#A8A092] mb-2 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#E8CA68]" />
                    {t.timeControl}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {TIME_CONTROLS.map((tc) => (
                      <button
                        key={tc}
                        type="button"
                        onClick={() => setSetupTc(tc)}
                        className={`h-10 rounded-xl font-mono-tabular text-xs font-semibold border transition-colors ${
                          setupTc === tc
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                            : 'bg-[#19181F] border-transparent text-[#A8A092] hover:text-[#F5F1E8]'
                        }`}
                      >
                        {tc === 0 ? '∞' : `${tc}m`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => startNewGame(setupMode, setupDifficulty, setupSide, setupTc)}
                    className="flex-1 h-12 rounded-xl gold-button text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Swords className="h-4 w-4" />
                    <span>{t.startMatch}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleBoardMode(settings.boardMode === '3d' ? '2d' : '3d')}
                    className={`press-scale h-12 rounded-xl border px-3.5 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 ${
                      settings.boardMode === '3d'
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E5A6]'
                        : 'bg-[#1A1921] border-[#D4AF37]/25 text-[#D2C9B8] hover:border-[#D4AF37]/60'
                    }`}
                    title="Toggle 2D / 3D Chess Board"
                  >
                    <Box className="h-4 w-4" />
                    <span>{settings.boardMode === '3d' ? '3D' : '2D'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Mode & Tool Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => handleNavClick('online')}
                className="luxury-card group rounded-2xl border border-[#D4AF37]/20 p-5 text-left"
              >
                <Globe className="h-6 w-6 text-[#E8CA68] mb-3 transition-transform duration-200 group-hover:scale-105" />
                <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-1">{t.playOnline}</h2>
                <p className="text-xs text-[#A8A092] leading-relaxed">{t.playOnlineDesc}</p>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('learn')}
                className="luxury-card group rounded-2xl border border-[#D4AF37]/20 p-5 text-left"
              >
                <BookOpen className="h-6 w-6 text-[#E8CA68] mb-3 transition-transform duration-200 group-hover:scale-105" />
                <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-1">Strategy Library</h2>
                <p className="text-xs text-[#A8A092] leading-relaxed">
                  {CHESS_LIBRARY.length} GM-engine powered openings, gambits, middlegame &amp; endgame guides.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('puzzles')}
                className="luxury-card group rounded-2xl border border-[#D4AF37]/20 p-5 text-left"
              >
                <Puzzle className="h-6 w-6 text-[#E8CA68] mb-3 transition-transform duration-200 group-hover:scale-105" />
                <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-1">{t.puzzlesTitle}</h2>
                <p className="text-xs text-[#A8A092] leading-relaxed">
                  {t.puzzleRating}: <span className="font-mono-tabular text-[#E8CA68]">{puzzleProgress.rating}</span> · {t.dailyPuzzle}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('history')}
                className="luxury-card group rounded-2xl border border-[#D4AF37]/20 p-5 text-left"
              >
                <BarChart3 className="h-6 w-6 text-[#E8CA68] mb-3 transition-transform duration-200 group-hover:scale-105" />
                <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-1">{t.analysisTitle}</h2>
                <p className="text-xs text-[#A8A092] leading-relaxed">{t.historySubtitle}</p>
              </button>
            </div>

            {/* Progress Overview & Daily Featured Opening */}
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-6 rounded-2xl bg-[#121216]/88 backdrop-blur-md border border-[#D4AF37]/20 p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#F5F1E8]">Your Progress</h2>
                    <p className="text-[11px] text-[#E8CA68] font-medium">
                      Level {rankInfo.level} · {rankInfo.title} · <span className="font-mono-tabular">{progression.xp} XP</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavClick('profile')}
                    className="text-xs font-medium text-[#E8CA68] hover:underline shrink-0"
                  >
                    Badges ({Object.keys(progression.unlockedAchievements).length})
                  </button>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#09090B]">
                  <div
                    className="h-full bg-gradient-to-r from-[#D4AF37] via-[#F6E5A6] to-[#E8CA68] transition-all duration-300"
                    style={{ width: `${rankInfo.progressPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 divide-x divide-[#D4AF37]/15 text-center pt-1">
                  <div className="px-1">
                    <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#F5F1E8]">{winRate}%</p>
                    <p className="text-[11px] text-[#A8A092] mt-0.5">Win rate</p>
                  </div>
                  <div className="px-1">
                    <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#E8CA68]">{profile.streak}</p>
                    <p className="text-[11px] text-[#A8A092] mt-0.5">{t.streak}</p>
                  </div>
                  <div className="px-1">
                    <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#F5F1E8]">{puzzleProgress.solvedIds.length}</p>
                    <p className="text-[11px] text-[#A8A092] mt-0.5">Solved</p>
                  </div>
                  <div className="px-1">
                    <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#F5F1E8]">
                      {studiedCount}<span className="text-xs text-[#756F64]">/{CHESS_LIBRARY.length}</span>
                    </p>
                    <p className="text-[11px] text-[#A8A092] mt-0.5">Studied</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-[#121216]/88 backdrop-blur-md border border-[#D4AF37]/25 p-5 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#E8CA68] mb-1">
                      Daily featured opening{dailyStrategy.eco ? ` · ${dailyStrategy.eco}` : ''}
                    </p>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#F5F1E8] truncate">
                      {dailyStrategy.name}
                    </h2>
                    <p className="mt-1 font-mono-tabular text-[11px] text-[#A8A092] truncate">
                      {dailyStrategy.moves.slice(0, 6).join(' ')}
                      {dailyStrategy.moves.length > 6 ? ' …' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePracticeStrategy(dailyStrategy, new Chess().fen(), dailyStrategy.moves)}
                    className="press-scale inline-flex h-10 items-center gap-1.5 rounded-xl gold-button px-4 text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>Practice Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('learn')}
                    className="press-scale inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1A1921] border border-[#D4AF37]/25 px-3.5 text-xs font-semibold text-[#D2C9B8] hover:text-[#F5F1E8] hover:border-[#D4AF37]/50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Browse all</span>
                  </button>
                </div>
              </div>
            </div>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (compact <= 15% sticky viewport budget) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 lg:hidden border-t border-[#D4AF37]/20 bg-[#09090B]/95 backdrop-blur-md pb-safe"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-6 h-14 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id && !analyzingGame;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex flex-col items-center justify-center h-full min-w-[44px] transition-colors ${
                  active ? 'text-[#E8CA68]' : 'text-[#8B8477]'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-medium mt-0.5 truncate max-w-[56px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Install App, Android APK & Google Play Store Publishing Modal */}
      <ApkGuideModal
        open={apkModalOpen}
        onClose={() => setApkModalOpen(false)}
        t={t}
        initialTab={apkModalTab}
      />
    </div>
  );
}
