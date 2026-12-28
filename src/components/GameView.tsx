import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Flag,
  Handshake,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  Undo2,
  RefreshCw,
} from 'lucide-react';
import { ChessBoard, type BoardArrow } from './ChessBoard';
import { ChessBoard3D } from './ChessBoard3D';
import { EvalBar } from './EvalBar';
import { ChessPiece } from './ChessPieces';
import { AnimeVictoryOverlay } from './AnimeVictoryOverlay';
import { formatClock, getCapturedMaterial } from '../utils/format';
import { buildPgnText, detectGamePhase, detectOpening } from '../utils/openingDetector';
import { formatResultReason, type Translations } from '../i18n';
import type {
  ChatMessage,
  Difficulty,
  GameMode,
  PieceColor,
  PieceType,
  TimeControlMinutes,
  UserSettings,
} from '../types';

interface GameViewProps {
  mode: GameMode;
  difficulty?: Difficulty;
  fen: string;
  moves: string[];
  lastMove: { from: string; to: string } | null;
  playerColor: PieceColor;
  orientation: PieceColor;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  whiteMs: number;
  blackMs: number;
  timeControlMinutes: TimeControlMinutes;
  evalCp: number;
  evalMate: number | null;
  isEngineThinking: boolean;
  hintArrow: BoardArrow | null;
  isSaved: boolean;
  gameOver: { result: 'white' | 'black' | 'draw'; reason: string; ratingDelta?: number } | null;
  drawOfferFrom?: PieceColor | null;
  undoRequestFrom?: PieceColor | null;
  rematchOfferFrom?: PieceColor | null;
  messages?: ChatMessage[];
  settings: UserSettings;
  t: Translations;
  onMove: (from: string, to: string, promotion?: PieceType) => void;
  onUndo: () => void;
  onRestart: () => void;
  onResign: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onRespondUndo: (accept: boolean) => void;
  onRematch: () => void;
  onFlip: () => void;
  onHint: () => void;
  onSave: () => void;
  onAnalyze: () => void;
  onBack: () => void;
  onSendChat?: (text: string) => void;
  onToggleBoardMode?: (mode: '2d' | '3d') => void;
  lastMatchXp?: number;
  repetitionCount?: number;
  illegalMoves?: { w: number; b: number };
  illegalMoveWarning?: string | null;
  onIllegalMove?: (from: string, to: string, color: PieceColor) => void;
}

