import { Chess } from 'chess.js';
import { CHESS_LIBRARY } from '../data/chessLibrary';
import type { StrategyEntry } from '../types';

export interface OpeningMatch {
  entry: StrategyEntry;
  matchedPlies: number;
}

const BOOK_ENTRIES = CHESS_LIBRARY.filter(
  (entry) => !entry.fen && entry.moves.length >= 2 && (entry.category === 'openings' || entry.category === 'gambits' || entry.category === 'open_games')
);

/**
 * Matches a live SAN move list against our verified chess library
 * and returns the deepest matching opening, gambit, or open-game line.
 */
export function detectOpening(moves: string[]): OpeningMatch | null {
  if (moves.length < 2) return null;

  let best: OpeningMatch | null = null;
  for (const entry of BOOK_ENTRIES) {
    const limit = Math.min(moves.length, entry.moves.length);
    let matched = 0;
    for (let i = 0; i < limit; i++) {
      if (moves[i] === entry.moves[i]) {
        matched++;
      } else {
        break;
      }
    }
    // Prefer lines that matched at least 2 plies and cover the deepest exact prefix
    if (matched >= 2 && (!best || matched > best.matchedPlies || (matched === best.matchedPlies && entry.moves.length < best.entry.moves.length))) {
      best = { entry, matchedPlies: matched };
    }
  }
  return best;
}

/**
 * Classifies the current chess game phase from material & move count.
 */
export function detectGamePhase(fen: string, moveCount: number): 'Opening' | 'Middlegame' | 'Endgame' {
  if (moveCount < 12) return 'Opening';
  try {
    const chess = new Chess(fen);
    const board = chess.board();
    let nonKingValue = 0;
    let queens = 0;
    for (const row of board) {
      for (const piece of row) {
        if (!piece || piece.type === 'k' || piece.type === 'p') continue;
        if (piece.type === 'q') {
          nonKingValue += 9;
          queens++;
        } else if (piece.type === 'r') {
          nonKingValue += 5;
        } else {
          nonKingValue += 3;
        }
      }
    }
    if (nonKingValue <= 24 || (queens === 0 && nonKingValue <= 28)) return 'Endgame';
    return 'Middlegame';
  } catch {
    return moveCount < 40 ? 'Middlegame' : 'Endgame';
  }
}

/**
 * Deterministically selects a featured opening/gambit/strategy that rotates daily.
 */
export function getDailyFeaturedStrategy(): StrategyEntry {
  const now = new Date();
  const daySeed = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate();
  const pool = CHESS_LIBRARY.filter((e) => !e.fen && e.moves.length >= 4);
  const list = pool.length > 0 ? pool : CHESS_LIBRARY;
  return list[daySeed % list.length];
}

/**
 * Generates clean shareable PGN text for the current game.
 */
export function buildPgnText(
  moves: string[],
  whiteName: string,
  blackName: string,
  result?: 'white' | 'black' | 'draw' | null
): string {
  const pgnResult = result === 'white' ? '1-0' : result === 'black' ? '0-1' : result === 'draw' ? '1/2-1/2' : '*';
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const headers = [
    `[Event "CHESS MASTER PRO"]`,
    `[Date "${today}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
    `[Result "${pgnResult}"]`,
  ].join('\n');

  const bodyParts: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const num = Math.floor(i / 2) + 1;
    bodyParts.push(`${num}. ${moves[i]}${moves[i + 1] ? ` ${moves[i + 1]}` : ''}`);
  }
  return `${headers}\n\n${bodyParts.join(' ')} ${pgnResult}`.trim();
}
