import { Chess, type Move, type PieceSymbol, type Color } from 'chess.js';
import type {
  AnalyzedMove,
  Difficulty,
  GameAnalysisResult,
  GameAnalysisSummary,
  MoveClassification,
  PieceColor,
} from '../types';

// Standard material + PeSTO tapered piece-square tables (from White's perspective, index 0 = a8 ... 63 = h1)
const MG_VALUE: Record<PieceSymbol, number> = {
  p: 82,
  n: 337,
  b: 365,
  r: 477,
  q: 1025,
  k: 0,
};

const EG_VALUE: Record<PieceSymbol, number> = {
  p: 94,
  n: 281,
  b: 297,
  r: 512,
  q: 936,
  k: 0,
};

const PHASE_WEIGHT: Record<PieceSymbol, number> = {
  p: 0,
  n: 1,
  b: 1,
  r: 2,
  q: 4,
  k: 0,
};

const MG_PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    98, 134, 61, 95, 68, 126, 34, -11,
    -6, 7, 26, 31, 65, 56, 25, -20,
    -14, 13, 6, 21, 23, 12, 17, -23,
    -27, -2, -5, 12, 17, 6, 10, -25,
    -26, -4, -4, -10, 3, 3, 33, -12,
    -35, -1, -20, -23, -15, 24, 38, -22,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -167, -89, -34, -49, 61, -97, -15, -107,
    -73, -41, 72, 36, 23, 62, 7, -17,
    -47, 60, 37, 65, 84, 129, 73, 44,
    -9, 17, 19, 53, 37, 69, 18, 22,
    -13, 4, 16, 13, 28, 19, 21, -8,
    -23, -9, 12, 10, 19, 17, 25, -16,
    -29, -53, -12, -3, -1, 18, -14, -19,
    -105, -21, -58, -33, -17, -28, -19, -23,
  ],
  b: [
    -29, 4, -82, -37, -25, -42, 7, -8,
    -26, 16, -18, -13, 30, 59, 18, -47,
    -16, 37, 43, 40, 35, 50, 37, -2,
    -4, 5, 19, 50, 37, 37, 7, -2,
    -6, 13, 13, 26, 34, 12, 10, 4,
    0, 15, 15, 15, 14, 27, 18, 10,
    4, 15, 16, 0, 7, 21, 33, 1,
    -33, -3, -14, -21, -13, -12, -39, -21,
  ],
  r: [
    32, 42, 32, 51, 63, 9, 31, 43,
    27, 32, 58, 62, 80, 67, 26, 44,
    -5, 19, 26, 36, 17, 45, 61, 16,
    -24, -11, 7, 26, 24, 35, -8, -20,
    -36, -26, -12, -1, 9, -7, 6, -23,
    -45, -25, -16, -17, 3, 0, -5, -33,
    -44, -16, -20, -9, -1, 11, -6, -71,
    -19, -13, 1, 17, 16, 7, -37, -26,
  ],
  q: [
    -28, 0, 29, 12, 59, 44, 43, 45,
    -24, -39, -5, 1, -16, 57, 28, 54,
    -13, -17, 7, 8, 29, 56, 47, 57,
    -27, -27, -16, -16, -1, 17, -2, 1,
    -9, -26, -9, -10, -2, -4, 3, -3,
    -14, 2, -11, -2, -5, 2, 14, 5,
    -35, -8, 11, 2, 8, 15, -3, 1,
    -1, -18, -9, 10, -15, -25, -31, -50,
  ],
  k: [
    -65, 23, 16, -15, -56, -34, 2, 13,
    29, -1, -20, -7, -8, -4, -38, -29,
    -9, 24, 2, -16, -20, 6, 22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49, -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
    1, 7, -8, -64, -43, -16, 9, 8,
    -15, 36, 12, -54, 8, -28, 24, 14,
  ],
};

