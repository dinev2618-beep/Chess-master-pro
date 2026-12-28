import { Chess } from 'chess.js';
import type { MoveClassification, PieceColor, PieceType } from '../types';

export function formatClock(ms: number, unlimited = false): string {
  if (unlimited) return '∞';
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (ms < 10000 && ms > 0) {
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatEvalScore(cp: number, mate?: number | null): string {
  if (mate !== undefined && mate !== null && mate !== 0) {
    return `${mate > 0 ? '+' : '-'}M${Math.abs(mate)}`;
  }
  const pawns = cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

// Converts centipawns into 0..100 percentage height for White on the eval bar
export function evalToWhitePercent(cp: number, mate?: number | null): number {
  if (mate !== undefined && mate !== null && mate !== 0) {
    return mate > 0 ? 96 : 4;
  }
  // Smooth tanh curve matching Lichess/Chess.com feel
  const clamped = Math.max(-1200, Math.min(1200, cp));
  const normalized = 50 + 50 * Math.tanh(clamped / 400);
  return Math.max(4, Math.min(96, normalized));
}

export const CLASSIFICATION_META: Record<
  MoveClassification,
  { symbol: string; color: string; bg: string; border: string }
> = {
  book: { symbol: 'B', color: '#D4AF37', bg: 'rgba(212, 175, 55, 0.14)', border: 'rgba(212, 175, 55, 0.35)' },
  brilliant: { symbol: '!!', color: '#2DD4BF', bg: 'rgba(45, 212, 191, 0.16)', border: 'rgba(45, 212, 191, 0.45)' },
  great: { symbol: '!', color: '#60A5FA', bg: 'rgba(96, 165, 250, 0.16)', border: 'rgba(96, 165, 250, 0.45)' },
  best: { symbol: '★', color: '#4ADE80', bg: 'rgba(74, 222, 128, 0.14)', border: 'rgba(74, 222, 128, 0.35)' },
  good: { symbol: '•', color: '#A3B18A', bg: 'rgba(163, 177, 138, 0.10)', border: 'rgba(163, 177, 138, 0.28)' },
  inaccuracy: { symbol: '?!', color: '#FACC15', bg: 'rgba(250, 204, 21, 0.14)', border: 'rgba(250, 204, 21, 0.40)' },
  mistake: { symbol: '?', color: '#FB923C', bg: 'rgba(251, 146, 60, 0.16)', border: 'rgba(251, 146, 60, 0.42)' },
  blunder: { symbol: '??', color: '#F87171', bg: 'rgba(248, 113, 113, 0.18)', border: 'rgba(248, 113, 113, 0.48)' },
};

const PIECE_WORTH: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const START_COUNTS: Record<PieceType, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
};

export interface CapturedInfo {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  materialDiff: number; // positive = White up
}

export function getCapturedMaterial(fen: string): CapturedInfo {
  const chess = new Chess(fen);
  const counts: Record<PieceColor, Record<PieceType, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };
  let whiteMat = 0;
  let blackMat = 0;

  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      counts[sq.color][sq.type]++;
      if (sq.color === 'w') whiteMat += PIECE_WORTH[sq.type];
      else blackMat += PIECE_WORTH[sq.type];
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const pt of order) {
    const missingBlack = Math.max(0, START_COUNTS[pt] - counts.b[pt]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(pt);
    const missingWhite = Math.max(0, START_COUNTS[pt] - counts.w[pt]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(pt);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: whiteMat - blackMat,
  };
}

export function downloadPgnFile(pgn: string, filename: string): void {
  const blob = new Blob([pgn], { type: 'application/x-chess-pgn;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pgn') ? filename : `${filename}.pgn`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatRelativeDate(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