export const GameView: React.FC<GameViewProps> = ({
  mode,
  fen,
  moves,
  lastMove,
  playerColor,
  orientation,
  whiteName,
  blackName,
  whiteRating,
  blackRating,
  whiteMs,
  blackMs,
  timeControlMinutes,
  evalCp,
  evalMate,
  isEngineThinking,
  hintArrow,
  isSaved,
  gameOver,
  drawOfferFrom,
  undoRequestFrom,
  rematchOfferFrom,
  messages = [],
  settings,
  t,
  onMove,
  onUndo,
  onRestart,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onRespondUndo,
  onRematch,
  onFlip,
  onHint,
  onSave,
  onAnalyze,
  onBack,
  onSendChat,
  onToggleBoardMode,
  lastMatchXp,
  repetitionCount = 1,
  illegalMoves,
  illegalMoveWarning = null,
  onIllegalMove,
}) => {
  const is3D = settings.boardMode === '3d';
  const [confirmAction, setConfirmAction] = useState<'resign' | 'restart' | null>(null);
  const [chatText, setChatText] = useState('');
  const [sideTab, setSideTab] = useState<'moves' | 'chat'>('moves');
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const [previewPly, setPreviewPly] = useState<number | null>(null);
  const [showOpeningTip, setShowOpeningTip] = useState(false);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const movesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!gameOver) {
      setVictoryDismissed(false);
    }
  }, [gameOver]);

  // Reset preview back to live whenever a new move is played or game resets
  useEffect(() => {
    setPreviewPly(null);
    if (moves.length > 0 && sideTab === 'moves') {
      movesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [moves.length, sideTab]);

  // Build preview snapshot when user clicks a past move to inspect the position
  const previewState = useMemo(() => {
    if (previewPly === null || previewPly < 0 || previewPly > moves.length) return null;
    const c = new Chess();
    let mvObj: { from: string; to: string } | null = null;
    for (let i = 0; i < previewPly; i++) {
      try {
        const applied = c.move(moves[i]);
        if (applied) mvObj = { from: applied.from, to: applied.to };
      } catch {
        break;
      }
    }
    return { fen: c.fen(), lastMove: mvObj };
  }, [previewPly, moves]);

  const displayedFen = previewState ? previewState.fen : fen;
  const displayedLastMove = previewState ? previewState.lastMove : lastMove;
  const isPreviewing = previewState !== null;

  const detectedOpening = useMemo(() => detectOpening(moves), [moves]);
  const gamePhase = useMemo(() => detectGamePhase(fen, moves.length), [fen, moves.length]);

  const handleCopyPgn = () => {
    if (moves.length === 0) return;
    const text = buildPgnText(moves, whiteName, blackName, gameOver?.result ?? null);
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedPgn(true);
      window.setTimeout(() => setCopiedPgn(false), 1800);
    }).catch(() => {});
  };

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const turn = chess.turn() as PieceColor;
  const isUnlimited = timeControlMinutes === 0;
  const captured = useMemo(() => getCapturedMaterial(fen), [fen]);

  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const allowedColor: PieceColor | 'both' | null = gameOver
    ? null
    : mode === 'local'
    ? 'both'
    : playerColor;

  const movePairs = useMemo(() => {
    const list: Array<{ num: number; w: string; b?: string }> = [];
    for (let i = 0; i < moves.length; i += 2) {
      list.push({ num: Math.floor(i / 2) + 1, w: moves[i], b: moves[i + 1] });
    }
    return list;
  }, [moves]);

  const renderPlayerStrip = (color: PieceColor) => {
    const name = color === 'w' ? whiteName : blackName;
    const rating = color === 'w' ? whiteRating : blackRating;
    const clockMs = color === 'w' ? whiteMs : blackMs;
    const isActive = !gameOver && turn === color;
    const isLow = !isUnlimited && clockMs > 0 && clockMs < 20000;
    const pieces = color === 'w' ? captured.capturedByWhite : captured.capturedByBlack;
    const matAdv = color === 'w' ? captured.materialDiff : -captured.materialDiff;

    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border transition-colors ${
          isActive
            ? 'bg-[#191713] border-[#D4AF37]/50'
            : 'bg-[#121216] border-[#D4AF37]/15'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-sm font-bold font-display ${
              color === 'w'
                ? 'bg-[#EAE2D1] text-[#141418] border-[#D4AF37]/40'
                : 'bg-[#1D1C22] text-[#E8CA68] border-[#D4AF37]/35'
            }`}
          >
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#F5F1E8] truncate">{name}</span>
              {rating !== undefined && (
                <span className="text-[11px] font-mono-tabular text-[#A8A092]">({rating})</span>
              )}
              {illegalMoves && illegalMoves[color] > 0 && (
                <span className="shrink-0 font-mono-tabular text-[10px] font-semibold text-red-400">
                  · {illegalMoves[color]}/2
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 h-4 overflow-hidden">
              {pieces.slice(0, 8).map((pt, idx) => (
                <span key={`${pt}-${idx}`} className="w-3.5 h-3.5 inline-block opacity-85">
                  <ChessPiece type={pt} color={color === 'w' ? 'b' : 'w'} />
                </span>
              ))}
              {matAdv > 0 && (
                <span className="text-[10px] font-mono-tabular font-semibold text-[#E8CA68] ml-0.5">
                  +{matAdv}
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className={`flex h-10 min-w-[78px] shrink-0 items-center justify-center rounded-lg px-2.5 font-mono-tabular text-base font-bold border ${
            isLow
              ? 'bg-red-950/60 border-red-500/60 text-red-200'
              : isActive
              ? 'bg-[#D4AF37] border-[#E8CA68] text-[#09090B]'
              : 'bg-[#0C0C0F] border-[#D4AF37]/15 text-[#D2C9B8]'
          }`}
        >
          {formatClock(clockMs, isUnlimited)}
        </div>
      </div>
    );
  };

  const resultHeadline = useMemo(() => {
    if (!gameOver) return '';
    if (gameOver.result === 'draw') return t.drawResult;
    if (mode === 'local') return gameOver.result === 'white' ? t.whiteWins : t.blackWins;
    const won =
      (gameOver.result === 'white' && playerColor === 'w') ||
      (gameOver.result === 'black' && playerColor === 'b');
    return won ? t.youWon : t.youLost;
  }, [gameOver, mode, playerColor, t]);

  const isVictory = useMemo(() => {
    if (!gameOver || gameOver.result === 'draw') return false;
    if (mode === 'local') return true;
    return (
      (gameOver.result === 'white' && playerColor === 'w') ||
      (gameOver.result === 'black' && playerColor === 'b')
    );
  }, [gameOver, mode, playerColor]);

  const rematchLabel =
    rematchOfferFrom && rematchOfferFrom === playerColor
      ? t.waitingRematch
      : rematchOfferFrom
      ? `${t.accept} ${t.rematch}`
      : mode === 'online'
      ? t.rematch
      : t.newGame;

  const victorySubtitle = gameOver
    ? mode === 'local'
      ? `${resultHeadline} · ${formatResultReason(gameOver.reason, t)}`
      : formatResultReason(gameOver.reason, t)
    : '';

  return (
    <div className="mx-auto w-full max-w-6xl px-2.5 sm:px-6 py-3 pb-24 lg:pb-8">
      {/* Full-Screen Animated Victory, Defeat, or Draw Celebration */}
      {gameOver && !victoryDismissed && (
        <AnimeVictoryOverlay
          variant={gameOver.result === 'draw' ? 'draw' : isVictory ? 'victory' : 'defeat'}
          headline={
            gameOver.result === 'draw'
              ? t.drawResult
              : mode === 'local'
              ? resultHeadline
              : isVictory
              ? 'YOU WIN!'
              : t.youLost
          }
          subtitle={victorySubtitle}
          isCheckmate={gameOver.reason === 'checkmate'}
          xpEarned={lastMatchXp}
          ratingDelta={gameOver.ratingDelta}
          rematchLabel={rematchLabel}
          analyzeLabel={t.analyzeGame}
          lobbyLabel={t.backToLobby}
          ratingLabel={t.rating}
          showAnalyze={moves.length > 0}
          onAnalyze={onAnalyze}
          onRematch={onRematch}
          onBack={onBack}
          onClose={() => setVictoryDismissed(true)}
        />
      )}

      {/* Compact top contextual bar */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#121216] border border-[#D4AF37]/20 px-3 text-xs font-medium text-[#D2C9B8] hover:text-[#F5F1E8] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t.backToLobby}</span>
        </button>

        <div className="text-xs font-medium text-[#E8CA68] truncate flex items-center gap-2">
          <span>
            {gameOver
              ? `${resultHeadline} · ${formatResultReason(gameOver.reason, t)}`
              : isEngineThinking
              ? t.thinking
              : mode === 'local'
              ? `${turn === 'w' ? t.white : t.black}`
              : turn === playerColor
              ? t.yourTurn
              : t.opponentTurn}
          </span>
          {!gameOver && repetitionCount === 2 && (
            <span className="shrink-0 text-[11px] font-semibold text-amber-300">
              · {t.repetition} 2/3
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleBoardMode && (
            <button
              type="button"
              onClick={() => onToggleBoardMode(is3D ? '2d' : '3d')}
              className={`press-scale flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                is3D
                  ? 'bg-[#D4AF37] border-[#E8CA68] text-[#09090B]'
                  : 'bg-[#121216] border-[#D4AF37]/25 text-[#E8CA68] hover:border-[#D4AF37]'
              }`}
              aria-label={is3D ? 'Switch to 2D board' : 'Switch to 3D board'}
              title={is3D ? 'Switch to 2D board' : 'Switch to 3D board'}
            >
              <Box className="h-3.5 w-3.5" />
              <span>{is3D ? '3D' : '2D'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onFlip}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#121216] border border-[#D4AF37]/20 text-[#D2C9B8] hover:text-[#E8CA68]"
            aria-label={t.flip}
            title={t.flip}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 landscape:grid-cols-12 lg:grid-cols-12 gap-4 items-start">
        {/* Main Board Column */}
        <div className="landscape:col-span-6 lg:col-span-7 flex flex-col gap-2">
          {renderPlayerStrip(topColor)}

          <div className="relative flex items-stretch gap-1.5 sm:gap-2 landscape:w-full landscape:max-w-[min(100%,calc(100svh-10rem))] landscape:mx-auto lg:max-w-none">
            {settings.showEvalBar && mode !== 'online' && (
              <EvalBar evalCp={evalCp} mate={evalMate} orientation={orientation} className="my-1" />
            )}

            <div className="relative flex-1 min-w-0">
              {is3D ? (
                <ChessBoard3D
                  fen={displayedFen}
                  orientation={orientation}
                  themeId={settings.boardTheme}
                  showCoordinates={settings.showCoordinates}
                  showLegalMoves={settings.showLegalMoves}
                  interactive={!gameOver && !isPreviewing}
                  allowedColor={allowedColor}
                  lastMove={displayedLastMove}
                  arrows={!isPreviewing && hintArrow ? [hintArrow] : []}
                  onMove={onMove}
                  onIllegalMove={onIllegalMove}
                  promotionTitle={t.promotionTitle}
                  onFallbackTo2D={() => onToggleBoardMode?.('2d')}
                />
              ) : (
                <ChessBoard
                  fen={displayedFen}
                  orientation={orientation}
                  themeId={settings.boardTheme}
                  showCoordinates={settings.showCoordinates}
                  showLegalMoves={settings.showLegalMoves}
                  interactive={!gameOver && !isPreviewing}
                  allowedColor={allowedColor}
                  lastMove={displayedLastMove}
                  arrows={!isPreviewing && hintArrow ? [hintArrow] : []}
                  onMove={onMove}
                  onIllegalMove={onIllegalMove}
                  promotionTitle={t.promotionTitle}
                />
              )}

              {/* Illegal Move Strike Warning */}
              {!gameOver && illegalMoveWarning && (
                <div className="pointer-events-none absolute left-1/2 top-2.5 z-40 -translate-x-1/2 rounded-xl bg-red-950/95 border border-red-500/70 px-3.5 py-2 text-center text-xs font-semibold text-red-100 shadow-2xl whitespace-nowrap max-w-[92%] truncate">
                  {illegalMoveWarning}
                </div>
              )}

              {/* Subtle Return-to-Live bar when inspecting earlier move */}
              {isPreviewing && (
                <button
                  type="button"
                  onClick={() => setPreviewPly(null)}
                  className="press-scale absolute left-1/2 top-2.5 z-30 -translate-x-1/2 flex h-8 items-center gap-1.5 rounded-full bg-black/85 border border-[#E8CA68]/60 px-3.5 text-[11px] font-semibold text-[#F6E5A6] shadow-lg"
                >
                  <span>Previewing move {previewPly}/{moves.length}</span>
                  <span aria-hidden="true">·</span>
                  <span className="underline">Live</span>
                </button>
              )}

              {/* Game Over Summary Overlay (no backdrop-filter over active WebGL canvas) */}
              {gameOver && (
                <div className={`absolute inset-0 z-40 flex items-center justify-center p-4 rounded-xl ${is3D ? 'bg-black/80' : 'bg-black/72 backdrop-blur-sm'}`}>
                  <div className="w-full max-w-xs rounded-2xl bg-[#121216] border border-[#D4AF37]/50 p-5 text-center shadow-2xl">
                    <p className="font-display text-2xl font-bold gold-shimmer-text mb-1">
                      {resultHeadline}
                    </p>
                    <p className="text-xs text-[#A8A092] mb-2">
                      {formatResultReason(gameOver.reason, t)}
                    </p>
                    {gameOver.ratingDelta !== undefined && (
                      <p className="font-mono-tabular text-sm font-semibold text-[#E8CA68] mb-4">
                        {t.rating}: {gameOver.ratingDelta >= 0 ? `+${gameOver.ratingDelta}` : gameOver.ratingDelta}
                      </p>
                    )}

                    <div className="space-y-2">
                      {victoryDismissed && (
                        <button
                          type="button"
                          onClick={() => setVictoryDismissed(false)}
                          className="w-full h-9 rounded-xl bg-[#1D1C22] border border-[#E8CA68]/45 text-xs font-semibold text-[#E8CA68] hover:border-[#F6E5A6] transition-colors"
                        >
                          {resultHeadline}
                        </button>
                      )}
                      {moves.length > 0 && (
                        <button
                          type="button"
                          onClick={onAnalyze}
                          className="w-full h-11 rounded-xl gold-button text-sm font-semibold flex items-center justify-center gap-2"
                        >
                          <BarChart3 className="h-4 w-4" />
                          <span>{t.analyzeGame}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onRematch}
                        className="w-full h-10 rounded-xl bg-[#1D1C22] border border-[#D4AF37]/35 text-xs font-semibold text-[#F5F1E8] hover:bg-[#27252E] transition-colors"
                      >
                        {rematchLabel}
                      </button>
                      <button
                        type="button"
                        onClick={onBack}
                        className="w-full h-9 rounded-lg text-xs font-medium text-[#A8A092] hover:text-[#F5F1E8]"
                      >
                        {t.backToLobby}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {renderPlayerStrip(bottomColor)}

          {/* Incoming Online Offers */}
          {!gameOver && drawOfferFrom && drawOfferFrom !== playerColor && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#1C180F] border border-[#D4AF37]/45 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#F5F1E8]">{t.drawOffered}</span>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => onRespondDraw(true)} className="h-8 rounded-lg gold-button px-3 font-semibold">
                  {t.accept}
                </button>
                <button type="button" onClick={() => onRespondDraw(false)} className="h-8 rounded-lg bg-[#24232A] px-3 font-medium text-[#F5F1E8]">
                  {t.decline}
                </button>
              </div>
            </div>
          )}

          {!gameOver && undoRequestFrom && undoRequestFrom !== playerColor && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#1C180F] border border-[#D4AF37]/45 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#F5F1E8]">{t.undoRequested}</span>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => onRespondUndo(true)} className="h-8 rounded-lg gold-button px-3 font-semibold">
                  {t.accept}
                </button>
                <button type="button" onClick={() => onRespondUndo(false)} className="h-8 rounded-lg bg-[#24232A] px-3 font-medium text-[#F5F1E8]">
                  {t.decline}
                </button>
              </div>
            </div>
          )}

          {/* Inline Confirm Prompt (replaces window.confirm) */}
          {confirmAction && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-red-950/40 border border-red-500/40 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-red-100">
                {confirmAction === 'resign' ? t.confirmResign : t.confirmRestart}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const action = confirmAction;
                    setConfirmAction(null);
                    if (action === 'resign') onResign();
                    else onRestart();
                  }}
                  className="h-8 rounded-lg bg-red-600 px-3 font-semibold text-white hover:bg-red-500"
                >
                  {confirmAction === 'resign' ? t.resign : t.restart}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="h-8 rounded-lg bg-[#24232A] px-3 font-medium text-[#F5F1E8]"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          {/* Bottom Game Action Toolbar */}
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={moves.length === 0 || Boolean(gameOver)}
              className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#D2C9B8] hover:border-[#D4AF37]/50 disabled:opacity-35 transition-colors"
            >
              <Undo2 className="h-4 w-4 mb-0.5" />
              <span>{t.undo}</span>
            </button>

            {mode === 'online' ? (
              <button
                type="button"
                onClick={onOfferDraw}
                disabled={Boolean(gameOver) || Boolean(drawOfferFrom)}
                className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#D2C9B8] hover:border-[#D4AF37]/50 disabled:opacity-35 transition-colors"
              >
                <Handshake className="h-4 w-4 mb-0.5" />
                <span>{t.draw}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onHint}
                disabled={Boolean(gameOver) || isEngineThinking}
                className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#E8CA68] hover:border-[#D4AF37]/50 disabled:opacity-35 transition-colors"
              >
                <Lightbulb className="h-4 w-4 mb-0.5" />
                <span>{t.hint}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSave}
              disabled={moves.length === 0}
              className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#D2C9B8] hover:border-[#D4AF37]/50 disabled:opacity-35 transition-colors"
            >
              <Save className={`h-4 w-4 mb-0.5 ${isSaved ? 'text-emerald-400' : ''}`} />
              <span>{isSaved ? t.saved : t.save}</span>
            </button>

            {mode === 'online' ? (
              <button
                type="button"
                onClick={onAnalyze}
                disabled={moves.length === 0}
                className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#E8CA68] hover:border-[#D4AF37]/50 disabled:opacity-35 transition-colors"
              >
                <BarChart3 className="h-4 w-4 mb-0.5" />
                <span>{t.reviewAnalyze}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (moves.length > 0 && !gameOver ? setConfirmAction('restart') : onRestart())}
                className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-[#D2C9B8] hover:border-[#D4AF37]/50 transition-colors"
              >
                <RefreshCw className="h-4 w-4 mb-0.5" />
                <span>{t.restart}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmAction('resign')}
              disabled={Boolean(gameOver)}
              className="flex h-11 flex-col items-center justify-center rounded-xl bg-[#121216] border border-[#D4AF37]/20 text-[10px] font-medium text-red-300 hover:border-red-500/50 disabled:opacity-35 transition-colors"
            >
              <Flag className="h-4 w-4 mb-0.5" />
              <span>{t.resign}</span>
            </button>
          </div>
        </div>

        {/* Right Side Panel: Opening Info, Notation, Replay & Online Chat */}
        <div className="landscape:col-span-6 lg:col-span-5 flex flex-col gap-3">
          <div className="rounded-2xl bg-[#121216]/90 backdrop-blur-md border border-[#D4AF37]/20 p-4 flex flex-col min-h-[280px] max-h-[560px]">
            <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/15 pb-2.5 mb-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSideTab('moves')}
                  className={`press-scale h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    sideTab === 'moves' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
                  }`}
                >
                  {t.moves} ({moves.length})
                </button>
                {mode === 'online' && (
                  <button
                    type="button"
                    onClick={() => setSideTab('chat')}
                    className={`press-scale flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      sideTab === 'chat' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Chat</span>
                  </button>
                )}
              </div>
              {moves.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyPgn}
                    className="press-scale text-xs font-medium text-[#A8A092] hover:text-[#E8CA68] flex items-center gap-1 transition-colors"
                    title="Copy PGN"
                  >
                    {copiedPgn ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{copiedPgn ? 'Copied' : 'PGN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAnalyze}
                    className="press-scale text-xs font-semibold text-[#E8CA68] hover:underline flex items-center gap-1"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>{t.reviewAnalyze}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Clean Unboxed Match Phase & Material Readout */}
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#A8A092] pb-2 mb-2 border-b border-[#D4AF37]/10">
              <span>
                {gamePhase}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="tabular-nums">{Math.ceil(moves.length / 2)} {t.moves.toLowerCase()}</span>
              </span>
              <span className="font-mono-tabular text-[#D2C9B8]">
                {captured.materialDiff === 0
                  ? 'Equal'
                  : captured.materialDiff > 0
                  ? `W +${captured.materialDiff}`
                  : `B +${Math.abs(captured.materialDiff)}`}
              </span>
            </div>

            {/* Live Opening Detector with Expandable Idea */}
            {detectedOpening && (
              <div className="mb-2.5 border-b border-[#D4AF37]/12 pb-2.5">
                <button
                  type="button"
                  onClick={() => setShowOpeningTip((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 text-left group"
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-[#E8CA68]">
                    <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-85" />
                    <span className="truncate">
                      {detectedOpening.entry.eco ? `${detectedOpening.entry.eco} · ` : ''}
                      {detectedOpening.entry.name}
                    </span>
                  </span>
                  <span className="text-[11px] text-[#A8A092] group-hover:text-[#F5F1E8] shrink-0">
                    {showOpeningTip ? 'Hide tip' : 'Idea'}
                  </span>
                </button>
                {showOpeningTip && (
                  <p className="view-enter mt-1.5 text-xs leading-relaxed text-[#D2C9B8]">
                    {detectedOpening.entry.keyIdeas[0] ?? detectedOpening.entry.summary}
                  </p>
                )}
              </div>
            )}

            {sideTab === 'moves' ? (
              <>
                <div className="flex-1 overflow-y-auto pr-1 space-y-0.5">
                  {movePairs.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#756F64]">{t.noMovesYet}</p>
                  ) : (
                    movePairs.map((pair) => {
                      const wPly = (pair.num - 1) * 2 + 1;
                      const bPly = (pair.num - 1) * 2 + 2;
                      const activePly = isPreviewing ? previewPly : moves.length;
                      return (
                        <div
                          key={pair.num}
                          className="grid grid-cols-12 items-center text-xs font-mono-tabular py-0.5 px-1 rounded-md hover:bg-[#1A1920]/70"
                        >
                          <span className="col-span-2 text-[#756F64] pl-1">{pair.num}.</span>
                          <button
                            type="button"
                            onClick={() => setPreviewPly(wPly === moves.length ? null : wPly)}
                            className={`col-span-5 text-left rounded px-2 py-1 transition-colors ${
                              activePly === wPly
                                ? 'bg-[#D4AF37]/20 text-[#F6E5A6] font-semibold'
                                : 'text-[#F5F1E8] hover:bg-white/5'
                            }`}
                          >
                            {pair.w}
                          </button>
                          {pair.b ? (
                            <button
                              type="button"
                              onClick={() => setPreviewPly(bPly === moves.length ? null : bPly)}
                              className={`col-span-5 text-left rounded px-2 py-1 transition-colors ${
                                activePly === bPly
                                  ? 'bg-[#D4AF37]/20 text-[#F6E5A6] font-semibold'
                                  : 'text-[#D2C9B8] hover:bg-white/5'
                              }`}
                            >
                              {pair.b}
                            </button>
                          ) : (
                            <span className="col-span-5" />
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={movesEndRef} />
                </div>

                {/* Move-by-Move Scrubber Controls */}
                {moves.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#D4AF37]/12 grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewPly(0)}
                      disabled={(isPreviewing ? previewPly : moves.length) === 0}
                      aria-label="Start of game"
                      className="press-scale flex h-8 items-center justify-center rounded-lg bg-[#1A1920] text-[#D2C9B8] hover:text-[#E8CA68] disabled:opacity-30"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = isPreviewing && previewPly !== null ? previewPly : moves.length;
                        setPreviewPly(Math.max(0, cur - 1));
                      }}
                      disabled={(isPreviewing ? previewPly : moves.length) === 0}
                      aria-label="Previous move"
                      className="press-scale flex h-8 items-center justify-center rounded-lg bg-[#1A1920] text-[#D2C9B8] hover:text-[#E8CA68] disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPreviewing || previewPly === null) return;
                        const next = previewPly + 1;
                        setPreviewPly(next >= moves.length ? null : next);
                      }}
                      disabled={!isPreviewing}
                      aria-label="Next move"
                      className="press-scale flex h-8 items-center justify-center rounded-lg bg-[#1A1920] text-[#D2C9B8] hover:text-[#E8CA68] disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPly(null)}
                      disabled={!isPreviewing}
                      aria-label="Return to live position"
                      className="press-scale flex h-8 items-center justify-center rounded-lg bg-[#1A1920] text-[#E8CA68] hover:bg-[#D4AF37]/15 disabled:opacity-30"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-1 flex-col min-h-0">
                <div className="flex-1 overflow-y-auto space-y-2 mb-3 pr-1">
                  {messages.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#756F64]">{t.chatPlaceholder}</p>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className="rounded-lg bg-[#1A1920] px-3 py-2 text-xs">
                        <span className="font-semibold text-[#E8CA68]">{msg.senderName}: </span>
                        <span className="text-[#F5F1E8] break-words">{msg.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (chatText.trim() && onSendChat) {
                      onSendChat(chatText.trim());
                      setChatText('');
                    }
                  }}
                >
                  <input
                    type="text"
                    value={chatText}
                    maxLength={160}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={t.chatPlaceholder}
                    className="flex-1 h-10 rounded-xl bg-[#09090B] border border-[#D4AF37]/25 px-3 text-xs text-[#F5F1E8] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    disabled={!chatText.trim()}
                    className="flex h-10 w-10 items-center justify-center rounded-xl gold-button shrink-0"
                    aria-label={t.sendMessage}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