const EG_PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    178, 173, 158, 134, 147, 132, 165, 187,
    94, 100, 85, 67, 56, 53, 82, 84,
    32, 24, 13, 5, -2, 4, 17, 17,
    13, 9, -3, -7, -7, -8, 3, -1,
    4, 7, -6, 1, 0, -5, -1, -8,
    13, 8, 8, 10, 13, 0, 2, -7,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25, -8, -25, -2, -9, -25, -24, -52,
    -24, -20, 10, 9, -1, -9, -19, -41,
    -17, 3, 22, 22, 22, 11, 8, -18,
    -18, -6, 16, 25, 16, 17, 4, -18,
    -23, -3, -1, 15, 10, -3, -20, -22,
    -42, -20, -10, -5, -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64,
  ],
  b: [
    -14, -21, -11, -8, -7, -9, -17, -24,
    -8, -4, 7, -12, -3, -13, -4, -14,
    2, -8, 0, -1, -2, 6, 0, 4,
    -3, 9, 12, 9, 14, 10, 3, 2,
    -6, 3, 13, 19, 7, 10, -3, -9,
    -12, -3, 8, 10, 13, 3, -7, -15,
    -14, -18, -7, -1, 4, -9, -15, -27,
    -23, -9, -23, -5, -9, -16, -5, -17,
  ],
  r: [
    13, 10, 18, 15, 12, 12, 8, 5,
    11, 13, 13, 11, -3, 3, 8, 3,
    7, 7, 7, 5, 4, -3, -5, -3,
    4, 3, 13, 1, 2, 1, -1, 2,
    3, 5, 8, 4, -5, -6, -8, -11,
    -4, 0, -5, -1, -7, -12, -8, -16,
    -6, -6, 0, 2, -9, -9, -11, -3,
    -9, 2, 3, -1, -5, -13, 4, -20,
  ],
  q: [
    -9, 22, 22, 27, 27, 19, 10, 20,
    -17, 20, 32, 41, 58, 25, 30, 0,
    -20, 6, 9, 49, 47, 35, 19, 9,
    3, 22, 24, 45, 57, 40, 57, 36,
    -18, 28, 19, 47, 31, 34, 39, 23,
    -16, -27, 15, 6, 9, 17, 10, 5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43, -5, -32, -20, -41,
  ],
  k: [
    -74, -35, -18, -18, -11, 15, 4, -17,
    -12, 17, 14, 17, 17, 38, 23, 11,
    10, 17, 23, 15, 20, 45, 44, 13,
    -8, 22, 24, 27, 26, 33, 26, 3,
    -18, -4, 21, 24, 27, 23, 9, -11,
    -19, -3, 11, 21, 23, 16, 7, -9,
    -27, -11, 4, 13, 14, 4, -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43,
  ],
};

// Curated Grandmaster Opening Book keyed by board position (first 4 fields of FEN)
const OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e4', 'd4', 'c4', 'Nf3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': ['e5', 'c5', 'e6', 'c6', 'd5'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['Nf3', 'Bc4', 'Nc3'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['Nc6', 'Nf6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['Bb5', 'Bc4', 'd4'],
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['a6', 'Nf6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['Bc5', 'Nf6'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['Nf3', 'Nc3'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['d6', 'Nc6', 'e6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -': ['d5', 'Nf6', 'e6'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c4', 'Nf3', 'Bf4'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq -': ['e6', 'c6', 'dxc4'],
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c4', 'Nf3', 'Bf4'],
  'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq -': ['e6', 'g6'],
  'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d4', 'Nf3'],
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d4', 'Nc3'],
  'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq -': ['e5', 'c5', 'Nf6'],
  'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq -': ['d5', 'Nf6', 'c5'],
};

const MATE_SCORE = 30000;
const INFINITY = 32000;

interface TTEntry {
  depth: number;
  score: number;
  flag: 'EXACT' | 'LOWER' | 'UPPER';
  bestMoveUci?: string;
}

const tt = new Map<string, TTEntry>();
const killerMoves = new Map<number, string[]>();

