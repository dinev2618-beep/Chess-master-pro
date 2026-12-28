import React, { useMemo, useRef, useState } from 'react';
import { Chess, type Square, type PieceSymbol } from 'chess.js';
import { ChessPiece } from './ChessPieces';
import { getBoardTheme } from '../themes';
import { CLASSIFICATION_META } from '../utils/format';
import type { BoardThemeId, MoveClassification, PieceColor, PieceType } from '../types';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

interface ChessBoardProps {
  fen: string;
  orientation: PieceColor;
  themeId: BoardThemeId;
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both' | null;
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  badgeSquare?: { square: string; classification: MoveClassification } | null;
  onMove?: (from: string, to: string, promotion?: PieceType) => boolean | void;
  onIllegalMove?: (from: string, to: string, color: PieceColor) => void;
  promotionTitle?: string;
  className?: string;
}

function squareToCoords(square: string, flipped: boolean): { x: number; y: number } {
  const f = FILES.indexOf(square[0]);
  const r = RANKS.indexOf(square[1]);
  const col = flipped ? 7 - f : f;
  const row = flipped ? 7 - r : r;
  return { x: col + 0.5, y: row + 0.5 };
}

export const ChessBoard: React.FC<ChessBoardProps> = React.memo(({
  fen,
  orientation,
  themeId,
  showCoordinates = true,
  showLegalMoves = true,
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  badgeSquare = null,
  onMove,
  onIllegalMove,
  promotionTitle = 'Promote Pawn',
  className = '',
}) => {
  const theme = getBoardTheme(themeId);
  const flipped = orientation === 'b';
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{
    from: string;
    piece: { type: PieceType; color: PieceColor };
    x: number;
    y: number;
  } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string; color: PieceColor } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, { capture: boolean; promotion: boolean }>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        capture: Boolean(m.captured || m.flags.includes('e')),
        promotion: Boolean(m.promotion),
      });
    }
    return map;
  }, [selectedSquare, chess, interactive]);

  const canSelectColor = (color: PieceColor): boolean => {
    if (!interactive || !allowedColor) return false;
    if (chess.turn() !== color) return false;
    return allowedColor === 'both' || allowedColor === color;
  };

  const attemptMove = (from: string, to: string): void => {
    if (!onMove) return;
    const moves = chess.moves({ square: from as Square, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) {
      const fromPiece = chess.get(from as Square);
      const targetPiece = chess.get(to as Square);
      if (fromPiece && (!targetPiece || targetPiece.color !== fromPiece.color)) {
        onIllegalMove?.(from, to, fromPiece.color as PieceColor);
      }
      setSelectedSquare(null);
      return;
    }
    if (matching.some((m) => m.promotion)) {
      const piece = chess.get(from as Square);
      setPendingPromo({ from, to, color: (piece?.color ?? 'w') as PieceColor });
      setSelectedSquare(null);
      return;
    }
    onMove(from, to);
    setSelectedSquare(null);
  };

  const handleSquareClick = (sq: string): void => {
    if (!interactive || pendingPromo) return;
    const piece = chess.get(sq as Square);

    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }
      if (legalTargets.has(sq)) {
        attemptMove(selectedSquare, sq);
        return;
      }
      if (!(piece && canSelectColor(piece.color as PieceColor))) {
        attemptMove(selectedSquare, sq);
        return;
      }
    }

    if (piece && canSelectColor(piece.color as PieceColor)) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const getSquareAtPoint = (clientX: number, clientY: number): string | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    if (relX < 0 || relX >= 1 || relY < 0 || relY >= 1) return null;
    const col = Math.floor(relX * 8);
    const row = Math.floor(relY * 8);
    const f = flipped ? 7 - col : col;
    const r = flipped ? 7 - row : row;
    return `${FILES[f]}${RANKS[r]}`;
  };

  const handlePointerDown = (e: React.PointerEvent, sq: string, piece: { type: PieceType; color: PieceColor } | null): void => {
    if (!interactive || pendingPromo || e.button !== 0) return;
    if (!piece || !canSelectColor(piece.color)) return;

    const el = boardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSelectedSquare(sq);
    setDragging({
      from: sq,
      piece,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent): void => {
    if (!dragging || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    setDragging({
      ...dragging,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handlePointerUp = (e: React.PointerEvent): void => {
    if (!dragging) return;
    const targetSq = getSquareAtPoint(e.clientX, e.clientY);
    const fromSq = dragging.from;
    setDragging(null);
    if (targetSq && targetSq !== fromSq) {
      attemptMove(fromSq, targetSq);
    }
  };

  const boardRows = flipped ? [...RANKS].reverse() : RANKS;
  const boardCols = flipped ? [...FILES].reverse() : FILES;
  const promoChoices: PieceSymbol[] = ['q', 'r', 'b', 'n'];

  return (
    <div
      className={`relative select-none rounded-xl p-1.5 sm:p-2 shadow-2xl ${className}`}
      style={{
        backgroundColor: theme.frameBg,
        border: `1px solid ${theme.frameBorder}`,
      }}
    >
      <div
        ref={boardRef}
        className="relative grid grid-cols-8 grid-rows-8 aspect-square w-full overflow-hidden rounded-lg touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragging(null)}
      >
        {boardRows.map((rank, rowIdx) =>
          boardCols.map((file, colIdx) => {
            const sq = `${file}${rank}`;
            const fileIdx = FILES.indexOf(file);
            const rankIdx = RANKS.indexOf(rank);
            const isLight = (fileIdx + rankIdx) % 2 === 0;
            const piece = chess.get(sq as Square);
            const isSelected = selectedSquare === sq;
            const isLastMove = Boolean(lastMove && (lastMove.from === sq || lastMove.to === sq));
            const targetInfo = legalTargets.get(sq);
            const isBeingDragged = dragging?.from === sq;
            const showBadge = badgeSquare && badgeSquare.square === sq;
            const badgeMeta = showBadge ? CLASSIFICATION_META[badgeSquare.classification] : null;

            return (
              <div
                key={sq}
                role="button"
                tabIndex={-1}
                aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                onClick={() => handleSquareClick(sq)}
                onPointerDown={(e) => handlePointerDown(e, sq, piece ? { type: piece.type as PieceType, color: piece.color as PieceColor } : null)}
                className="relative w-full h-full min-w-0 min-h-0 aspect-square overflow-hidden flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: isLight ? theme.lightSquare : theme.darkSquare,
                }}
              >
                {/* Last Move Tint */}
                {isLastMove && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: isLight ? theme.lastMoveLight : theme.lastMoveDark }}
                  />
                )}

                {/* Selected Highlight */}
                {isSelected && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: theme.selectedSquare }}
                  />
                )}

                {/* Coordinates */}
                {showCoordinates && colIdx === 0 && (
                  <span
                    className="pointer-events-none absolute left-1 top-0.5 text-[9px] sm:text-[10px] font-semibold leading-none font-mono-tabular"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark, opacity: 0.85 }}
                  >
                    {rank}
                  </span>
                )}
                {showCoordinates && rowIdx === 7 && (
                  <span
                    className="pointer-events-none absolute bottom-0.5 right-1 text-[9px] sm:text-[10px] font-semibold leading-none font-mono-tabular"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark, opacity: 0.85 }}
                  >
                    {file}
                  </span>
                )}

                {/* Piece */}
                {piece && (
                  <div
                    key={`${sq}-${piece.color}${piece.type}-${lastMove?.to === sq ? 'm' : 's'}`}
                    className={`pointer-events-none absolute inset-[7%] flex items-center justify-center piece-transition z-10 ${
                      lastMove?.to === sq && !isBeingDragged ? 'piece-settle' : ''
                    } ${
                      isBeingDragged ? 'opacity-25 scale-90' : 'opacity-100 hover:scale-[1.03]'
                    }`}
                  >
                    <ChessPiece type={piece.type as PieceType} color={piece.color as PieceColor} />
                  </div>
                )}

                {/* Legal Move Indicators */}
                {showLegalMoves && targetInfo && !targetInfo.capture && (
                  <div
                    className="pointer-events-none absolute w-[26%] h-[26%] rounded-full z-20"
                    style={{ backgroundColor: 'rgba(18, 16, 12, 0.34)', boxShadow: '0 0 0 1px rgba(212, 175, 55, 0.32)' }}
                  />
                )}
                {showLegalMoves && targetInfo && targetInfo.capture && (
                  <div
                    className="pointer-events-none absolute inset-[6%] rounded-full border-[3.5px] sm:border-[4.5px] z-20"
                    style={{ borderColor: 'rgba(212, 175, 55, 0.72)' }}
                  />
                )}

                {/* Analysis Move Classification Badge */}
                {showBadge && badgeMeta && badgeSquare.classification !== 'good' && (
                  <div
                    className="pointer-events-none absolute right-0.5 top-0.5 z-30 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold shadow-md"
                    style={{
                      backgroundColor: badgeMeta.color,
                      color: '#09090B',
                    }}
                  >
                    {badgeMeta.symbol}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* SVG Arrows Overlay (Best Move / Hints) */}
        {arrows.length > 0 && (
          <svg
            viewBox="0 0 8 8"
            className="pointer-events-none absolute inset-0 h-full w-full z-20"
            aria-hidden="true"
          >
            <defs>
              <marker id="arrow-gold" markerWidth="2.8" markerHeight="2.8" refX="1.8" refY="1.4" orient="auto">
                <polygon points="0 0, 2.8 1.4, 0 2.8" fill="#D4AF37" />
              </marker>
              <marker id="arrow-teal" markerWidth="2.8" markerHeight="2.8" refX="1.8" refY="1.4" orient="auto">
                <polygon points="0 0, 2.8 1.4, 0 2.8" fill="#2DD4BF" />
              </marker>
            </defs>
            {arrows.map((arrow, idx) => {
              const start = squareToCoords(arrow.from, flipped);
              const end = squareToCoords(arrow.to, flipped);
              const dx = end.x - start.x;
              const dy = end.y - start.y;
              const len = Math.hypot(dx, dy) || 1;
              const ex = end.x - (dx / len) * 0.28;
              const ey = end.y - (dy / len) * 0.28;
              const isTeal = arrow.color === 'teal';
              return (
                <line
                  key={`${arrow.from}-${arrow.to}-${idx}`}
                  x1={start.x}
                  y1={start.y}
                  x2={ex}
                  y2={ey}
                  stroke={isTeal ? 'rgba(45, 212, 191, 0.85)' : 'rgba(212, 175, 55, 0.86)'}
                  strokeWidth="0.16"
                  strokeLinecap="round"
                  markerEnd={isTeal ? 'url(#arrow-teal)' : 'url(#arrow-gold)'}
                />
              );
            })}
          </svg>
        )}

        {/* Active Drag Floating Piece */}
        {dragging && (
          <div
            className="pointer-events-none absolute z-40 w-[12.5%] h-[12.5%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: dragging.x, top: dragging.y }}
          >
            <ChessPiece type={dragging.piece.type} color={dragging.piece.color} />
          </div>
        )}

        {/* Pawn Promotion Picker */}
        {pendingPromo && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="view-enter w-full max-w-xs rounded-2xl bg-[#141418] border border-[#D4AF37]/40 p-4 shadow-2xl">
              <p className="text-center font-display text-base font-semibold text-[#F5F1E8] mb-3">
                {promotionTitle}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {promoChoices.map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => {
                      const { from, to } = pendingPromo;
                      setPendingPromo(null);
                      onMove?.(from, to, pt as PieceType);
                    }}
                    className="flex aspect-square items-center justify-center rounded-xl bg-[#1F1E24] hover:bg-[#D4AF37]/20 border border-[#D4AF37]/25 hover:border-[#D4AF37] p-2 transition-colors min-h-[52px]"
                    aria-label={`Promote to ${pt}`}
                  >
                    <ChessPiece type={pt as PieceType} color={pendingPromo.color} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPendingPromo(null)}
                className="mt-3 w-full rounded-lg py-2 text-xs font-medium text-[#A8A092] hover:text-[#F5F1E8] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
ChessBoard.displayName = 'ChessBoard';
