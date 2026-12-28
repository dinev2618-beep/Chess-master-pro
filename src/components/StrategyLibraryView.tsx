import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Undo2,
} from 'lucide-react';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import { EvalBar } from './EvalBar';
import { CHESS_LIBRARY, STRATEGY_CATEGORIES } from '../data/chessLibrary';
import { useGmEngine } from '../hooks/useGmEngine';
import { formatEvalScore } from '../utils/format';
import { soundManager } from '../utils/sound';
import type { Translations } from '../i18n';
import type {
  Difficulty,
  EngineCandidateMove,
  PieceColor,
  PuzzleTier,
  StrategyCategory,
  StrategyEntry,
  UserSettings,
} from '../types';

const STUDIED_STORAGE_KEY = 'cmp_studied_strategies_v1';

function loadStudiedIds(): string[] {
  try {
    const raw = localStorage.getItem(STUDIED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

interface StrategyLibraryViewProps {
  settings: UserSettings;
  t: Translations;
  onPracticePosition: (
    entry: StrategyEntry,
    currentFen: string,
    playedMoves: string[],
    difficultyOverride?: Difficulty
  ) => void;
}

export const StrategyLibraryView: React.FC<StrategyLibraryViewProps> = ({
  settings,
  t,
  onPracticePosition,
}) => {
  const [category, setCategory] = useState<StrategyCategory | 'all'>('all');
  const [difficulty, setDifficulty] = useState<PuzzleTier | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(CHESS_LIBRARY[0].id);
  const [stepIndex, setStepIndex] = useState<number>(CHESS_LIBRARY[0].moves.length);
  const [orientation, setOrientation] = useState<PieceColor>(CHESS_LIBRARY[0].side);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showGmArrow, setShowGmArrow] = useState(true);
  const [previewMove, setPreviewMove] = useState<{
    fen: string;
    lastMove: { from: string; to: string };
    san: string;
  } | null>(null);
  const [studiedIds, setStudiedIds] = useState<string[]>(() => loadStudiedIds());
  const autoTimerRef = useRef<number | null>(null);
  const evalTimerRef = useRef<number | null>(null);

  const gmEngine = useGmEngine();

  useEffect(() => {
    try {
      localStorage.setItem(STUDIED_STORAGE_KEY, JSON.stringify(studiedIds));
    } catch {
      // ignore storage errors
    }
  }, [studiedIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: CHESS_LIBRARY.length };
    for (const c of STRATEGY_CATEGORIES) counts[c.id] = 0;
    for (const e of CHESS_LIBRARY) counts[e.category] = (counts[e.category] ?? 0) + 1;
    return counts;
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CHESS_LIBRARY.filter((e) => {
      if (category !== 'all' && e.category !== category) return false;
      if (difficulty !== 'all' && e.difficulty !== difficulty) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        (e.eco && e.eco.toLowerCase().includes(q)) ||
        e.summary.toLowerCase().includes(q) ||
        e.keyIdeas.some((idea) => idea.toLowerCase().includes(q))
      );
    });
  }, [category, difficulty, searchQuery]);

  const selectedEntry = useMemo(
    () => CHESS_LIBRARY.find((e) => e.id === selectedId) ?? filteredEntries[0] ?? CHESS_LIBRARY[0],
    [selectedId, filteredEntries]
  );

  // Precompute snapshots (FEN + lastMove) for every ply of selected entry
  const snapshots = useMemo(() => {
    const chess = selectedEntry.fen ? new Chess(selectedEntry.fen) : new Chess();
    const list: Array<{ fen: string; lastMove: { from: string; to: string } | null; san: string | null }> = [
      { fen: chess.fen(), lastMove: null, san: null },
    ];
    for (const san of selectedEntry.moves) {
      try {
        const mv = chess.move(san);
        if (!mv) break;
        list.push({ fen: chess.fen(), lastMove: { from: mv.from, to: mv.to }, san: mv.san });
      } catch {
        break;
      }
    }
    return list;
  }, [selectedEntry]);

  const safeStep = Math.min(stepIndex, snapshots.length - 1);
  const currentSnap = snapshots[safeStep] ?? snapshots[0];
  const nextLessonSan = snapshots[safeStep + 1]?.san ?? null;

  const displayFen = previewMove ? previewMove.fen : currentSnap.fen;
  const displayLastMove = previewMove ? previewMove.lastMove : currentSnap.lastMove;

  // Automatically pull live multi-PV analysis from the GM Engine for the active position
  useEffect(() => {
    if (evalTimerRef.current !== null) window.clearTimeout(evalTimerRef.current);
    evalTimerRef.current = window.setTimeout(() => {
      gmEngine.evaluate(displayFen, {
        depth: 4,
        movetimeMs: 1300,
        multiPv: 3,
        useBook: true,
      });
    }, 100);
    return () => {
      if (evalTimerRef.current !== null) window.clearTimeout(evalTimerRef.current);
    };
  }, [displayFen, gmEngine.evaluate]);

  const handleSelectEntry = (entry: StrategyEntry) => {
    setIsPlaying(false);
    setPreviewMove(null);
    setSelectedId(entry.id);
    setOrientation(entry.side);
    setStepIndex(entry.fen ? 0 : Math.min(entry.moves.length, 6));
  };

  const handlePreviewCandidate = (cand: EngineCandidateMove) => {
    setIsPlaying(false);
    try {
      const sim = new Chess(currentSnap.fen);
      const mv = sim.move({
        from: cand.from,
        to: cand.to,
        promotion: cand.promotion,
      });
      if (!mv) return;
      if (mv.captured) soundManager.capture();
      else soundManager.move();
      setPreviewMove({
        fen: sim.fen(),
        lastMove: { from: mv.from, to: mv.to },
        san: mv.san,
      });
    } catch {
      // ignore invalid preview
    }
  };

  // Auto-step playback timer
  useEffect(() => {
    if (!isPlaying) {
      if (autoTimerRef.current !== null) window.clearInterval(autoTimerRef.current);
      return;
    }
    setPreviewMove(null);
    autoTimerRef.current = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= snapshots.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        const nextIdx = prev + 1;
        const san = snapshots[nextIdx]?.san ?? '';
        if (san.includes('#')) soundManager.checkmate();
        else if (san.includes('x')) soundManager.capture();
        else soundManager.move();
        return nextIdx;
      });
    }, 1050);

    return () => {
      if (autoTimerRef.current !== null) window.clearInterval(autoTimerRef.current);
    };
  }, [isPlaying, snapshots]);

  const toggleStudied = (id: string) => {
    setStudiedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const isStudied = studiedIds.includes(selectedEntry.id);
  const gmForCurrent = gmEngine.result?.fen === displayFen ? gmEngine.result : null;
  const gmTopMove = gmForCurrent?.candidates[0] ?? null;

  const arrows: BoardArrow[] = useMemo(() => {
    if (showGmArrow && gmTopMove) {
      return [{ from: gmTopMove.from, to: gmTopMove.to, color: 'teal' }];
    }
    if (!previewMove && safeStep === 0 && selectedEntry.arrow) {
      return [{ from: selectedEntry.arrow.from, to: selectedEntry.arrow.to, color: selectedEntry.arrow.color ?? 'gold' }];
    }
    return [];
  }, [gmTopMove, previewMove, safeStep, selectedEntry.arrow, showGmArrow]);

  const tierLabel = (tier: PuzzleTier) => {
    switch (tier) {
      case 'beginner': return t.beginner;
      case 'intermediate': return t.intermediate;
      case 'advanced': return t.advanced;
      case 'grandmaster': return t.grandmaster;
    }
  };

  const categoryLabel = (cat: StrategyCategory) =>
    STRATEGY_CATEGORIES.find((c) => c.id === cat)?.label ?? cat;

  const activeMoveList = previewMove
    ? [...selectedEntry.moves.slice(0, safeStep), previewMove.san]
    : selectedEntry.moves.slice(0, safeStep);

  const lessonMatchesGm = Boolean(
    !previewMove && nextLessonSan && gmTopMove && nextLessonSan === gmTopMove.san
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 py-4 pb-24 lg:pb-12">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8] flex items-center gap-2.5">
            <BookOpen className="h-6 w-6 text-[#E8CA68]" />
            <span>Chess Strategy Library</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#A8A092] mt-1">
            Explore openings, gambits, open-game principles, middlegame plans, and essential endgames.
          </p>
        </div>

        <div className="rounded-xl bg-[#121216] border border-[#D4AF37]/25 px-3.5 py-2 text-xs">
          <span className="text-[#A8A092]">Studied: </span>
          <span className="font-mono-tabular font-bold text-[#E8CA68]">
            {studiedIds.length} / {CHESS_LIBRARY.length}
          </span>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`h-9 rounded-xl px-3 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
            category === 'all'
              ? 'bg-[#D4AF37] border-[#E8CA68] text-[#09090B]'
              : 'bg-[#121216] border-[#D4AF37]/20 text-[#A8A092] hover:text-[#F5F1E8]'
          }`}
        >
          All ({categoryCounts.all})
        </button>
        {STRATEGY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`h-9 rounded-xl px-3 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              category === cat.id
                ? 'bg-[#D4AF37] border-[#E8CA68] text-[#09090B]'
                : 'bg-[#121216] border-[#D4AF37]/20 text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            {cat.label} ({categoryCounts[cat.id] ?? 0})
          </button>
        ))}
      </div>

      {/* Main Responsive Split (Side-by-side in landscape phones & desktop) */}
      <div className="grid grid-cols-1 landscape:grid-cols-12 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive Study Board & Lesson Panel */}
        <div className="landscape:col-span-7 lg:col-span-7 space-y-3">
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/25 p-3.5 sm:p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#E8CA68] mb-0.5">
                  <span>{categoryLabel(selectedEntry.category)}</span>
                  {selectedEntry.eco && (
                    <span className="font-mono-tabular text-[#D2C9B8]">· ECO {selectedEntry.eco}</span>
                  )}
                  <span className="text-[#A8A092]">· {tierLabel(selectedEntry.difficulty)}</span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5F1E8]">
                  {selectedEntry.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => toggleStudied(selectedEntry.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  isStudied
                    ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-300'
                    : 'bg-[#19181F] border-[#D4AF37]/25 text-[#D2C9B8] hover:border-[#D4AF37]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isStudied ? 'Studied' : 'Mark Studied'}</span>
              </button>
            </div>

            <div className="mx-auto w-full max-w-[468px] landscape:max-w-[min(100%,calc(100svh-14rem))] lg:max-w-[468px] flex items-stretch gap-2">
              <EvalBar
                evalCp={gmForCurrent?.scoreWhite ?? 0}
                mate={gmForCurrent?.mateWhite ?? null}
                orientation={orientation}
                className="my-0.5"
              />
              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={displayFen}
                  orientation={orientation}
                  themeId={settings.boardTheme}
                  showCoordinates={settings.showCoordinates}
                  showLegalMoves={false}
                  interactive={false}
                  lastMove={displayLastMove}
                  arrows={arrows}
                />
              </div>
            </div>

            {previewMove && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-teal-950/45 border border-teal-500/40 px-3 py-2 text-xs text-teal-200">
                <span>
                  Previewing GM line: <strong className="font-mono-tabular text-[#F5F1E8]">{previewMove.san}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewMove(null)}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#09090B]/70 border border-teal-400/40 px-2.5 text-[11px] font-semibold text-teal-100 hover:bg-[#09090B]"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>Return to lesson</span>
                </button>
              </div>
            )}

            {/* Playback & Stepper Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPreviewMove(null);
                  setStepIndex(0);
                }}
                disabled={safeStep === 0 && !previewMove}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1921] border border-[#D4AF37]/20 text-[#D2C9B8] hover:border-[#D4AF37] disabled:opacity-35"
                aria-label="Start"
              >
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  if (previewMove) {
                    setPreviewMove(null);
                  } else {
                    setStepIndex((s) => Math.max(0, s - 1));
                  }
                }}
                disabled={safeStep === 0 && !previewMove}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1921] border border-[#D4AF37]/20 text-[#D2C9B8] hover:border-[#D4AF37] disabled:opacity-35"
                aria-label="Previous move"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewMove(null);
                  if (safeStep >= snapshots.length - 1) setStepIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="flex h-9 items-center gap-1.5 rounded-lg gold-button px-4 text-xs font-bold"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? t.pause : t.autoPlay}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPreviewMove(null);
                  setStepIndex((s) => Math.min(snapshots.length - 1, s + 1));
                }}
                disabled={safeStep >= snapshots.length - 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1921] border border-[#D4AF37]/20 text-[#D2C9B8] hover:border-[#D4AF37] disabled:opacity-35"
                aria-label="Next move"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPreviewMove(null);
                  setStepIndex(snapshots.length - 1);
                }}
                disabled={safeStep >= snapshots.length - 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1921] border border-[#D4AF37]/20 text-[#D2C9B8] hover:border-[#D4AF37] disabled:opacity-35"
                aria-label="End"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowGmArrow((v) => !v)}
                className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold border transition-colors ${
                  showGmArrow
                    ? 'bg-teal-950/50 border-teal-500/45 text-teal-200'
                    : 'bg-[#1A1921] border-[#D4AF37]/20 text-[#A8A092] hover:text-[#F5F1E8]'
                }`}
                title="Toggle GM best move arrow"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>GM</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1921] border border-[#D4AF37]/20 text-[#D2C9B8] hover:border-[#D4AF37]"
                aria-label={t.flip}
                title={t.flip}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Move Notation Sequence */}
            <div className="mt-3 rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/15 p-2.5 flex flex-wrap items-center gap-1">
              {selectedEntry.moves.map((san, idx) => {
                const moveNum = Math.floor(idx / 2) + 1;
                const isWhite = idx % 2 === 0;
                const isCurrent = !previewMove && safeStep === idx + 1;
                return (
                  <button
                    key={`${selectedEntry.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPreviewMove(null);
                      setStepIndex(idx + 1);
                    }}
                    className={`rounded-md px-1.5 py-0.5 font-mono-tabular text-xs transition-colors ${
                      isCurrent
                        ? 'bg-[#D4AF37] text-[#09090B] font-bold'
                        : 'text-[#D2C9B8] hover:bg-[#1D1C24]'
                    }`}
                  >
                    {isWhite && <span className="opacity-60 mr-0.5">{moveNum}.</span>}
                    {san}
                  </button>
                );
              })}
            </div>

            {/* Live GM Engine Top Lines Panel */}
            <div className="mt-3 rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/25 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Cpu className={`h-4 w-4 text-[#E8CA68] ${gmEngine.isEvaluating ? 'animate-pulse' : ''}`} />
                  <span className="text-xs font-bold text-[#F5F1E8]">GM Engine Analysis</span>
                  {gmForCurrent?.isBook && (
                    <span className="rounded-md bg-[#D4AF37]/15 border border-[#D4AF37]/35 px-1.5 py-0.5 text-[10px] font-semibold text-[#E8CA68]">
                      GM Book
                    </span>
                  )}
                  {lessonMatchesGm && (
                    <span className="rounded-md bg-emerald-950/60 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Lesson = GM #1
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 font-mono-tabular text-xs">
                  {gmEngine.isEvaluating ? (
                    <span className="text-[#A8A092] text-[11px]">Calculating...</span>
                  ) : gmForCurrent ? (
                    <>
                      <span className="text-[11px] text-[#8B8477]">Depth {gmForCurrent.depth}</span>
                      <span className="rounded-md bg-[#18171E] border border-[#D4AF37]/30 px-2 py-0.5 font-bold text-[#E8CA68]">
                        {formatEvalScore(gmForCurrent.scoreWhite, gmForCurrent.mateWhite)}
                      </span>
                    </>
                  ) : gmEngine.error ? (
                    <span className="text-[11px] text-red-300">{gmEngine.error}</span>
                  ) : null}
                </div>
              </div>

              {gmForCurrent && gmForCurrent.candidates.length > 0 ? (
                <div className="space-y-1.5">
                  {gmForCurrent.candidates.map((cand, idx) => (
                    <button
                      key={`${cand.uci}-${idx}`}
                      type="button"
                      onClick={() => handlePreviewCandidate(cand)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg bg-[#141419] border border-[#D4AF37]/12 px-2.5 py-1.5 text-left hover:border-[#D4AF37]/45 hover:bg-[#1B1A22] transition-colors"
                      title="Preview this GM engine move on the board"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold font-mono-tabular ${
                            idx === 0
                              ? 'bg-teal-950/70 border border-teal-500/45 text-teal-200'
                              : 'bg-[#1D1C24] text-[#A8A092]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[#F5F1E8] shrink-0">
                          {cand.san}
                        </span>
                        {cand.pv.length > 1 && (
                          <span className="font-mono-tabular text-[11px] text-[#8B8477] truncate">
                            {cand.pv.slice(1).join(' ')}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#E8CA68] shrink-0">
                        {formatEvalScore(cand.scoreWhite, cand.mateWhite)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#8B8477]">
                  {gmEngine.isEvaluating
                    ? 'Evaluating position with the Grandmaster engine...'
                    : 'No legal moves remaining in this position.'}
                </p>
              )}
            </div>

            {/* Summary & Key Strategic Ideas */}
            <p className="mt-3.5 text-xs sm:text-sm text-[#D2C9B8] leading-relaxed">
              {selectedEntry.summary}
            </p>
            <ul className="mt-2.5 space-y-1.5 text-xs text-[#EAE2D1]">
              {selectedEntry.keyIdeas.map((idea, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#D4AF37] shrink-0" />
                  <span className="leading-relaxed">{idea}</span>
                </li>
              ))}
            </ul>

            {/* Practice against GM Engine from this exact position */}
            <button
              type="button"
              onClick={() => onPracticePosition(selectedEntry, displayFen, activeMoveList, 'grandmaster')}
              className="mt-4 w-full h-11 rounded-xl bg-[#1A1921] border border-[#D4AF37]/45 text-xs sm:text-sm font-bold text-[#E8CA68] hover:bg-[#24222D] hover:border-[#D4AF37] transition-colors flex items-center justify-center gap-2"
            >
              <Swords className="h-4 w-4" />
              <span>Practice This Position vs GM Engine</span>
            </button>
          </div>
        </div>

        {/* Right: Searchable Catalog of All 88 Entries */}
        <div className="landscape:col-span-5 lg:col-span-5 rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-3.5 sm:p-4 flex flex-col max-h-[680px]">
          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8B8477]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gambit, opening, ECO, or idea..."
              className="w-full h-10 rounded-xl bg-[#09090B] border border-[#D4AF37]/20 pl-9 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#756F64] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="mb-3 flex items-center gap-1 overflow-x-auto pb-0.5">
            {(['all', 'beginner', 'intermediate', 'advanced', 'grandmaster'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setDifficulty(tier)}
                className={`h-7 rounded-lg px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  difficulty === tier
                    ? 'bg-[#D4AF37]/20 text-[#E8CA68] border border-[#D4AF37]/50'
                    : 'bg-[#19181F] text-[#A8A092] border border-transparent hover:text-[#F5F1E8]'
                }`}
              >
                {tier === 'all' ? 'All Levels' : tierLabel(tier)}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredEntries.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#A8A092]">
                No matching openings or strategies found.
              </p>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = entry.id === selectedEntry.id;
                const entryStudied = studiedIds.includes(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectEntry(entry)}
                    className={`w-full rounded-xl p-3 text-left border transition-colors ${
                      isSelected
                        ? 'bg-[#1C1810] border-[#D4AF37]/60'
                        : 'bg-[#0C0C0F] border-[#D4AF37]/10 hover:border-[#D4AF37]/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[#F5F1E8] truncate">
                          {entry.name}
                        </p>
                        <p className="text-[11px] text-[#A8A092] mt-0.5 font-mono-tabular">
                          {categoryLabel(entry.category)}
                          {entry.eco ? ` · ${entry.eco}` : ''} · {tierLabel(entry.difficulty)}
                        </p>
                      </div>
                      {entryStudied && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