function fenKey(fen: string): string {
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

export function isBookPosition(fen: string): boolean {
  return Boolean(OPENING_BOOK[fenKey(fen)]);
}

function getBookMove(chess: Chess): Move | null {
  const candidates = OPENING_BOOK[fenKey(chess.fen())];
  if (!candidates || candidates.length === 0) return null;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  try {
    return chess.move(pick);
  } catch {
    return null;
  }
}

export function evaluatePositionWhite(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial()) {
    return 0;
  }

  const board = chess.board();
  let mgScore = 0;
  let egScore = 0;
  let phase = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const idx = r * 8 + c;
      const pstIdx = piece.color === 'w' ? idx : (7 - r) * 8 + c;
      const mg = MG_VALUE[piece.type] + MG_PST[piece.type][pstIdx];
      const eg = EG_VALUE[piece.type] + EG_PST[piece.type][pstIdx];
      phase += PHASE_WEIGHT[piece.type];

      if (piece.color === 'w') {
        mgScore += mg;
        egScore += eg;
        if (piece.type === 'b') whiteBishops++;
      } else {
        mgScore -= mg;
        egScore -= eg;
        if (piece.type === 'b') blackBishops++;
      }
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) {
    mgScore += 28;
    egScore += 42;
  }
  if (blackBishops >= 2) {
    mgScore -= 28;
    egScore -= 42;
  }

  const mgPhase = Math.min(24, phase);
  const egPhase = 24 - mgPhase;
  return Math.round((mgScore * mgPhase + egScore * egPhase) / 24);
}

function moveToUci(m: Move): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

function scoreMoveOrder(m: Move, ttBest: string | undefined, ply: number): number {
  const uci = moveToUci(m);
  if (ttBest && uci === ttBest) return 100000;
  let score = 0;
  if (m.captured) {
    score += 10000 + MG_VALUE[m.captured] * 10 - MG_VALUE[m.piece];
  }
  if (m.promotion) {
    score += 9000 + MG_VALUE[m.promotion];
  }
  const killers = killerMoves.get(ply);
  if (killers && killers.includes(uci)) {
    score += 8000;
  }
  if (m.san.includes('+')) score += 450;
  if (m.flags.includes('k') || m.flags.includes('q')) score += 350;
  return score;
}

function addKiller(ply: number, uci: string): void {
  const existing = killerMoves.get(ply) ?? [];
  if (!existing.includes(uci)) {
    existing.unshift(uci);
    if (existing.length > 2) existing.pop();
    killerMoves.set(ply, existing);
  }
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  qDepth: number,
  deadline: number
): number {
  if (Date.now() > deadline) {
    return (chess.turn() === 'w' ? 1 : -1) * evaluatePositionWhite(chess);
  }

  const standPat = (chess.turn() === 'w' ? 1 : -1) * evaluatePositionWhite(chess);
  if (qDepth <= 0) return standPat;
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const tacticalMoves = chess
    .moves({ verbose: true })
    .filter((m) => Boolean(m.captured || m.promotion));

  tacticalMoves.sort((a, b) => scoreMoveOrder(b, undefined, 99) - scoreMoveOrder(a, undefined, 99));

  for (const m of tacticalMoves) {
    chess.move(m);
    const score = -quiescence(chess, -beta, -alpha, qDepth - 1, deadline);
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  deadline: number,
  qDepthLimit: number
): number {
  if (Date.now() > deadline) {
    return (chess.turn() === 'w' ? 1 : -1) * evaluatePositionWhite(chess);
  }

  if (chess.isGameOver()) {
    if (chess.isCheckmate()) return -MATE_SCORE + ply;
    return 0;
  }

  if (depth <= 0) {
    return quiescence(chess, alpha, beta, qDepthLimit, deadline);
  }

  const key = fenKey(chess.fen());
  const alphaOrig = alpha;
  const cached = tt.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === 'EXACT') return cached.score;
    if (cached.flag === 'LOWER') alpha = Math.max(alpha, cached.score);
    else if (cached.flag === 'UPPER') beta = Math.min(beta, cached.score);
    if (alpha >= beta) return cached.score;
  }

  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => scoreMoveOrder(b, cached?.bestMoveUci, ply) - scoreMoveOrder(a, cached?.bestMoveUci, ply));

  let bestScore = -INFINITY;
  let bestMoveUci: string | undefined;

  for (const m of moves) {
    chess.move(m);
    const ext = chess.isCheck() && ply < 6 ? 1 : 0;
    const score = -negamax(chess, depth - 1 + ext, -beta, -alpha, ply + 1, deadline, qDepthLimit);
    chess.undo();

    if (score > bestScore) {
      bestScore = score;
      bestMoveUci = moveToUci(m);
    }
    if (score > alpha) {
      alpha = score;
    }
    if (alpha >= beta) {
      if (!m.captured) addKiller(ply, moveToUci(m));
      break;
    }
  }

  const flag: 'EXACT' | 'LOWER' | 'UPPER' =
    bestScore <= alphaOrig ? 'UPPER' : bestScore >= beta ? 'LOWER' : 'EXACT';

  if (tt.size > 60000) tt.clear();
  tt.set(key, { depth, score: bestScore, flag, bestMoveUci });

  return bestScore;
}

