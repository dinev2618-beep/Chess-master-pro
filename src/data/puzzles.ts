import type { ChessPuzzle, PuzzleProgress } from '../types';
import { PUZZLE_PACK_200 } from './puzzlePack200';

export const PUZZLES: ChessPuzzle[] = [
  // ---- BEGINNER (740 - 960) ----
  {
    id: 'p_beg_1',
    titleEn: 'Back-Rank Execution',
    titleSi: 'පසුපෙළ චෙක්මේට්',
    tier: 'beginner',
    rating: 750,
    themeEn: 'Back Rank Mate',
    themeSi: 'පසුපෙළ මේට්',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hintEn: 'The Black king is trapped behind its own pawns on the 8th rank.',
    hintSi: 'කළු පෝන් තුන නිසා රජුට 8 වන පේළියෙන් පිටවිය නොහැක.',
  },
  {
    id: 'p_beg_2',
    titleEn: 'Scholar’s Strike',
    titleSi: 'වේගවත් f7 චෙක්මේට්',
    tier: 'beginner',
    rating: 810,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    hintEn: 'Capture the vulnerable f7 pawn supported by your bishop.',
    hintSi: 'බිෂොප්ගේ සහාය ඇතිව f7 පෝන් එකට රැජිනෙන් පහර දෙන්න.',
  },
  {
    id: 'p_beg_3',
    titleEn: 'Royal Knight Fork',
    titleSi: 'රාජකීය අශ්ව දෙබල',
    tier: 'beginner',
    rating: 880,
    themeEn: 'Knight Fork',
    themeSi: 'අශ්ව දෙබල',
    fen: 'r3k3/8/8/3N4/8/8/5PPP/4K3 w q - 0 1',
    solution: ['d5c7'],
    hintEn: 'Jump the knight to attack both the king and the rook simultaneously.',
    hintSi: 'රජුට සහ රූක් එකට එකවර පහර දෙන කොටුවට අශ්වයා ගෙන යන්න.',
  },
  {
    id: 'p_beg_4',
    titleEn: 'Queen Back-Rank Mate',
    titleSi: 'රැජිනගේ පසුපෙළ මේට්',
    tier: 'beginner',
    rating: 940,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '6k1/5ppp/8/8/8/3Q4/5PPP/6K1 w - - 0 1',
    solution: ['d3d8'],
    hintEn: 'Slide the queen directly to the 8th rank for checkmate.',
    hintSi: 'චෙක්මේට් සඳහා රැජින 8 වන පේළියට ගෙන යන්න.',
  },

  // ---- INTERMEDIATE (1150 - 1420) ----
  {
    id: 'p_int_1',
    titleEn: 'Fool’s Diagonal Mate',
    titleSi: 'විකර්ණ චෙක්මේට්',
    tier: 'intermediate',
    rating: 1160,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
    solution: ['d8h4'],
    hintEn: 'Exploit the wide-open e1–h4 diagonal with Black’s queen.',
    hintSi: 'විවෘත වූ e1-h4 විකර්ණය ඔස්සේ රැජිනෙන් පහර දෙන්න.',
  },
  {
    id: 'p_int_2',
    titleEn: 'Arabian Corner Mate',
    titleSi: 'අරාබි මුල්ලේ මේට්',
    tier: 'intermediate',
    rating: 1240,
    themeEn: 'Arabian Mate',
    themeSi: 'අරාබි මේට්',
    fen: '7k/R7/5N2/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['a7h7'],
    hintEn: 'Your knight covers g8 and h7 — drive the rook right to h7.',
    hintSi: 'අශ්වයා g8 සහ h7 ආවරණය කරයි — රූක් එක h7 වෙත ගෙන යන්න.',
  },
  {
    id: 'p_int_3',
    titleEn: 'Royal Queen Fork',
    titleSi: 'රැජින සහ රජු දෙබල',
    tier: 'intermediate',
    rating: 1320,
    themeEn: 'Knight Fork',
    themeSi: 'අශ්ව දෙබල',
    fen: '4k3/8/4q3/3N4/8/8/5PPP/6K1 w - - 0 1',
    solution: ['d5c7'],
    hintEn: 'Check the Black king and attack the queen on e6 at the same time.',
    hintSi: 'රජුට චෙක් දෙමින් එකවර e6 රැජිනටත් පහර දෙන්න.',
  },
  {
    id: 'p_int_4',
    titleEn: 'Fork the King & Rook',
    titleSi: 'රජු සහ රූක් දෙබල',
    tier: 'intermediate',
    rating: 1410,
    themeEn: 'Knight Fork',
    themeSi: 'අශ්ව දෙබල',
    fen: '5r1k/4N1p1/7p/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e7g6', 'h8g8', 'g6f8'],
    hintEn: 'Check with the knight on g6 to win the rook on f8.',
    hintSi: 'අශ්වයා g6 වෙත ගෙන ගොස් රජුට සහ රූක් එකට පහර දෙන්න.',
  },

  // ---- ADVANCED (1560 - 1860) ----
  {
    id: 'p_adv_1',
    titleEn: 'Philidor’s Smothered Mate',
    titleSi: 'ස්මදර්ඩ් චෙක්මේට්',
    tier: 'advanced',
    rating: 1620,
    themeEn: 'Smothered Mate',
    themeSi: 'ස්මදර්ඩ් මේට්',
    fen: 'r5rk/6pp/7N/8/8/1Q6/5PPP/6K1 w - - 0 1',
    solution: ['b3g8', 'a8g8', 'h6f7'],
    hintEn: 'Sacrifice the queen on g8 to smother the king, then deliver mate with the knight!',
    hintSi: 'g8 වෙත රැජින කැප කර අශ්වයාගෙන් ස්මදර්ඩ් මේට් කරන්න.',
  },
  {
    id: 'p_adv_2',
    titleEn: 'Opera Game Finale',
    titleSi: 'ඔපෙරා ගේම් මේට්',
    tier: 'advanced',
    rating: 1690,
    themeEn: 'Queen Sacrifice',
    themeSi: 'රැජින කැපකිරීම',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    solution: ['b3b8', 'd7b8', 'd1d8'],
    hintEn: 'Sacrifice the queen on b8 to deflect the knight away from d8!',
    hintSi: 'd8 කොටුව නිදහස් කිරීමට රැජින b8 වෙත කැප කරන්න.',
  },
  {
    id: 'p_adv_3',
    titleEn: 'Diagonal Queen Skewer',
    titleSi: 'විකර්ණ රැජින ස්කියුවර්',
    tier: 'advanced',
    rating: 1780,
    themeEn: 'Skewer',
    themeSi: 'ස්කියුවර් පහර',
    fen: '2k5/8/8/8/8/5B2/1q6/6K1 w - - 0 1',
    solution: ['f3g4'],
    hintEn: 'Check along the g4 diagonal to force the king off the file.',
    hintSi: 'g4 විකර්ණයෙන් චෙක් දෙන්න.',
  },
  {
    id: 'p_adv_4',
    titleEn: 'Boden’s Queen Mate',
    titleSi: 'බිෂොප් සහ රූක් මේට්',
    tier: 'advanced',
    rating: 1850,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '6k1/5p1p/6p1/8/8/4B3/5PPP/4R1K1 w - - 0 1',
    solution: ['e3h6'],
    hintEn: 'Trap the Black king in the corner by targeting g7 with your bishop.',
    hintSi: 'බිෂොප් h6 වෙත ගෙන ගොස් කළු රජුගේ පලායන මාර්ග වසන්න.',
  },

  // ---- GRANDMASTER (1980 - 2260) ----
  {
    id: 'p_gm_1',
    titleEn: 'Légal’s Immortal Trap',
    titleSi: 'ලීගල්ගේ අමරණීය මේට්',
    tier: 'grandmaster',
    rating: 2020,
    themeEn: 'Piece Sacrifice',
    themeSi: 'ඉත්තන් කැපකිරීම',
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R w KQkq - 0 5',
    solution: ['c4f7', 'e8e7', 'c3d5'],
    hintEn: 'Sacrifice the bishop on f7 first, forcing Ke7, then mate with the knight!',
    hintSi: 'මුලින් f7 වෙත බිෂොප් කැප කරන්න. කළු රජු e7 වෙත ගිය පසු අශ්වයාගෙන් චෙක්මේට් කරන්න.',
  },
  {
    id: 'p_gm_2',
    titleEn: 'Morphy’s Back-Rank Sacrifice',
    titleSi: 'මෝර්ෆිගේ රැජින කැපකිරීම',
    tier: 'grandmaster',
    rating: 2120,
    themeEn: 'Queen Sacrifice',
    themeSi: 'රැජින කැපකිරීම',
    fen: '3r2k1/5ppp/8/8/8/1Q6/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hintEn: 'Strike on d8 to win the exchange cleanly.',
    hintSi: 'd8 වෙත රූක් එක ගෙන ගොස් චෙක්මේට් හෝ දිනුම ලබා ගන්න.',
  },
  {
    id: 'p_gm_3',
    titleEn: 'Double Rook Mate',
    titleSi: 'ද්විත්ව රූක් චෙක්මේට්',
    tier: 'grandmaster',
    rating: 2190,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '4r1k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1',
    solution: ['e1e8'],
    hintEn: 'Eliminate the back-rank rook defender on e8!',
    hintSi: 'e8 හි ආරක්ෂක රූක් එක ඉවත් කර පසුපෙළ චෙක්මේට් කරන්න.',
  },
  {
    id: 'p_gm_4',
    titleEn: 'Arabian Queen Mate',
    titleSi: 'අරාබි රැජින මේට්',
    tier: 'grandmaster',
    rating: 2260,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '6rk/7p/5N2/8/7Q/8/5PPP/6K1 w - - 0 1',
    solution: ['h4h7'],
    hintEn: 'Strike h7 supported by your knight on f6 for an unstoppable mate.',
    hintSi: 'f6 අශ්වයාගේ සහාය ඇතිව h7 වෙත රැජිනෙන් පහර දෙන්න.',
  },

  // ---- EXTRA VARIED BEGINNER (Black to move, Ladder, Promotion, Fork) ----
  {
    id: 'p_beg_5',
    titleEn: 'Black Back-Rank Strike',
    titleSi: 'කළු පසුපෙළ චෙක්මේට්',
    tier: 'beginner',
    rating: 780,
    themeEn: 'Back Rank Mate',
    themeSi: 'පසුපෙළ මේට්',
    fen: '4r1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
    solution: ['e8e1'],
    hintEn: 'White’s king has no escape square on the 2nd rank — bring the rook to e1.',
    hintSi: 'සුදු රජුට පලායාමට කොටුවක් නැත — රූක් එක e1 වෙත ගෙන යන්න.',
  },
  {
    id: 'p_beg_6',
    titleEn: 'Twin-Rook Ladder Mate',
    titleSi: 'ද්විත්ව රූක් ඉණිමං මේට්',
    tier: 'beginner',
    rating: 830,
    themeEn: 'Ladder Mate',
    themeSi: 'ඉණිමං මේට්',
    fen: '6k1/5ppp/8/8/8/8/R4PPP/1R4K1 w - - 0 1',
    solution: ['a2a8'],
    hintEn: 'Lift the a2 rook straight to the 8th rank for checkmate.',
    hintSi: 'a2 රූක් එක 8 වන පේළියට ගෙන ගොස් චෙක්මේට් කරන්න.',
  },
  {
    id: 'p_beg_7',
    titleEn: 'Promotion Checkmate',
    titleSi: 'පෝන් උසස් චෙක්මේට්',
    tier: 'beginner',
    rating: 910,
    themeEn: 'Promotion Mate',
    themeSi: 'උසස් මේට්',
    fen: '6k1/4P3/6K1/8/8/8/8/7r w - - 0 1',
    solution: ['e7e8q'],
    hintEn: 'Promote your e7 pawn to a queen on e8 with immediate mate.',
    hintSi: 'e7 පෝන් එක e8 හි රැජිනක් ලෙස උසස් කර චෙක්මේට් කරන්න.',
  },

  // ---- EXTRA VARIED INTERMEDIATE (Black Fork, Discovered Check, Queen+Bishop, Skewer) ----
  {
    id: 'p_int_5',
    titleEn: 'Discovered Check Trap',
    titleSi: 'විවෘත චෙක් උගුල',
    tier: 'intermediate',
    rating: 1210,
    themeEn: 'Discovered Check',
    themeSi: 'විවෘත චෙක්',
    fen: '3qk3/8/8/8/8/3B4/8/3RK3 w - - 0 1',
    solution: ['d3b5'],
    hintEn: 'Check with the bishop on b5 to reveal your rook attacking the Black queen on d8.',
    hintSi: 'b5 වෙත බිෂොප් ගෙන ගොස් චෙක් දෙමින් d8 රැජිනට පහර දෙන්න.',
  },
  {
    id: 'p_int_6',
    titleEn: 'Black Queen-Bishop Mate',
    titleSi: 'කළු රැජින-බිෂොප් මේට්',
    tier: 'intermediate',
    rating: 1290,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '6k1/1b3ppp/8/8/8/7q/5PPP/5RK1 b - - 0 1',
    solution: ['h3g2'],
    hintEn: 'Your b7 bishop backs up g2 — deliver mate directly with the queen.',
    hintSi: 'b7 බිෂොප්ගේ සහාය ඇතිව g2 හි චෙක්මේට් කරන්න.',
  },
  {
    id: 'p_int_7',
    titleEn: 'Long-Range Bishop Skewer',
    titleSi: 'බිෂොප් ස්කියුවර් පහර',
    tier: 'intermediate',
    rating: 1360,
    themeEn: 'Skewer',
    themeSi: 'ස්කියුවර් පහර',
    fen: '7r/8/5k2/8/8/8/3B4/6K1 w - - 0 1',
    solution: ['d2c3'],
    hintEn: 'Line up c3–f6–h8 with your bishop to win the rook behind the king.',
    hintSi: 'c3-f6-h8 විකර්ණය ඔස්සේ බිෂොප් ගෙන ගොස් රූක් එක දිනා ගන්න.',
  },

  // ---- EXTRA VARIED ADVANCED (Black Fork, Damiano, Black Back-Rank) ----
  {
    id: 'p_adv_5',
    titleEn: 'Black Knight Royal Fork',
    titleSi: 'කළු අශ්ව රාජකීය දෙබල',
    tier: 'advanced',
    rating: 1580,
    themeEn: 'Knight Fork',
    themeSi: 'අශ්ව දෙබල',
    fen: '4k3/5ppp/8/8/3n4/8/1Q3PPP/4K3 b - - 0 1',
    solution: ['d4c2'],
    hintEn: 'Leap to c2 with check to fork White’s king and queen on b2.',
    hintSi: 'c2 වෙත පැන සුදු රජුට සහ b2 රැජිනට එකවර පහර දෙන්න.',
  },
  {
    id: 'p_adv_6',
    titleEn: 'Damiano Corner Mate',
    titleSi: 'ඩමියානෝ මුල්ලේ මේට්',
    tier: 'advanced',
    rating: 1710,
    themeEn: 'Mate in 1',
    themeSi: 'එක චලනයෙන් මේට්',
    fen: '6rk/5p1p/5N2/7Q/8/8/5PPP/6K1 w - - 0 1',
    solution: ['h5h7'],
    hintEn: 'The knight on f6 guards h7 — slam the queen home for checkmate.',
    hintSi: 'f6 අශ්වයාගේ ආරක්ෂාව ඇතිව රැජින h7 වෙත ගෙන යන්න.',
  },
  {
    id: 'p_adv_7',
    titleEn: 'Silent Queen Back-Rank',
    titleSi: 'කළු රැජිනගේ පසුපෙළ මේට්',
    tier: 'advanced',
    rating: 1810,
    themeEn: 'Back Rank Mate',
    themeSi: 'පසුපෙළ මේට්',
    fen: '6k1/5ppp/8/8/8/1b6/4qPPP/6K1 b - - 0 1',
    solution: ['e2e1'],
    hintEn: 'Drive Black’s queen down to e1 while the pawns box in the king.',
    hintSi: 'කළු රැජින e1 වෙත ගෙන ගොස් චෙක්මේට් කරන්න.',
  },

  // ---- EXTRA VARIED GRANDMASTER (Black Smothered, Queen Sac Deflection, Rook+Battery) ----
  {
    id: 'p_gm_5',
    titleEn: 'Black Smothered Finale',
    titleSi: 'කළු ස්මදර්ඩ් චෙක්මේට්',
    tier: 'grandmaster',
    rating: 2060,
    themeEn: 'Smothered Mate',
    themeSi: 'ස්මදර්ඩ් මේට්',
    fen: '6k1/6pp/1q6/8/8/7n/6PP/R5RK b - - 0 1',
    solution: ['b6g1', 'a1g1', 'h3f2'],
    hintEn: 'Sacrifice Black’s queen on g1, forcing Rxg1, then mate with the knight on f2.',
    hintSi: 'g1 හි රැජින කැප කර f2 අශ්වයාගෙන් ස්මදර්ඩ් මේට් කරන්න.',
  },
  {
    id: 'p_gm_6',
    titleEn: 'Queen Deflection Sacrifice',
    titleSi: 'රැජින කැපකිරීමේ පසුපෙළ මේට්',
    tier: 'grandmaster',
    rating: 2150,
    themeEn: 'Queen Sacrifice',
    themeSi: 'රැජින කැපකිරීම',
    fen: '2r3k1/5ppp/8/8/3Q4/8/5PPP/3RR1K1 w - - 0 1',
    solution: ['d4d8', 'c8d8', 'd1d8'],
    hintEn: 'Offer the queen on d8 to deflect the rook, then recapture with checkmate.',
    hintSi: 'd8 හි රැජින කැප කර රූක් එකෙන් නැවත කපා චෙක්මේට් කරන්න.',
  },
  {
    id: 'p_gm_7',
    titleEn: 'Promotion Capture Mate',
    titleSi: 'කැපීමෙන් උසස් චෙක්මේට්',
    tier: 'grandmaster',
    rating: 2230,
    themeEn: 'Promotion Mate',
    themeSi: 'උසස් මේට්',
    fen: '5Qrk/5Ppp/8/8/8/8/8/6K1 w - - 0 1',
    solution: ['f7g8q'],
    hintEn: 'Capture the rook on g8 and promote to a queen for mate.',
    hintSi: 'g8 රූක් එක කපා රැජිනක් ලෙස උසස් කර චෙක්මේට් කරන්න.',
  },
  ...PUZZLE_PACK_200,
];

