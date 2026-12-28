import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Cpu,
  Flame,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Shuffle,
  Target,
  XCircle,
} from 'lucide-react';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import {
  PUZZLES,
  computePuzzleRatingDelta,
  getDailyPuzzleSet,
  getTodayIsoDate,
  pickRandomPuzzle,
} from '../data/puzzles';
import { useGmEngine } from '../hooks/useGmEngine';
import { formatEvalScore } from '../utils/format';
import { soundManager } from '../utils/sound';
import type { Translations } from '../i18n';
import type {
  ChessPuzzle,
  PieceColor,
  PieceType,
  PuzzleProgress,
  PuzzleTier,
  UserSettings,
} from '../types';

interface PuzzlesViewProps {
  progress: PuzzleProgress;
  settings: UserSettings;
  t: Translations;
  onUpdateProgress: (next: PuzzleProgress) => void;
}

const TIERS: Array<PuzzleTier | 'all'> = ['all', 'beginner', 'intermediate', 'advanced', 'grandmaster'];

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  progress,
  settings,
  t,
  onUpdateProgress,
}) => {
  const dailySet = useMemo(() => getDailyPuzzleSet(PUZZLES), []);
  const dailyPuzzleIds = useMemo(() => new Set(dailySet.map((p) => p.id)), [dailySet]);
  const todayStr = getTodayIsoDate();

  const [tierFilter, setTierFilter] = useState<PuzzleTier | 'all'>('all');
  const [activePuzzle, setActivePuzzle] = useState<ChessPuzzle>(() => {
    const unsolvedDaily = dailySet.find((p) => !progress.solvedIds.includes(p.id));
    if (unsolvedDaily) return unsolvedDaily;
    return pickRandomPuzzle(PUZZLES, undefined, progress.solvedIds);
  });

  const [chess, setChess] = useState<Chess>(() => new Chess(activePuzzle.fen));
  const [stepIndex, setStepIndex] = useState(0); // index in activePuzzle.solution
  const [status, setStatus] = useState<'playing' | 'correct_step' | 'wrong' | 'solved' | 'revealed'>('playing');
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [attemptedThisPuzzle, setAttemptedThisPuzzle] = useState(false);
  const [gmAnalysisRequested, setGmAnalysisRequested] = useState(false);

  const replyTimerRef = useRef<number | null>(null);
  const gmEngine = useGmEngine();

  const currentFen = chess.fen();
  const gmForCurrent = gmEngine.result?.fen === currentFen ? gmEngine.result : null;

  // Automatically fetch GM engine analysis once a puzzle is solved or revealed, or when requested
  useEffect(() => {
    if (gmAnalysisRequested || status === 'solved' || status === 'revealed') {
      gmEngine.evaluate(currentFen, {
        depth: 4,
        movetimeMs: 1200,
        multiPv: 3,
        useBook: false,
      });
    }
  }, [currentFen, gmAnalysisRequested, status, gmEngine.evaluate]);

  const filteredPuzzles = useMemo(
    () => (tierFilter === 'all' ? PUZZLES : PUZZLES.filter((p) => p.tier === tierFilter)),
    [tierFilter]
  );

  const tierCounts = useMemo(() => {
    const counts: Record<PuzzleTier | 'all', number> = {
      all: PUZZLES.length,
      beginner: 0,
      intermediate: 0,
      advanced: 0,
      grandmaster: 0,
    };
    for (const p of PUZZLES) counts[p.tier] += 1;
    return counts;
  }, []);

  const playerColor: PieceColor = useMemo(() => {
    try {
      return new Chess(activePuzzle.fen).turn() as PieceColor;
    } catch {
      return 'w';
    }
  }, [activePuzzle.fen]);

  const loadPuzzle = (puzzle: ChessPuzzle) => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    setActivePuzzle(puzzle);
    setChess(new Chess(puzzle.fen));
    setStepIndex(0);
    setStatus('playing');
    setLastMove(null);
    setHintArrow(null);
    setLastDelta(null);
    setAttemptedThisPuzzle(false);
    setGmAnalysisRequested(false);
    gmEngine.clear();
  };

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  const recordOutcome = (solved: boolean) => {
    if (attemptedThisPuzzle) return;
    setAttemptedThisPuzzle(true);

    const delta = computePuzzleRatingDelta(progress.rating, activePuzzle.rating, solved);
    setLastDelta(delta);

    const nextRating = Math.max(400, progress.rating + delta);
    const nextSolved = solved
      ? Array.from(new Set([...progress.solvedIds, activePuzzle.id]))
      : progress.solvedIds;
    const nextFailed = !solved
      ? Array.from(new Set([...progress.failedIds, activePuzzle.id]))
      : progress.failedIds;
    const nextStreak = solved ? progress.streak + 1 : 0;
    const nextBest = Math.max(progress.bestStreak, nextStreak);
    const nextDailyDate = solved && dailyPuzzleIds.has(activePuzzle.id) ? todayStr : progress.dailySolvedDate;

    onUpdateProgress({
      rating: nextRating,
      solvedIds: nextSolved,
      failedIds: nextFailed,
      streak: nextStreak,
      bestStreak: nextBest,
      attempts: progress.attempts + 1,
      correct: progress.correct + (solved ? 1 : 0),
      dailySolvedDate: nextDailyDate,
    });
  };

  const handleMove = (from: string, to: string, promotion?: PieceType) => {
    if (status !== 'playing' && status !== 'correct_step' && status !== 'wrong') return;
    if (chess.turn() !== playerColor) return;

    const uciPlayed = `${from}${to}${promotion ?? ''}`;
    const expectedUci = activePuzzle.solution[stepIndex];
    if (!expectedUci) return;

    // Also allow checkmate moves even if alternative mate exists
    const testChess = new Chess(chess.fen());
    let moveObj;
    try {
      moveObj = testChess.move({ from: from as Square, to: to as Square, promotion });
    } catch {
      return;
    }

    const matchesSolution = uciPlayed === expectedUci || (expectedUci.length === 4 && uciPlayed.slice(0, 4) === expectedUci && Boolean(promotion));
    const isAltMate = testChess.isCheckmate();

    if (!matchesSolution && !isAltMate) {
      soundManager.defeat();
      setStatus('wrong');
      recordOutcome(false);
      return;
    }

    // Correct move!
    setChess(testChess);
    setLastMove({ from: moveObj.from, to: moveObj.to });
    setHintArrow(null);

    if (moveObj.captured) soundManager.capture();
    else soundManager.move();

    const nextIdx = stepIndex + 1;
    if (isAltMate || nextIdx >= activePuzzle.solution.length) {
      soundManager.victory();
      setStepIndex(nextIdx);
      setStatus('solved');
      recordOutcome(true);
      return;
    }

    // Play opponent's scripted forced reply smoothly
    setStatus('correct_step');
    const replyUci = activePuzzle.solution[nextIdx];
    replyTimerRef.current = window.setTimeout(() => {
      const replyChess = new Chess(testChess.fen());
      try {
        const rFrom = replyUci.slice(0, 2) as Square;
        const rTo = replyUci.slice(2, 4) as Square;
        const rPromo = replyUci[4] as PieceType | undefined;
        const rMove = replyChess.move({ from: rFrom, to: rTo, promotion: rPromo });
        setChess(replyChess);
        setLastMove({ from: rMove.from, to: rMove.to });
        setStepIndex(nextIdx + 1);
        setStatus('playing');
        if (rMove.captured) soundManager.capture();
        else soundManager.move();
      } catch {
        setStatus('solved');
        recordOutcome(true);
      }
    }, 220);
  };

  const handleShowHint = () => {
    setGmAnalysisRequested(true);
    const expected = activePuzzle.solution[stepIndex];
    if (!expected || expected.length < 4) return;
    setHintArrow({ from: expected.slice(0, 2), to: expected.slice(2, 4), color: 'gold' });
  };

  const handleRevealSolution = () => {
    setGmAnalysisRequested(true);
    const expected = activePuzzle.solution[stepIndex];
    if (!expected || expected.length < 4) return;
    setHintArrow({ from: expected.slice(0, 2), to: expected.slice(2, 4), color: 'teal' });
    setStatus('revealed');
    recordOutcome(false);
  };

  const handleNextPuzzle = () => {
    const next = pickRandomPuzzle(filteredPuzzles, activePuzzle.id, progress.solvedIds);
    loadPuzzle(next);
  };

  const handleRandomPuzzle = () => {
    const pool = filteredPuzzles.length > 1 ? filteredPuzzles.filter((p) => p.id !== activePuzzle.id) : filteredPuzzles;
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? PUZZLES[0];
    loadPuzzle(pick);
  };

  const tierLabel = (tier: PuzzleTier | 'all') => {
    switch (tier) {
      case 'beginner': return t.beginner;
      case 'intermediate': return t.intermediate;
      case 'advanced': return t.advanced;
      case 'grandmaster': return t.grandmaster;
      default: return 'All';
    }
  };

  const accuracyPct = progress.attempts > 0 ? Math.round((progress.correct / progress.attempts) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-4 pb-24 lg:pb-10">
      {/* Header + Rating Stats */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8]">
            {t.puzzlesTitle}
          </h1>
          <p className="text-sm text-[#A8A092] mt-1">{t.puzzlesSubtitle}</p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 rounded-2xl bg-[#121216] border border-[#D4AF37]/25 px-4 py-2.5">
          <div>
            <p className="text-[10px] font-medium text-[#A8A092]">{t.puzzleRating}</p>
            <p className="font-mono-tabular text-lg font-bold text-[#E8CA68]">{progress.rating}</p>
          </div>
          <div className="h-7 w-px bg-[#D4AF37]/20" />
          <div>
            <p className="text-[10px] font-medium text-[#A8A092]">{t.streak}</p>
            <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8] flex items-center gap-1">
              <Flame className="h-4 w-4 text-amber-400" />
              {progress.streak}
            </p>
          </div>
          <div className="h-7 w-px bg-[#D4AF37]/20 hidden sm:block" />
          <div className="hidden sm:block">
            <p className="text-[10px] font-medium text-[#A8A092]">{t.accuracy}</p>
            <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8]">{accuracyPct}%</p>
          </div>
          <div className="h-7 w-px bg-[#D4AF37]/20" />
          <div>
            <p className="text-[10px] font-medium text-[#A8A092]">Solved</p>
            <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8]">
              {progress.solvedIds.length}
              <span className="text-xs font-medium text-[#A8A092]">/{PUZZLES.length}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive Puzzle Board */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Active Puzzle Info Strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#121216] border border-[#D4AF37]/20 px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#F5F1E8] truncate">
                {settings.language === 'si' ? activePuzzle.titleSi : activePuzzle.titleEn}
                {dailyPuzzleIds.has(activePuzzle.id) && (
                  <span className="ml-2 text-[11px] font-medium text-[#E8CA68]">· {t.dailyPuzzle}</span>
                )}
              </p>
              <p className="text-xs text-[#A8A092] font-mono-tabular">
                {tierLabel(activePuzzle.tier)} · {activePuzzle.rating} · {settings.language === 'si' ? activePuzzle.themeSi : activePuzzle.themeEn}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#E8CA68] whitespace-nowrap shrink-0">
              {t.findBestMoveFor} {playerColor === 'w' ? t.white : t.black}
            </span>
          </div>

          <ChessBoard
            fen={chess.fen()}
            orientation={playerColor}
            themeId={settings.boardTheme}
            showCoordinates={settings.showCoordinates}
            showLegalMoves={settings.showLegalMoves}
            interactive={status === 'playing' || status === 'wrong'}
            allowedColor={playerColor}
            lastMove={lastMove}
            arrows={hintArrow ? [hintArrow] : []}
            onMove={handleMove}
            promotionTitle={t.promotionTitle}
          />

          {/* Feedback Banner */}
          <div
            className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
              status === 'solved'
                ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
                : status === 'wrong'
                ? 'bg-red-950/40 border-red-500/45 text-red-200'
                : 'bg-[#121216] border-[#D4AF37]/20 text-[#D2C9B8]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {status === 'solved' && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
              {status === 'wrong' && <XCircle className="h-5 w-5 text-red-400 shrink-0" />}
              {(status === 'playing' || status === 'correct_step' || status === 'revealed') && (
                <Target className="h-5 w-5 text-[#E8CA68] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {status === 'solved'
                    ? t.puzzleSolved
                    : status === 'wrong'
                    ? t.puzzleFailed
                    : settings.language === 'si'
                    ? activePuzzle.hintSi
                    : activePuzzle.hintEn}
                </p>
                {lastDelta !== null && (
                  <p className="text-xs font-mono-tabular opacity-90">
                    {t.puzzleRating}: {lastDelta >= 0 ? `+${lastDelta}` : lastDelta} ({progress.rating})
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {status === 'wrong' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatus('playing');
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-[#24232B] px-3 text-xs font-semibold text-[#F5F1E8] hover:bg-[#312F3B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.retryPuzzle}</span>
                </button>
              )}
              {(status === 'solved' || status === 'revealed') && (
                <button
                  type="button"
                  onClick={handleNextPuzzle}
                  className="flex h-9 items-center gap-1.5 rounded-lg gold-button px-3.5 text-xs font-semibold"
                >
                  <span>{t.nextPuzzle}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Action Buttons Row */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleShowHint}
              disabled={status === 'solved'}
              className="flex h-11 items-center justify-center gap-1 rounded-xl bg-[#141418] border border-[#D4AF37]/25 text-xs font-semibold text-[#E8CA68] hover:bg-[#1E1D24] disabled:opacity-40 transition-colors"
            >
              <Lightbulb className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.showHint}</span>
            </button>
            <button
              type="button"
              onClick={handleRevealSolution}
              disabled={status === 'solved'}
              className="flex h-11 items-center justify-center gap-1 rounded-xl bg-[#141418] border border-[#D4AF37]/25 text-xs font-semibold text-[#D2C9B8] hover:bg-[#1E1D24] disabled:opacity-40 transition-colors"
            >
              <Puzzle className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.showSolution}</span>
            </button>
            <button
              type="button"
              onClick={handleRandomPuzzle}
              className="flex h-11 items-center justify-center gap-1 rounded-xl bg-[#141418] border border-[#D4AF37]/25 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF37]/60 transition-colors"
              title="Random Puzzle"
            >
              <Shuffle className="h-4 w-4 shrink-0 text-[#E8CA68]" />
              <span className="truncate">Random</span>
            </button>
            <button
              type="button"
              onClick={handleNextPuzzle}
              className="flex h-11 items-center justify-center gap-1 rounded-xl gold-button text-xs font-semibold"
            >
              <span className="truncate">{t.nextPuzzle}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Live GM Engine Insight Strip */}
          <div className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/20 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Cpu className={`h-4 w-4 text-[#E8CA68] shrink-0 ${gmEngine.isEvaluating ? 'animate-pulse' : ''}`} />
                <span className="text-xs font-bold text-[#F5F1E8]">GM Engine</span>
                {gmForCurrent && !gmEngine.isEvaluating && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#E8CA68]">
                    {formatEvalScore(gmForCurrent.scoreWhite, gmForCurrent.mateWhite)} · D{gmForCurrent.depth}
                  </span>
                )}
              </div>

              {!gmAnalysisRequested && status !== 'solved' && status !== 'revealed' ? (
                <button
                  type="button"
                  onClick={() => setGmAnalysisRequested(true)}
                  className="h-7 rounded-lg bg-[#1A1921] border border-[#D4AF37]/30 px-2.5 text-[11px] font-semibold text-[#E8CA68] hover:border-[#D4AF37]"
                >
                  Ask GM Engine
                </button>
              ) : gmEngine.isEvaluating ? (
                <span className="text-[11px] text-[#A8A092]">Evaluating...</span>
              ) : null}
            </div>

            {(gmAnalysisRequested || status === 'solved' || status === 'revealed') &&
              gmForCurrent &&
              gmForCurrent.candidates.length > 0 && (
                <div className="mt-2 space-y-1">
                  {gmForCurrent.candidates.slice(0, 2).map((cand, idx) => (
                    <div
                      key={`${cand.uci}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#141419] px-2.5 py-1 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-tabular font-bold text-[#E8CA68]">#{idx + 1}</span>
                        <span className="font-mono-tabular font-bold text-[#F5F1E8]">{cand.san}</span>
                        {cand.pv.length > 1 && (
                          <span className="font-mono-tabular text-[#8B8477] truncate">
                            {cand.pv.slice(1).join(' ')}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-tabular font-semibold text-[#E8CA68] shrink-0">
                        {formatEvalScore(cand.scoreWhite, cand.mateWhite)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </div>

        {/* Right: Daily Varied 3-Puzzle Set + Tier Filter + Puzzle Selector */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Today's 3 Varied Daily Puzzles Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#1C180F] to-[#121216] border border-[#D4AF37]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#E8CA68] flex items-center gap-1.5">
                <Award className="h-4 w-4" />
                {t.dailyPuzzle} (3)
              </p>
              <span className="font-mono-tabular text-[11px] text-[#A8A092]">{todayStr}</span>
            </div>
            <div className="space-y-1.5">
              {dailySet.map((dp, idx) => {
                const isSolved = progress.solvedIds.includes(dp.id);
                const isActive = dp.id === activePuzzle.id;
                const slotLabel = idx === 0 ? 'Warmup' : idx === 1 ? 'Tactic' : 'Challenge';
                return (
                  <button
                    key={dp.id}
                    type="button"
                    onClick={() => loadPuzzle(dp)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left border transition-colors ${
                      isActive
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]'
                        : 'bg-[#121216]/80 border-[#D4AF37]/15 hover:border-[#D4AF37]/45'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F1E8] truncate">
                        {slotLabel} · {settings.language === 'si' ? dp.titleSi : dp.titleEn}
                      </p>
                      <p className="text-[10px] text-[#A8A092] font-mono-tabular truncate">
                        {settings.language === 'si' ? dp.themeSi : dp.themeEn} · {dp.rating} · {dp.fen.includes(' b ') ? t.black : t.white}
                      </p>
                    </div>
                    {isSolved ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5 text-[#E8CA68] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tier Filter */}
          <div className="flex flex-wrap gap-1.5">
            {TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`h-9 rounded-lg px-3 text-xs font-semibold border transition-colors ${
                  tierFilter === tier
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B]'
                    : 'bg-[#121216] border-[#D4AF37]/20 text-[#A8A092] hover:text-[#F5F1E8]'
                }`}
              >
                {tierLabel(tier)}{' '}
                <span className="font-mono-tabular opacity-75">({tierCounts[tier]})</span>
              </button>
            ))}
          </div>

          {/* Puzzle List */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-3 max-h-[380px] overflow-y-auto space-y-1.5">
            {filteredPuzzles.map((pz) => {
              const isSolved = progress.solvedIds.includes(pz.id);
              const isActive = pz.id === activePuzzle.id;
              return (
                <button
                  key={pz.id}
                  type="button"
                  onClick={() => loadPuzzle(pz)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition-colors ${
                    isActive
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/60'
                      : 'bg-[#17161C] border-transparent hover:border-[#D4AF37]/25'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F5F1E8] truncate">
                      {settings.language === 'si' ? pz.titleSi : pz.titleEn}
                    </p>
                    <p className="text-[11px] text-[#A8A092] font-mono-tabular">
                      {tierLabel(pz.tier)} · {pz.rating} · {settings.language === 'si' ? pz.themeSi : pz.themeEn}
                    </p>
                  </div>
                  <span className="shrink-0">
                    {isSolved ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <span className="text-[11px] font-mono-tabular text-[#756F64]">{pz.rating}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