export interface SearchResult {
  bestMove: Move | null;
  scoreWhite: number; // centipawns from White's perspective
  mateWhite: number | null;
  depth: number;
  pv: string[];
}

export interface TopLinesResult {
  scoreWhite: number;
  mateWhite: number | null;
  depth: number;
  pv: string[];
  candidates: Array<{
    from: string;
    to: string;
    promotion?: string;
    san: string;
    uci: string;
    scoreWhite: number;
    mateWhite: number | null;
    pv: string[];
  }>;
  isBook: boolean;
}

function toMateWhite(scoreWhite: number): number | null {
  if (Math.abs(scoreWhite) <= MATE_SCORE - 100) return null;
  const pliesToMate = Math.max(1, Math.ceil((MATE_SCORE - Math.abs(scoreWhite)) / 2));
  return scoreWhite > 0 ? pliesToMate : -pliesToMate;
}

function extractPvLine(fen: string, firstMove: Move, maxPlies = 5): string[] {
  const line: string[] = [firstMove.san];
  const sim = new Chess(fen);
  const seen = new Set<string>([fenKey(fen)]);

  try {
    sim.move(firstMove);
  } catch {
    return line;
  }

  for (let i = 1; i < maxPlies; i++) {
    if (sim.isGameOver()) break;
    const key = fenKey(sim.fen());
    if (seen.has(key)) break;
    seen.add(key);

    const cached = tt.get(key);
    const uci = cached?.bestMoveUci;
    if (!uci || uci.length < 4) break;

    const legal = sim.moves({ verbose: true });
    const matched = legal.find((m) => moveToUci(m) === uci);
    if (!matched) break;
    sim.move(matched);
    line.push(matched.san);
  }

  return line;
}