export function getTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getDateHash(salt = 0): number {
  const d = new Date();
  const base = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  // Deterministic avalanche mix so consecutive days pick widely varied themes & tiers
  let h = (base + salt * 7919) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function getDailyPuzzle(list: ChessPuzzle[] = PUZZLES): ChessPuzzle {
  return list[getDateHash(1) % list.length];
}

// Returns 3 distinct varied daily puzzles: Warmup (Beginner), Tactic (Intermediate), Challenge (Adv/GM)
export function getDailyPuzzleSet(list: ChessPuzzle[] = PUZZLES): ChessPuzzle[] {
  const beginnerPool = list.filter((p) => p.tier === 'beginner');
  const interPool = list.filter((p) => p.tier === 'intermediate');
  const hardPool = list.filter((p) => p.tier === 'advanced' || p.tier === 'grandmaster');

  const picked: ChessPuzzle[] = [];
  if (beginnerPool.length > 0) picked.push(beginnerPool[getDateHash(11) % beginnerPool.length]);
  if (interPool.length > 0) picked.push(interPool[getDateHash(23) % interPool.length]);
  if (hardPool.length > 0) picked.push(hardPool[getDateHash(37) % hardPool.length]);

  return picked.length > 0 ? picked : [getDailyPuzzle(list)];
}

export function pickRandomPuzzle(
  list: ChessPuzzle[],
  excludeId?: string,
  solvedIds: string[] = []
): ChessPuzzle {
  const pool = list.length > 1 ? list.filter((p) => p.id !== excludeId) : list;
  const unsolved = pool.filter((p) => !solvedIds.includes(p.id));
  const source = unsolved.length > 0 ? unsolved : pool;
  return source[Math.floor(Math.random() * source.length)] ?? PUZZLES[0];
}

export function createInitialPuzzleProgress(): PuzzleProgress {
  return {
    rating: 1200,
    solvedIds: [],
    failedIds: [],
    streak: 0,
    bestStreak: 0,
    attempts: 0,
    correct: 0,
    dailySolvedDate: null,
  };
}

export function computePuzzleRatingDelta(playerRating: number, puzzleRating: number, solved: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - playerRating) / 400));
  const actual = solved ? 1 : 0;
  const k = 28;
  return Math.round(k * (actual - expected));
}
