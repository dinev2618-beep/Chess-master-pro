export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert' | 'grandmaster';
export type Language = 'en' | 'si';
export type BoardThemeId = 'obsidian-gold' | 'royal-marble' | 'tournament-emerald' | 'walnut-heritage' | 'midnight-slate';
export type TimeControlMinutes = 1 | 3 | 5 | 10 | 15 | 30 | 60 | 0; // 0 = unlimited
export type GameMode = 'ai' | 'local' | 'online';
export type AppTab = 'play' | 'online' | 'puzzles' | 'learn' | 'history' | 'leaderboard' | 'profile';
export type PuzzleTier = 'beginner' | 'intermediate' | 'advanced' | 'grandmaster';
export type StrategyCategory = 'openings' | 'gambits' | 'open_games' | 'middlegame' | 'endgame';

export interface StrategyEntry {
  id: string;
  category: StrategyCategory;
  name: string;
  eco?: string;
  difficulty: PuzzleTier;
  side: PieceColor;
  summary: string;
  keyIdeas: string[];
  fen?: string; // Optional custom FEN (middlegame/endgame starting position)
  moves: string[]; // Validated SAN move sequence
  arrow?: { from: string; to: string; color?: 'gold' | 'teal' };
}

export interface ChessPuzzle {
  id: string;
  titleEn: string;
  titleSi: string;
  tier: PuzzleTier;
  rating: number;
  themeEn: string;
  themeSi: string;
  fen: string;
  solution: string[]; // UCI moves e.g. ['e1e8', 'f8e8', 'd1d8']
  hintEn: string;
  hintSi: string;
}

export interface PuzzleProgress {
  rating: number;
  solvedIds: string[];
  failedIds: string[];
  streak: number;
  bestStreak: number;
  attempts: number;
  correct: number;
  dailySolvedDate: string | null;
}

export type MoveClassification =
  | 'book'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface AnalyzedMove {
  ply: number; // 1-based index
  moveNumber: number;
  color: PieceColor;
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number; // centipawns from White's perspective
  evalAfter: number; // centipawns from White's perspective
  mateAfter?: number | null; // positive = White mates, negative = Black mates
  bestMoveUci?: string;
  bestMoveSan?: string;
  cpLoss: number; // centipawns lost by the mover (>= 0)
  classification: MoveClassification;
  noteKey?: string;
}

export interface GameAnalysisSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteCounts: Record<MoveClassification, number>;
  blackCounts: Record<MoveClassification, number>;
  keyMoments: AnalyzedMove[];
}

export interface GameAnalysisResult {
  gameId: string;
  moves: AnalyzedMove[];
  evals: number[]; // length = moves.length + 1 (index 0 = initial position)
  summary: GameAnalysisSummary;
  completedAt: number;
  depth: number;
}

export interface PlayerProfile {
  id: string;
  username: string;
  country: string;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  gamesPlayed: number;
  createdAt: number;
  isBot?: boolean;
  difficulty?: Difficulty;
}

export interface SavedGameRecord {
  id: string;
  ownerId: string;
  mode: GameMode;
  difficulty?: Difficulty;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  playerColor: PieceColor;
  timeControlMinutes: TimeControlMinutes;
  pgn: string;
  fen: string;
  moves: string[]; // SAN list
  whiteMs: number;
  blackMs: number;
  status: 'in_progress' | 'completed';
  result?: 'white' | 'black' | 'draw';
  resultReason?: string;
  ratingDelta?: number;
  createdAt: number;
  updatedAt: number;
  analysis?: GameAnalysisResult;
}

export interface RoomPlayer {
  id: string;
  username: string;
  country: string;
  rating: number;
  connected: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface OnlineRoomState {
  code: string;
  timeControlMinutes: TimeControlMinutes;
  status: 'waiting' | 'playing' | 'finished';
  white: RoomPlayer | null;
  black: RoomPlayer | null;
  fen: string;
  pgn: string;
  turn: PieceColor;
  moves: string[];
  lastMove: { from: string; to: string } | null;
  whiteMs: number;
  blackMs: number;
  isCheck: boolean;
  illegalMoves?: { w: number; b: number };
  result: 'white' | 'black' | 'draw' | null;
  resultReason: string | null;
  whiteRatingDelta?: number;
  blackRatingDelta?: number;
  drawOfferFrom: PieceColor | null;
  undoRequestFrom: PieceColor | null;
  rematchOfferFrom: PieceColor | null;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  isPrivate: boolean;
}

export interface PublicRoomListing {
  code: string;
  hostName: string;
  hostRating: number;
  hostCountry: string;
  timeControlMinutes: TimeControlMinutes;
  createdAt: number;
}

export interface UserSettings {
  language: Language;
  boardTheme: BoardThemeId;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  autoFlipLocal: boolean;
  showEvalBar: boolean;
  showBestMoveArrow: boolean;
  analysisDepth: 2 | 3 | 4;
  boardMode?: '2d' | '3d';
}

export interface EngineCandidateMove {
  from: string;
  to: string;
  promotion?: string;
  san: string;
  uci: string;
  scoreWhite: number; // centipawns from White perspective
  mateWhite: number | null;
  pv: string[];
}

export interface EngineMoveRequest {
  type: 'bestmove' | 'analyze' | 'topmoves';
  id: string;
  fen: string;
  difficulty?: Difficulty;
  depth?: number;
  movetimeMs?: number;
  multiPv?: number;
  useBook?: boolean;
  moves?: string[]; // SAN moves for full-game analysis
  gameId?: string;
}

export interface EngineMoveResponse {
  type: 'bestmove' | 'eval' | 'topmoves' | 'analysis_progress' | 'analysis_complete' | 'error';
  id: string;
  move?: { from: string; to: string; promotion?: string; san?: string };
  score?: number; // centipawns from White perspective
  mate?: number | null;
  depth?: number;
  pv?: string[];
  candidates?: EngineCandidateMove[];
  isBook?: boolean;
  analyzedMove?: AnalyzedMove;
  progress?: number; // 0..100
  totalMoves?: number;
  analysis?: GameAnalysisResult;
  error?: string;
}