export function searchPosition(
  fen: string,
  options: { depth: number; timeLimitMs?: number; qDepthLimit?: number; useBook?: boolean }
): SearchResult {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) {
    return {
      bestMove: null,
      scoreWhite: evaluatePositionWhite(chess),
      mateWhite: chess.isCheckmate() ? (chess.turn() === 'w' ? -0 : 0) : null,
      depth: 0,
      pv: [],
    };
  }

  if (options.useBook) {
    const bookChess = new Chess(fen);
    const bm = getBookMove(bookChess);
    if (bm) {
      return {
        bestMove: bm,
        scoreWhite: evaluatePositionWhite(bookChess),
        mateWhite: null,
        depth: 0,
        pv: [bm.san],
      };
    }
  }

  killerMoves.clear();
  const timeLimitMs = options.timeLimitMs ?? 2400;
  const deadline = Date.now() + timeLimitMs;
  const qDepthLimit = options.qDepthLimit ?? 3;
  const sideMult = chess.turn() === 'w' ? 1 : -1;

  let bestMove: Move = legal[0];
  let bestScoreSide = -INFINITY;
  let reachedDepth = 0;

  for (let d = 1; d <= options.depth; d++) {
    if (d > 1 && Date.now() > deadline) break;
    const ordered = [...legal].sort((a, b) =>
      scoreMoveOrder(b, bestMove ? moveToUci(bestMove) : undefined, 0) -
      scoreMoveOrder(a, bestMove ? moveToUci(bestMove) : undefined, 0)
    );

    let iterBestMove = ordered[0];
    let iterBestScore = -INFINITY;
    let alpha = -INFINITY;
    const beta = INFINITY;

    for (const m of ordered) {
      chess.move(m);
      const score = -negamax(chess, d - 1, -beta, -alpha, 1, deadline, qDepthLimit);
      chess.undo();
      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (score > alpha) alpha = score;
      if (d > 1 && Date.now() > deadline) break;
    }

    if (d === 1 || Date.now() <= deadline) {
      bestMove = iterBestMove;
      bestScoreSide = iterBestScore;
      reachedDepth = d;
    }
    if (Math.abs(bestScoreSide) > MATE_SCORE - 50) break;
  }

  const scoreWhite = bestScoreSide * sideMult;
  const mateWhite = toMateWhite(scoreWhite);

  return {
    bestMove,
    scoreWhite,
    mateWhite,
    depth: reachedDepth,
    pv: bestMove ? extractPvLine(fen, bestMove, 5) : [],
  };
}

/**
 * Grandmaster multi-PV search: evaluates every legal root move with iterative
 * deepening alpha-beta + quiescence and returns the top N candidate lines.
 */
export function searchTopLines(
  fen: string,
  options: { depth?: number; timeLimitMs?: number; qDepthLimit?: number; multiPv?: number; useBook?: boolean } = {}
): TopLinesResult {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  const inBook = Boolean(options.useBook && isBookPosition(fen));

  if (legal.length === 0) {
    const scoreWhite = evaluatePositionWhite(chess);
    return {
      scoreWhite,
      mateWhite: chess.isCheckmate() ? (chess.turn() === 'w' ? -1 : 1) : null,
      depth: 0,
      pv: [],
      candidates: [],
      isBook: false,
    };
  }

  killerMoves.clear();
  const maxDepth = options.depth ?? 4;
  const timeLimitMs = options.timeLimitMs ?? 1500;
  const qDepthLimit = options.qDepthLimit ?? 3;
  const multiPv = Math.max(1, Math.min(5, options.multiPv ?? 3));
  const deadline = Date.now() + timeLimitMs;
  const sideMult = chess.turn() === 'w' ? 1 : -1;

  // Score every root move across iterative depths so top N candidates are genuine GM rankings
  let scoredMoves: Array<{ move: Move; scoreSide: number }> = legal.map((m) => {
    chess.move(m);
    const s = evaluatePositionWhite(chess) * sideMult;
    chess.undo();
    return { move: m, scoreSide: s };
  });
  scoredMoves.sort((a, b) => b.scoreSide - a.scoreSide);

  let reachedDepth = 0;

  for (let d = 1; d <= maxDepth; d++) {
    if (d > 1 && Date.now() > deadline) break;

    const iterResults: Array<{ move: Move; scoreSide: number }> = [];
    // At deeper plies, search the strongest candidates thoroughly to stay snappy on mobile
    const beam = d <= 2 ? scoredMoves : scoredMoves.slice(0, Math.min(scoredMoves.length, Math.max(multiPv + 5, 10)));
    const rest = d <= 2 ? [] : scoredMoves.slice(beam.length);
    let aborted = false;

    for (const entry of beam) {
      if (d > 1 && Date.now() > deadline) {
        aborted = true;
        break;
      }
      chess.move(entry.move);
      const scoreSide = -negamax(chess, d - 1, -INFINITY, INFINITY, 1, deadline, qDepthLimit);
      chess.undo();
      iterResults.push({ move: entry.move, scoreSide });
    }

    if (aborted) break;

    iterResults.sort((a, b) => b.scoreSide - a.scoreSide);
    scoredMoves = [...iterResults, ...rest];
    reachedDepth = d;

    if (Math.abs(scoredMoves[0]?.scoreSide ?? 0) > MATE_SCORE - 50) break;
  }

  const bookSans = inBook ? OPENING_BOOK[fenKey(fen)] ?? [] : [];
  const topCandidates = scoredMoves.slice(0, multiPv).map((entry) => {
    const scoreWhite = Math.round(entry.scoreSide * sideMult);
    return {
      from: entry.move.from,
      to: entry.move.to,
      promotion: entry.move.promotion,
      san: entry.move.san,
      uci: moveToUci(entry.move),
      scoreWhite,
      mateWhite: toMateWhite(scoreWhite),
      pv: extractPvLine(fen, entry.move, 5),
    };
  });

  // Ensure canonical GM book choices are reflected clearly when in book
  if (inBook && bookSans.length > 0 && reachedDepth <= 1) {
    topCandidates.sort((a, b) => {
      const aBook = bookSans.indexOf(a.san);
      const bBook = bookSans.indexOf(b.san);
      if (aBook >= 0 && bBook < 0) return -1;
      if (bBook >= 0 && aBook < 0) return 1;
      return b.scoreWhite * sideMult - a.scoreWhite * sideMult;
    });
  }

  const best = topCandidates[0];
  return {
    scoreWhite: best?.scoreWhite ?? evaluatePositionWhite(chess),
    mateWhite: best?.mateWhite ?? null,
    depth: reachedDepth,
    pv: best?.pv ?? [],
    candidates: topCandidates,
    isBook: inBook,
  };
}

