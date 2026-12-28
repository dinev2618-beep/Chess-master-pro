import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { CLASSIFICATION_META, downloadPgnFile, formatEvalScore } from '../utils/format';
import { formatResultReason, type Translations } from '../i18n';
import type {
  AnalyzedMove,
  EngineMoveResponse,
  GameAnalysisResult,
  MoveClassification,
  PieceColor,
  SavedGameRecord,
  UserSettings,
} from '../types';

interface AnalysisViewProps {
  game: SavedGameRecord;
  settings: UserSettings;
  t: Translations;
  onBack: () => void;
  onAnalysisSaved: (gameId: string, analysis: GameAnalysisResult) => void;
  onChangeDepth: (depth: 2 | 3 | 4) => void;
  onToggleBestArrow: () => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  game,
  settings,
  t,
  onBack,
  onAnalysisSaved,
  onChangeDepth,
  onToggleBestArrow,
}) => {
  const [orientation, setOrientation] = useState<PieceColor>(game.playerColor || 'w');
  const [activePly, setActivePly] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [analysis, setAnalysis] = useState<GameAnalysisResult | null>(game.analysis ?? null);
  const [liveMoves, setLiveMoves] = useState<AnalyzedMove[]>(game.analysis?.moves ?? []);
  const [liveEvals, setLiveEvals] = useState<number[]>(game.analysis?.evals ?? [0]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(game.analysis ? 100 : 0);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const activeMoves = analysis ? analysis.moves : liveMoves;
  const activeEvals = analysis ? analysis.evals : liveEvals;

  // Precompute board positions for every ply from the game's SAN moves
  const positions = useMemo(() => {
    const chess = new Chess();
    const list: Array<{ fen: string; lastMove: { from: string; to: string } | null; san?: string }> = [
      { fen: chess.fen(), lastMove: null },
    ];
    for (const san of game.moves) {
      try {
        const m = chess.move(san);
        list.push({ fen: chess.fen(), lastMove: { from: m.from, to: m.to }, san: m.san });
      } catch {
        break;
      }
    }
    return list;
  }, [game.moves]);

  const totalPlies = positions.length - 1;
  const currentPos = positions[Math.min(activePly, positions.length - 1)] ?? positions[0];
  const currentAnalyzed = activePly > 0 ? activeMoves[activePly - 1] ?? null : null;
  const currentEval = activeEvals[Math.min(activePly, activeEvals.length - 1)] ?? 0;

  const runAnalysis = (depth: 2 | 3 | 4 = settings.analysisDepth) => {
    if (game.moves.length === 0) return;
    workerRef.current?.terminate();
    setError(null);
    setAnalysis(null);
    setLiveMoves([]);
    setLiveEvals([0]);
    setProgress(0);
    setIsAnalyzing(true);

    try {
      const worker = new Worker(new URL('../engine/engineWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
      const reqId = `ana_${Date.now()}`;

      worker.onmessage = (event: MessageEvent<EngineMoveResponse>) => {
        const msg = event.data;
        if (msg.id !== reqId) return;

        if (msg.type === 'analysis_progress' && msg.analyzedMove) {
          const mv = msg.analyzedMove;
          setLiveMoves((prev) => {
            const next = [...prev];
            next[mv.ply - 1] = mv;
            return next;
          });
          setLiveEvals((prev) => {
            const next = [...prev];
            if (next.length === 0) next.push(mv.evalBefore);
            next[mv.ply] = mv.evalAfter;
            return next;
          });
          setProgress(msg.progress ?? 0);
        } else if (msg.type === 'analysis_complete' && msg.analysis) {
          setAnalysis(msg.analysis);
          setLiveMoves(msg.analysis.moves);
          setLiveEvals(msg.analysis.evals);
          setProgress(100);
          setIsAnalyzing(false);
          onAnalysisSaved(game.id, msg.analysis);
          worker.terminate();
          workerRef.current = null;
        } else if (msg.type === 'error') {
          setError(msg.error || 'Analysis failed.');
          setIsAnalyzing(false);
          worker.terminate();
          workerRef.current = null;
        }
      };

      worker.onerror = () => {
        setError('Unable to initialize chess engine worker.');
        setIsAnalyzing(false);
      };

      worker.postMessage({
        type: 'analyze',
        id: reqId,
        fen: '',
        gameId: game.id,
        moves: game.moves,
        depth,
      });
    } catch {
      setError('Analysis engine is unavailable in this browser.');
      setIsAnalyzing(false);
    }
  };

  // Auto-start analysis if game has not been analyzed yet
  useEffect(() => {
    if (!game.analysis && game.moves.length > 0) {
      runAnalysis(settings.analysisDepth);
    }
    return () => {
      workerRef.current?.terminate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  // Auto-play move stepper
  useEffect(() => {
    if (!isPlaying) return;
    if (activePly >= totalPlies) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setActivePly((p) => Math.min(totalPlies, p + 1));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activePly, totalPlies]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setActivePly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setActivePly((p) => Math.min(totalPlies, p + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsPlaying(false);
        setActivePly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsPlaying(false);
        setActivePly(totalPlies);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [totalPlies]);

  // Build SVG arrow for engine's recommended best move in the position BEFORE activePly
  const arrows: BoardArrow[] = useMemo(() => {
    if (!settings.showBestMoveArrow || !currentAnalyzed?.bestMoveUci) return [];
    const uci = currentAnalyzed.bestMoveUci;
    if (uci.length < 4) return [];
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    if (currentAnalyzed.classification === 'best' || currentAnalyzed.classification === 'brilliant' || currentAnalyzed.classification === 'book') {
      return [];
    }
    return [{ from, to, color: 'teal' }];
  }, [settings.showBestMoveArrow, currentAnalyzed]);

  const badgeSquare =
    currentAnalyzed && currentPos.lastMove
      ? { square: currentPos.lastMove.to, classification: currentAnalyzed.classification }
      : null;

  // Group moves into pairs for readable chess notation table
  const movePairs = useMemo(() => {
    const pairs: Array<{
      moveNumber: number;
      white?: { san: string; ply: number; analyzed?: AnalyzedMove };
      black?: { san: string; ply: number; analyzed?: AnalyzedMove };
    }> = [];
    for (let i = 0; i < game.moves.length; i += 2) {
      pairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: { san: game.moves[i], ply: i + 1, analyzed: activeMoves[i] },
        black: game.moves[i + 1]
          ? { san: game.moves[i + 1], ply: i + 2, analyzed: activeMoves[i + 1] }
          : undefined,
      });
    }
    return pairs;
  }, [game.moves, activeMoves]);

  const classLabel = (c: MoveClassification): string => {
    switch (c) {
      case 'book': return t.book;
      case 'brilliant': return t.brilliant;
      case 'great': return t.great;
      case 'best': return t.best;
      case 'good': return t.good;
      case 'inaccuracy': return t.inaccuracy;
      case 'mistake': return t.mistake;
      case 'blunder': return t.blunder;
    }
  };

  const countOrder: MoveClassification[] = ['brilliant', 'great', 'best', 'inaccuracy', 'mistake', 'blunder'];

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-4 pb-24 lg:pb-8">
      {/* Top Analysis Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#141418] border border-[#D4AF37]/25 text-[#F5F1E8] hover:border-[#D4AF37]/60 transition-colors"
            aria-label={t.backToLobby}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#F5F1E8] truncate">
              {t.analysisTitle}
            </h1>
            <p className="text-xs text-[#A8A092] truncate">
              {game.whiteName} vs {game.blackName} · {game.result === 'white' ? t.whiteWins : game.result === 'black' ? t.blackWins : t.drawResult} ({formatResultReason(game.resultReason, t)})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={settings.analysisDepth}
            onChange={(e) => {
              const d = Number(e.target.value) as 2 | 3 | 4;
              onChangeDepth(d);
            }}
            aria-label={t.analysisDepth}
            className="h-10 rounded-xl bg-[#141418] border border-[#D4AF37]/25 px-3 text-xs font-medium text-[#F5F1E8] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value={2}>{t.analysisDepth} 2 (Fast)</option>
            <option value={3}>{t.analysisDepth} 3 (Deep)</option>
            <option value={4}>{t.analysisDepth} 4 (Master)</option>
          </select>

          <button
            type="button"
            onClick={() => runAnalysis(settings.analysisDepth)}
            disabled={isAnalyzing || game.moves.length === 0}
            className="flex h-10 items-center gap-1.5 rounded-xl gold-button px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
            <span>{analysis ? t.reAnalyze : t.runAnalysis}</span>
          </button>
        </div>
      </div>

      {/* Streaming Progress Bar */}
      {isAnalyzing && (
        <div className="mb-4 rounded-xl bg-[#141418] border border-[#D4AF37]/25 p-3">
          <div className="flex items-center justify-between text-xs text-[#E8CA68] mb-1.5">
            <span>{t.analyzing}...</span>
            <span className="font-mono-tabular">{progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#24232A]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#9A7D24] to-[#E8CA68] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl bg-red-950/40 border border-red-500/40 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Board + Eval Bar + Stepper */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-stretch gap-2">
            <EvalBar
              evalCp={currentEval}
              mate={currentAnalyzed?.mateAfter ?? null}
              orientation={orientation}
              className="my-1"
            />
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={currentPos.fen}
                orientation={orientation}
                themeId={settings.boardTheme}
                showCoordinates={settings.showCoordinates}
                showLegalMoves={false}
                interactive={false}
                lastMove={currentPos.lastMove}
                arrows={arrows}
                badgeSquare={badgeSquare}
              />
            </div>
          </div>

          {/* Selected Move Evaluation Insight */}
          <div className="rounded-xl bg-[#121216] border border-[#D4AF37]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 min-h-[56px]">
            {currentAnalyzed ? (
              <>
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg px-1.5 text-xs font-bold font-mono-tabular"
                    style={{
                      backgroundColor: CLASSIFICATION_META[currentAnalyzed.classification].bg,
                      color: CLASSIFICATION_META[currentAnalyzed.classification].color,
                      border: `1px solid ${CLASSIFICATION_META[currentAnalyzed.classification].border}`,
                    }}
                  >
                    {CLASSIFICATION_META[currentAnalyzed.classification].symbol}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#F5F1E8]">
                      {currentAnalyzed.moveNumber}
                      {currentAnalyzed.color === 'w' ? '.' : '...'} {currentAnalyzed.san}{' '}
                      <span
                        className="text-xs font-medium"
                        style={{ color: CLASSIFICATION_META[currentAnalyzed.classification].color }}
                      >
                        {classLabel(currentAnalyzed.classification)}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#A8A092]">
                      {currentAnalyzed.bestMoveSan && currentAnalyzed.bestMoveSan !== currentAnalyzed.san
                        ? `${t.bestMove}: ${currentAnalyzed.bestMoveSan} · `
                        : ''}
                      {t.cpLossLabel}: {(currentAnalyzed.cpLoss / 100).toFixed(2)}
                    </p>
                  </div>
                </div>
                <span className="font-mono-tabular text-sm font-semibold text-[#E8CA68]">
                  {formatEvalScore(currentAnalyzed.evalAfter, currentAnalyzed.mateAfter)}
                </span>
              </>
            ) : (
              <p className="text-xs text-[#A8A092]">
                {activePly === 0
                  ? `${t.evalLabel}: ${formatEvalScore(currentEval)} · Step through moves or click the graph.`
                  : t.analyzing}
              </p>
            )}
          </div>

          {/* Playback Stepper Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#121216] border border-[#D4AF37]/20 p-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => { setIsPlaying(false); setActivePly(0); }}
                disabled={activePly === 0}
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] disabled:opacity-35 transition-colors"
                aria-label="Start"
              >
                <ChevronFirst className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => { setIsPlaying(false); setActivePly((p) => Math.max(0, p - 1)); }}
                disabled={activePly === 0}
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] disabled:opacity-35 transition-colors"
                aria-label="Previous move"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activePly >= totalPlies) setActivePly(0);
                  setIsPlaying((p) => !p);
                }}
                disabled={totalPlies === 0}
                className="flex h-11 items-center gap-1.5 rounded-lg gold-button px-4 text-xs font-semibold"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? t.pause : t.autoPlay}</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsPlaying(false); setActivePly((p) => Math.min(totalPlies, p + 1)); }}
                disabled={activePly >= totalPlies}
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] disabled:opacity-35 transition-colors"
                aria-label="Next move"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => { setIsPlaying(false); setActivePly(totalPlies); }}
                disabled={activePly >= totalPlies}
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] disabled:opacity-35 transition-colors"
                aria-label="End"
              >
                <ChevronLast className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleBestArrow}
                className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium border transition-colors ${
                  settings.showBestMoveArrow
                    ? 'bg-teal-950/50 border-teal-500/45 text-teal-200'
                    : 'bg-[#1C1B21] border-transparent text-[#A8A092]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.showBestArrow}</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] transition-colors"
                aria-label={t.flip}
                title={t.flip}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => downloadPgnFile(game.pgn || game.moves.join(' '), `chess-master-${game.id}.pgn`)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1C1B21] text-[#F5F1E8] hover:bg-[#27262F] transition-colors"
                aria-label={t.exportPgn}
                title={t.exportPgn}
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Eval Graph, Accuracy, Key Moments & Move Table */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Interactive Evaluation Graph */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-3.5">
            <h2 className="text-xs font-semibold text-[#A8A092] mb-2">{t.evalGraph}</h2>
            <EvalGraph
              evals={activeEvals}
              moves={activeMoves}
              activePly={activePly}
              onSelectPly={(ply) => {
                setIsPlaying(false);
                setActivePly(ply);
              }}
              totalPlies={totalPlies}
            />
          </div>

          {/* Accuracy Summary & Classification Counts */}
          {analysis && (
            <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-4">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-xl bg-[#EAE2D1] px-3 py-2.5 text-[#141418]">
                  <p className="text-[11px] font-medium opacity-75 truncate">{game.whiteName}</p>
                  <p className="font-mono-tabular text-2xl font-bold leading-tight">
                    {analysis.summary.whiteAccuracy.toFixed(1)}%
                  </p>
                  <p className="text-[10px] font-medium opacity-70">{t.accuracy}</p>
                </div>
                <div className="rounded-xl bg-[#1D1C22] border border-[#D4AF37]/30 px-3 py-2.5 text-[#F5F1E8]">
                  <p className="text-[11px] font-medium text-[#A8A092] truncate">{game.blackName}</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#E8CA68] leading-tight">
                    {analysis.summary.blackAccuracy.toFixed(1)}%
                  </p>
                  <p className="text-[10px] font-medium text-[#A8A092]">{t.accuracy}</p>
                </div>
              </div>

              <p className="text-xs font-semibold text-[#A8A092] mb-2">{t.classification}</p>
              <div className="space-y-1.5">
                {countOrder.map((c) => {
                  const meta = CLASSIFICATION_META[c];
                  return (
                    <div key={c} className="grid grid-cols-12 items-center text-xs py-0.5">
                      <span className="col-span-2 font-mono-tabular font-semibold text-[#F5F1E8]">
                        {analysis.summary.whiteCounts[c]}
                      </span>
                      <div className="col-span-8 flex items-center justify-center gap-1.5">
                        <span
                          className="inline-flex h-5 min-w-[22px] items-center justify-center rounded px-1 text-[10px] font-bold font-mono-tabular"
                          style={{ backgroundColor: meta.bg, color: meta.color }}
                        >
                          {meta.symbol}
                        </span>
                        <span className="text-[#D2C9B8]">{classLabel(c)}</span>
                      </div>
                      <span className="col-span-2 text-right font-mono-tabular font-semibold text-[#F5F1E8]">
                        {analysis.summary.blackCounts[c]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Key Moments */}
              {analysis.summary.keyMoments.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#D4AF37]/15">
                  <p className="text-xs font-semibold text-[#A8A092] mb-2">{t.keyMoments}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.summary.keyMoments.map((km) => {
                      const meta = CLASSIFICATION_META[km.classification];
                      return (
                        <button
                          key={km.ply}
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            setActivePly(km.ply);
                          }}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-mono-tabular font-medium transition-colors"
                          style={{
                            backgroundColor: meta.bg,
                            color: meta.color,
                            border: `1px solid ${meta.border}`,
                          }}
                        >
                          <span>
                            {km.moveNumber}
                            {km.color === 'w' ? '.' : '...'}
                            {km.san}
                          </span>
                          <span className="font-bold">{meta.symbol}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Move Notation List */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-3.5">
            <h2 className="text-xs font-semibold text-[#A8A092] mb-2">{t.moves}</h2>
            <div className="max-h-64 overflow-y-auto pr-1 space-y-0.5">
              {movePairs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#756F64]">{t.noMovesYet}</p>
              ) : (
                movePairs.map((pair) => (
                  <div key={pair.moveNumber} className="grid grid-cols-12 items-center text-xs gap-1">
                    <span className="col-span-2 font-mono-tabular text-[#756F64] pl-1">{pair.moveNumber}.</span>
                    <div className="col-span-5">
                      {pair.white && (
                        <button
                          type="button"
                          onClick={() => { setIsPlaying(false); setActivePly(pair.white!.ply); }}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 font-mono-tabular transition-colors ${
                            activePly === pair.white.ply
                              ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                              : 'hover:bg-[#1E1D24] text-[#F5F1E8]'
                          }`}
                        >
                          <span>{pair.white.san}</span>
                          {pair.white.analyzed && pair.white.analyzed.classification !== 'good' && (
                            <span
                              className="text-[10px] font-bold"
                              style={{
                                color:
                                  activePly === pair.white.ply
                                    ? '#09090B'
                                    : CLASSIFICATION_META[pair.white.analyzed.classification].color,
                              }}
                            >
                              {CLASSIFICATION_META[pair.white.analyzed.classification].symbol}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                    <div className="col-span-5">
                      {pair.black && (
                        <button
                          type="button"
                          onClick={() => { setIsPlaying(false); setActivePly(pair.black!.ply); }}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 font-mono-tabular transition-colors ${
                            activePly === pair.black.ply
                              ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                              : 'hover:bg-[#1E1D24] text-[#F5F1E8]'
                          }`}
                        >
                          <span>{pair.black.san}</span>
                          {pair.black.analyzed && pair.black.analyzed.classification !== 'good' && (
                            <span
                              className="text-[10px] font-bold"
                              style={{
                                color:
                                  activePly === pair.black.ply
                                    ? '#09090B'
                                    : CLASSIFICATION_META[pair.black.analyzed.classification].color,
                              }}
                            >
                              {CLASSIFICATION_META[pair.black.analyzed.classification].symbol}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