export function findComputerMove(fen: string, difficulty: Difficulty): SearchResult {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) {
    return { bestMove: null, scoreWhite: evaluatePositionWhite(chess), mateWhite: null, depth: 0, pv: [] };
  }

  const moverMult = chess.turn() === 'w' ? 1 : -1;

  if (difficulty === 'easy') {
    // Friendly beginner opponent: sees simple moves but plays with wide variety & forgiving inaccuracies
    const scored = legal.map((m) => {
      chess.move(m);
      const evalWhite = evaluatePositionWhite(chess);
      chess.undo();
      return { m, evalWhite, s: evalWhite * moverMult + (Math.random() - 0.5) * 340 };
    });
    scored.sort((a, b) => b.s - a.s);
    const pool = Math.min(8, scored.length);
    const pickIdx =
      Math.random() < 0.65 && pool > 1
        ? Math.floor(Math.random() * pool)
        : Math.floor(Math.random() * Math.min(3, scored.length));
    const picked = scored[pickIdx];
    return {
      bestMove: picked.m,
      scoreWhite: Math.round(picked.evalWhite),
      mateWhite: null,
      depth: 1,
      pv: [picked.m.san],
    };
  }

  if (difficulty === 'medium') {
    // Relaxed casual opponent: avoids hanging everything immediately while leaving tactical chances
    const scored = legal.map((m) => {
      chess.move(m);
      const evalWhite = evaluatePositionWhite(chess);
      chess.undo();
      return { m, evalWhite, s: evalWhite * moverMult + (Math.random() - 0.5) * 140 };
    });
    scored.sort((a, b) => b.s - a.s);
    const pool = Math.min(4, scored.length);
    const pickIdx = Math.random() < 0.4 && pool > 1 ? Math.floor(Math.random() * pool) : 0;
    const picked = scored[pickIdx];
    return {
      bestMove: picked.m,
      scoreWhite: Math.round(picked.evalWhite),
      mateWhite: null,
      depth: 1,
      pv: [picked.m.san],
    };
  }

  if (difficulty === 'hard') {
    return searchPosition(fen, { depth: 2, timeLimitMs: 380, qDepthLimit: 1, useBook: Math.random() < 0.65 });
  }

  if (difficulty === 'expert') {
    return searchPosition(fen, { depth: 3, timeLimitMs: 900, qDepthLimit: 2, useBook: true });
  }

  // Grandmaster (strongest tier — deep iterative alpha-beta + quiescence + book)
  return searchPosition(fen, { depth: 4, timeLimitMs: 1600, qDepthLimit: 3, useBook: true });
}

// ---------- Post-Game Analysis Engine ----------

function clampEval(cp: number): number {
  return Math.max(-1500, Math.min(1500, cp));
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    book: 0,
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

function computeAccuracy(cpLosses: number[]): number {
  if (cpLosses.length === 0) return 100;
  // Standard win-chance / exponential decay accuracy estimate
  const perMove = cpLosses.map((loss) => {
    const clamped = Math.max(0, loss);
    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.004354 * clamped) - 3.1669));
  });
  const avg = perMove.reduce((a, b) => a + b, 0) / perMove.length;
  return Math.round(Math.max(5, Math.min(99.9, avg)) * 10) / 10;
}

function isMaterialSacrifice(chessBefore: Chess, move: Move): boolean {
  const pieceVal = MG_VALUE[move.piece];
  const capturedVal = move.captured ? MG_VALUE[move.captured] : 0;
  // Must move a valuable piece (N, B, R, Q) to a square attacked by enemy with lower/no capture value
  if (pieceVal < MG_VALUE.n || capturedVal >= pieceVal - 50) return false;
  const sim = new Chess(chessBefore.fen());
  try {
    sim.move(move);
    const enemyReplies = sim.moves({ verbose: true });
    return enemyReplies.some((r) => r.to === move.to && r.captured === move.piece);
  } catch {
    return false;
  }
}

export function classifyMove(params: {
  playedSan: string;
  bestSan?: string;
  cpLoss: number;
  evalBeforeMover: number;
  evalAfterMover: number;
  isBook: boolean;
  isSacrifice: boolean;
  missedMate: boolean;
  foundMate: boolean;
}): MoveClassification {
  const { playedSan, bestSan, cpLoss, evalBeforeMover, evalAfterMover, isBook, isSacrifice, missedMate, foundMate } = params;

  if (isBook && cpLoss <= 30) return 'book';
  if (missedMate && evalAfterMover < 400) return 'blunder';

  // Brilliant: Genuine sacrifice that keeps a decisive/winning position or matches best engine move
  if (isSacrifice && cpLoss <= 22 && evalAfterMover >= 80 && evalAfterMover >= evalBeforeMover - 30) {
    return 'brilliant';
  }

  // Great move: Finds a forcing mate or turns the game sharply around
  if (foundMate && evalBeforeMover < 500) return 'great';
  if (playedSan === bestSan && evalBeforeMover < 120 && evalAfterMover > evalBeforeMover + 110) {
    return 'great';
  }

  if (playedSan === bestSan || cpLoss <= 12) return 'best';
  if (cpLoss <= 40) return 'good';
  if (cpLoss <= 95) return 'inaccuracy';
  if (cpLoss <= 210) return 'mistake';
  return 'blunder';
}

export function analyzeGameMoves(
  gameId: string,
  movesSan: string[],
  depth: 2 | 3 | 4 = 2,
  onProgress?: (analyzedMove: AnalyzedMove, progress: number, evals: number[]) => void
): GameAnalysisResult {
  const replay = new Chess();
  const analyzedMoves: AnalyzedMove[] = [];
  const evals: number[] = [];

  const qDepth = depth >= 3 ? 2 : 1;
  const timePerPos = depth === 4 ? 280 : depth === 3 ? 150 : 65;

  let prevResult = searchPosition(replay.fen(), { depth, timeLimitMs: timePerPos, qDepthLimit: qDepth, useBook: false });
  evals.push(clampEval(prevResult.scoreWhite));

  const whiteLosses: number[] = [];
  const blackLosses: number[] = [];
  const whiteCounts = emptyCounts();
  const blackCounts = emptyCounts();

  for (let i = 0; i < movesSan.length; i++) {
    const san = movesSan[i];
    const fenBefore = replay.fen();
    const color = replay.turn() as PieceColor;
    const isBook = i < 10 && isBookPosition(fenBefore);
    const bestMoveBefore = prevResult.bestMove;
    const evalBeforeWhite = prevResult.scoreWhite;
    const mateBeforeWhite = prevResult.mateWhite;

    const chessBefore = new Chess(fenBefore);
    let moveObj: Move;
    try {
      moveObj = replay.move(san);
    } catch {
      break;
    }

    const fenAfter = replay.fen();
    const isSac = isMaterialSacrifice(chessBefore, moveObj);

    const afterResult = searchPosition(fenAfter, {
      depth,
      timeLimitMs: timePerPos,
      qDepthLimit: qDepth,
      useBook: false,
    });

    const evalAfterWhite = afterResult.scoreWhite;
    const mateAfterWhite = afterResult.mateWhite;

    const moverMult = color === 'w' ? 1 : -1;
    const evalBeforeMover = evalBeforeWhite * moverMult;
    const evalAfterMover = evalAfterWhite * moverMult;
    const cpLoss = Math.max(0, Math.round(evalBeforeMover - evalAfterMover));

    const missedMate = mateBeforeWhite !== null && mateBeforeWhite * moverMult > 0 && (mateAfterWhite === null || mateAfterWhite * moverMult <= 0);
    const foundMate = mateAfterWhite !== null && mateAfterWhite * moverMult > 0;

    const classification = classifyMove({
      playedSan: moveObj.san,
      bestSan: bestMoveBefore?.san,
      cpLoss,
      evalBeforeMover,
      evalAfterMover,
      isBook,
      isSacrifice: isSac,
      missedMate,
      foundMate,
    });

    if (color === 'w') {
      whiteLosses.push(classification === 'book' ? 0 : cpLoss);
      whiteCounts[classification]++;
    } else {
      blackLosses.push(classification === 'book' ? 0 : cpLoss);
      blackCounts[classification]++;
    }

    const analyzed: AnalyzedMove = {
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color,
      san: moveObj.san,
      from: moveObj.from,
      to: moveObj.to,
      fenBefore,
      fenAfter,
      evalBefore: clampEval(evalBeforeWhite),
      evalAfter: clampEval(evalAfterWhite),
      mateAfter: mateAfterWhite,
      bestMoveUci: bestMoveBefore ? moveToUci(bestMoveBefore) : undefined,
      bestMoveSan: bestMoveBefore?.san,
      cpLoss,
      classification,
    };

    analyzedMoves.push(analyzed);
    evals.push(clampEval(evalAfterWhite));
    prevResult = afterResult;

    const progress = Math.round(((i + 1) / Math.max(1, movesSan.length)) * 100);
    onProgress?.(analyzed, progress, [...evals]);
  }

  const keyMoments = analyzedMoves
    .filter((m) => m.classification === 'brilliant' || m.classification === 'great' || m.classification === 'blunder' || m.classification === 'mistake')
    .sort((a, b) => {
      const weight = (c: MoveClassification) =>
        c === 'brilliant' ? 4 : c === 'blunder' ? 3 : c === 'great' ? 2 : 1;
      return weight(b.classification) - weight(a.classification) || b.cpLoss - a.cpLoss;
    })
    .slice(0, 6);

  const summary: GameAnalysisSummary = {
    whiteAccuracy: computeAccuracy(whiteLosses),
    blackAccuracy: computeAccuracy(blackLosses),
    whiteCounts,
    blackCounts,
    keyMoments,
  };

  return {
    gameId,
    moves: analyzedMoves,
    evals,
    summary,
    completedAt: Date.now(),
    depth,
  };
}

export type { Color };
