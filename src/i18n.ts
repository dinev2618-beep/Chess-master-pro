import { Language } from './types';

export interface Translations {
  appName: string;
  tagline: string;
  navPlay: string;
  navOnline: string;
  navHistory: string;
  navLeaderboard: string;
  navPuzzles: string;
  navLearn: string;
  navProfile: string;
  apkExport: string;
  // Puzzles
  puzzlesTitle: string;
  puzzlesSubtitle: string;
  dailyPuzzle: string;
  solvedToday: string;
  puzzleRating: string;
  bestStreak: string;
  nextPuzzle: string;
  retryPuzzle: string;
  showHint: string;
  showSolution: string;
  puzzleSolved: string;
  puzzleFailed: string;
  findBestMoveFor: string;
  beginner: string;
  intermediate: string;
  advanced: string;
  grandmaster: string;
  solved: string;
  unsolved: string;
  // Modes
  playComputer: string;
  playComputerDesc: string;
  playLocal: string;
  playLocalDesc: string;
  playOnline: string;
  playOnlineDesc: string;
  // Setup
  selectDifficulty: string;
  easy: string;
  medium: string;
  hard: string;
  expert: string;
  selectSide: string;
  white: string;
  black: string;
  random: string;
  timeControl: string;
  unlimited: string;
  min: string;
  startMatch: string;
  resumeSaved: string;
  resume: string;
  // Board & Controls
  undo: string;
  restart: string;
  resign: string;
  draw: string;
  flip: string;
  hint: string;
  save: string;
  saved: string;
  newGame: string;
  rematch: string;
  analyzeGame: string;
  backToLobby: string;
  yourTurn: string;
  opponentTurn: string;
  thinking: string;
  check: string;
  checkmate: string;
  stalemate: string;
  drawResult: string;
  resignation: string;
  timeout: string;
  agreement: string;
  repetition: string;
  insufficientMaterial: string;
  fiftyMove: string;
  illegalMoves: string;
  whiteWins: string;
  blackWins: string;
  youWon: string;
  youLost: string;
  promotionTitle: string;
  moves: string;
  noMovesYet: string;
  evalLabel: string;
  // Offers
  offerDraw: string;
  drawOffered: string;
  accept: string;
  decline: string;
  requestUndo: string;
  undoRequested: string;
  rematchRequested: string;
  waitingRematch: string;
  // Online
  onlineArena: string;
  onlineSubtitle: string;
  findMatch: string;
  searching: string;
  cancelSearch: string;
  createRoom: string;
  privateRoom: string;
  publicRoom: string;
  joinRoom: string;
  roomCodePlaceholder: string;
  copyCode: string;
  copied: string;
  waitingOpponent: string;
  openRooms: string;
  noOpenRooms: string;
  join: string;
  leaveRoom: string;
  connected: string;
  connecting: string;
  reconnecting: string;
  sendMessage: string;
  chatPlaceholder: string;
  // History & Analysis
  gameHistory: string;
  historySubtitle: string;
  noSavedGames: string;
  playToSave: string;
  reviewAnalyze: string;
  delete: string;
  inProgress: string;
  completed: string;
  analysisTitle: string;
  analyzing: string;
  runAnalysis: string;
  reAnalyze: string;
  accuracy: string;
  bestMove: string;
  evalGraph: string;
  keyMoments: string;
  classification: string;
  book: string;
  brilliant: string;
  great: string;
  best: string;
  good: string;
  inaccuracy: string;
  mistake: string;
  blunder: string;
  showBestArrow: string;
  analysisDepth: string;
  cpLossLabel: string;
  autoPlay: string;
  pause: string;
  exportPgn: string;
  // Leaderboard
  leaderboardTitle: string;
  leaderboardSubtitle: string;
  rank: string;
  player: string;
  rating: string;
  record: string;
  winRate: string;
  computerEngines: string;
  onlinePlayers: string;
  noPlayersYet: string;
  // Profile & Settings
  profileTitle: string;
  playerName: string;
  country: string;
  saveProfile: string;
  profileSaved: string;
  wins: string;
  losses: string;
  draws: string;
  streak: string;
  gamesPlayed: string;
  settings: string;
  boardTheme: string;
  language: string;
  soundEffects: string;
  coordinates: string;
  legalMoveHints: string;
  autoFlip: string;
  showEvalBar: string;
  // APK Guide
  apkGuideTitle: string;
  apkGuideSubtitle: string;
  close: string;
  confirmResign: string;
  confirmRestart: string;
  cancel: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appName: 'CHESS MASTER PRO',
    tagline: 'Play, compete, and master every position with precision.',
    navPlay: 'Play',
    navOnline: 'Online',
    navHistory: 'History',
    navLeaderboard: 'Rankings',
    navPuzzles: 'Puzzles',
    navLearn: 'Learn',
    navProfile: 'Profile',
    apkExport: 'Android APK',
    puzzlesTitle: 'Chess Puzzles',
    puzzlesSubtitle: 'Sharpen your tactics daily from beginner motifs to grandmaster combinations.',
    dailyPuzzle: 'Daily Puzzle',
    solvedToday: 'Solved Today',
    puzzleRating: 'Puzzle Rating',
    bestStreak: 'Best Streak',
    nextPuzzle: 'Next Puzzle',
    retryPuzzle: 'Retry',
    showHint: 'Hint',
    showSolution: 'Solution',
    puzzleSolved: 'Puzzle Solved!',
    puzzleFailed: 'Incorrect move — try again.',
    findBestMoveFor: 'To move:',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    grandmaster: 'Grandmaster',
    solved: 'Solved',
    unsolved: 'Unsolved',
    playComputer: 'Play Computer',
    playComputerDesc: 'Challenge the engine across four calibrated skill tiers.',
    playLocal: 'Local 2-Player',
    playLocalDesc: 'Pass-and-play match on a single device with auto-flip.',
    playOnline: 'Online Multiplayer',
    playOnlineDesc: 'Real matchmaking, private room codes, and live clocks.',
    selectDifficulty: 'Difficulty',
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
    expert: 'Expert',
    selectSide: 'Play as',
    white: 'White',
    black: 'Black',
    random: 'Random',
    timeControl: 'Time Control',
    unlimited: 'No Limit',
    min: 'min',
    startMatch: 'Start Match',
    resumeSaved: 'Saved game ready to resume',
    resume: 'Resume',
    undo: 'Undo',
    restart: 'Restart',
    resign: 'Resign',
    draw: 'Draw',
    flip: 'Flip',
    hint: 'Hint',
    save: 'Save',
    saved: 'Saved',
    newGame: 'New Game',
    rematch: 'Rematch',
    analyzeGame: 'Analyze Game',
    backToLobby: 'Back',
    yourTurn: 'Your Turn',
    opponentTurn: "Opponent's Turn",
    thinking: 'Engine thinking...',
    check: 'Check',
    checkmate: 'Checkmate',
    stalemate: 'Stalemate',
    drawResult: 'Draw',
    resignation: 'Resignation',
    timeout: 'Time Out',
    agreement: 'By Agreement',
    repetition: 'Threefold Repetition',
    insufficientMaterial: 'Insufficient Material',
    fiftyMove: '50-Move Rule',
    illegalMoves: '2 Illegal Moves',
    whiteWins: 'White Wins',
    blackWins: 'Black Wins',
    youWon: 'Victory',
    youLost: 'Defeat',
    promotionTitle: 'Promote Pawn',
    moves: 'Moves',
    noMovesYet: 'Make a move to begin recording notation.',
    evalLabel: 'Eval',
    offerDraw: 'Offer Draw',
    drawOffered: 'Opponent offered a draw',
    accept: 'Accept',
    decline: 'Decline',
    requestUndo: 'Request Undo',
    undoRequested: 'Opponent requested undo',
    rematchRequested: 'Opponent wants a rematch',
    waitingRematch: 'Waiting for opponent...',
    onlineArena: 'Online Arena',
    onlineSubtitle: 'Compete live with synchronized clocks and rated matches.',
    findMatch: 'Find Match',
    searching: 'Searching for an opponent...',
    cancelSearch: 'Cancel',
    createRoom: 'Create Room',
    privateRoom: 'Private',
    publicRoom: 'Public',
    joinRoom: 'Join Room',
    roomCodePlaceholder: 'Enter 6-letter code',
    copyCode: 'Copy Code',
    copied: 'Copied',
    waitingOpponent: 'Share this code with your opponent',
    openRooms: 'Open Public Rooms',
    noOpenRooms: 'No public rooms waiting right now. Create one or start matchmaking.',
    join: 'Join',
    leaveRoom: 'Leave Room',
    connected: 'Connected',
    connecting: 'Connecting...',
    reconnecting: 'Reconnecting...',
    sendMessage: 'Send',
    chatPlaceholder: 'Write a short message...',
    gameHistory: 'Game History',
    historySubtitle: 'Resume saved games or review every move in the Analysis Studio.',
    noSavedGames: 'No saved games yet.',
    playToSave: 'Complete or save a match to unlock move-by-move analysis and evaluation graphs.',
    reviewAnalyze: 'Analyze',
    delete: 'Delete',
    inProgress: 'In Progress',
    completed: 'Completed',
    analysisTitle: 'Post-Game Analysis',
    analyzing: 'Analyzing position',
    runAnalysis: 'Run Full Analysis',
    reAnalyze: 'Re-Analyze',
    accuracy: 'Accuracy',
    bestMove: 'Best Move',
    evalGraph: 'Evaluation Graph',
    keyMoments: 'Key Moments',
    classification: 'Move Breakdown',
    book: 'Book',
    brilliant: 'Brilliant',
    great: 'Great',
    best: 'Best',
    good: 'Good',
    inaccuracy: 'Inaccuracy',
    mistake: 'Mistake',
    blunder: 'Blunder',
    showBestArrow: 'Best Move Arrow',
    analysisDepth: 'Depth',
    cpLossLabel: 'Loss',
    autoPlay: 'Play',
    pause: 'Pause',
    exportPgn: 'Export PGN',
    leaderboardTitle: 'Leaderboard',
    leaderboardSubtitle: 'Global ratings from completed online and rated engine matches.',
    rank: 'Rank',
    player: 'Player',
    rating: 'Rating',
    record: 'W / L / D',
    winRate: 'Win %',
    computerEngines: 'Engine Tiers',
    onlinePlayers: 'Rated Players',
    noPlayersYet: 'Play a match to claim the top spot on the leaderboard.',
    profileTitle: 'Profile & Settings',
    playerName: 'Display Name',
    country: 'Country Code',
    saveProfile: 'Save Profile',
    profileSaved: 'Profile updated',
    wins: 'Wins',
    losses: 'Losses',
    draws: 'Draws',
    streak: 'Streak',
    gamesPlayed: 'Games',
    settings: 'Preferences',
    boardTheme: 'Board Theme',
    language: 'Language',
    soundEffects: 'Sound Effects',
    coordinates: 'Coordinates',
    legalMoveHints: 'Move Highlights',
    autoFlip: 'Auto-Flip (2P)',
    showEvalBar: 'Evaluation Bar',
    apkGuideTitle: 'Export Android APK',
    apkGuideSubtitle: 'Install as a PWA right now or package a native APK with Capacitor.',
    close: 'Close',
    confirmResign: 'Resign this match?',
    confirmRestart: 'Start a fresh match?',
    cancel: 'Cancel',
  },
  si: {
    appName: 'CHESS MASTER PRO',
    tagline: 'නිරවද්‍යතාවයෙන් ක්‍රීඩා කරන්න, තරඟ කරන්න සහ ජය ගන්න.',
    navPlay: 'ක්‍රීඩාව',
    navOnline: 'ඔන්ලයින්',
    navHistory: 'ඉතිහාසය',
    navLeaderboard: 'ශ්‍රේණිගත',
    navPuzzles: 'ප්‍රහේලිකා',
    navLearn: 'ඉගෙනුම',
    navProfile: 'ගිණුම',
    apkExport: 'Android APK',
    puzzlesTitle: 'චෙස් ප්‍රහේලිකා',
    puzzlesSubtitle: 'ආරම්භක මට්ටමේ සිට ග්‍රෑන්ඩ්මාස්ටර් මට්ටම දක්වා දෛනික උපක්‍රම පුහුණු වන්න.',
    dailyPuzzle: 'දෛනික ප්‍රහේලිකාව',
    solvedToday: 'අද විසඳන ලදී',
    puzzleRating: 'ප්‍රහේලිකා ශ්‍රේණිය',
    bestStreak: 'හොඳම අඛණ්ඩ ජය',
    nextPuzzle: 'ඊළඟ ප්‍රහේලිකාව',
    retryPuzzle: 'නැවත උත්සාහ කරන්න',
    showHint: 'ඉඟිය',
    showSolution: 'විසඳුම',
    puzzleSolved: 'ප්‍රහේලිකාව විසඳන ලදී!',
    puzzleFailed: 'වැරදි චලනයක් — නැවත උත්සාහ කරන්න.',
    findBestMoveFor: 'චලනය:',
    beginner: 'ආරම්භක',
    intermediate: 'මධ්‍යම',
    advanced: 'උසස්',
    grandmaster: 'ග්‍රෑන්ඩ්මාස්ටර්',
    solved: 'විසඳන ලදී',
    unsolved: 'නොවිසඳූ',
    playComputer: 'පරිගණකය සමඟ',
    playComputerDesc: 'මට්ටම් හතරකින් යුත් එන්ජිමට එරෙහිව තරඟ කරන්න.',
    playLocal: 'දෙදෙනෙකු (Local)',
    playLocalDesc: 'එකම උපාංගයක දෙදෙනෙකු අතර ස්වයංක්‍රීය පුවරු හැරවීමක් සමඟ.',
    playOnline: 'ඔන්ලයින් තරඟ',
    playOnlineDesc: 'සැබෑ matchmaking, පුද්ගලික කාමර සහ සජීවී ඔරලෝසු.',
    selectDifficulty: 'අපහසුතා මට්ටම',
    easy: 'පහසු',
    medium: 'මධ්‍යම',
    hard: 'අපහසු',
    expert: 'විශේෂඥ',
    selectSide: 'ක්‍රීඩා කරන පැත්ත',
    white: 'සුදු',
    black: 'කළු',
    random: 'අහඹු',
    timeControl: 'කාල සීමාව',
    unlimited: 'සීමා රහිත',
    min: 'මිනි.',
    startMatch: 'තරඟය අරඹන්න',
    resumeSaved: 'සුරැකි තරඟයක් නැවත ඇරඹිය හැක',
    resume: 'ඉදිරියට',
    undo: 'ආපසු',
    restart: 'නැවත අරඹන්න',
    resign: 'පරාජය බාරගන්න',
    draw: 'සම කරන්න',
    flip: 'හරවන්න',
    hint: 'ඉඟිය',
    save: 'සුරකින්න',
    saved: 'සුරැකිණි',
    newGame: 'නව තරඟය',
    rematch: 'නැවත තරඟයක්',
    analyzeGame: 'තරඟ විශ්ලේෂණය',
    backToLobby: 'ආපසු',
    yourTurn: 'ඔබේ වාරය',
    opponentTurn: 'ප්‍රතිවාදියාගේ වාරය',
    thinking: 'එන්ජිම සිතමින්...',
    check: 'චෙක්!',
    checkmate: 'චෙක්මේට්!',
    stalemate: 'ස්ටේල්මේට්',
    drawResult: 'සමයි',
    resignation: 'ඉවත්වීම',
    timeout: 'කාලය අවසන්',
    agreement: 'එකඟතාවයෙන්',
    repetition: 'තුන්වරක් නැවතීම',
    insufficientMaterial: 'ඉත්තන් ප්‍රමාණවත් නැත',
    fiftyMove: '50-චලන නීතිය',
    illegalMoves: 'නීති විරෝධී චලන 2',
    whiteWins: 'සුදු ජය ගනී',
    blackWins: 'කළු ජය ගනී',
    youWon: 'ජයග්‍රහණය!',
    youLost: 'පරාජය',
    promotionTitle: 'පෝන් උසස් කරන්න',
    moves: 'චලන',
    noMovesYet: 'චලන සටහන් කිරීමට ඉත්තෙකු චලනය කරන්න.',
    evalLabel: 'ඇගයීම',
    offerDraw: 'සම කිරීමට යෝජනා කරන්න',
    drawOffered: 'ප්‍රතිවාදියා සම කිරීමට යෝජනා කළා',
    accept: 'පිළිගන්න',
    decline: 'ප්‍රතික්ෂේප',
    requestUndo: 'ආපසු ඉල්ලන්න',
    undoRequested: 'ප්‍රතිවාදියා චලනයක් ආපසු ඉල්ලයි',
    rematchRequested: 'ප්‍රතිවාදියා නැවත තරඟයක් ඉල්ලයි',
    waitingRematch: 'ප්‍රතිවාදියා එනතුරු...',
    onlineArena: 'ඔන්ලයින් පිටිය',
    onlineSubtitle: 'සජීවී ඔරලෝසු සහ ශ්‍රේණිගත තරඟ සමඟ ඔන්ලයින් ක්‍රීඩා කරන්න.',
    findMatch: 'තරඟයක් සොයන්න',
    searching: 'ප්‍රතිවාදියෙකු සොයමින්...',
    cancelSearch: 'අවලංගු කරන්න',
    createRoom: 'කාමරයක් සාදන්න',
    privateRoom: 'පුද්ගලික',
    publicRoom: 'පොදු',
    joinRoom: 'කාමරයට එක්වන්න',
    roomCodePlaceholder: 'කේතය ඇතුලත් කරන්න',
    copyCode: 'පිටපත් කරන්න',
    copied: 'පිටපත් විය',
    waitingOpponent: 'මෙම කේතය ප්‍රතිවාදියාට යවන්න',
    openRooms: 'විවෘත කාමර',
    noOpenRooms: 'දැනට විවෘත කාමර නොමැත. නව කාමරයක් සාදන්න.',
    join: 'එක්වන්න',
    leaveRoom: 'පිටවන්න',
    connected: 'සම්බන්ධයි',
    connecting: 'සම්බන්ධ වෙමින්...',
    reconnecting: 'නැවත සම්බන්ධ වෙමින්...',
    sendMessage: 'යවන්න',
    chatPlaceholder: 'කෙටි පණිවිඩයක් ලියන්න...',
    gameHistory: 'තරඟ ඉතිහාසය',
    historySubtitle: 'සුරැකි තරඟ නැවත අරඹන්න හෝ විශ්ලේෂණ මැදිරියේ පරීක්ෂා කරන්න.',
    noSavedGames: 'තවම සුරැකි තරඟ නොමැත.',
    playToSave: 'විශ්ලේෂණය සහ ඇගයීම් ප්‍රස්තාර බැලීමට තරඟයක් සුරකින්න.',
    reviewAnalyze: 'විශ්ලේෂණය',
    delete: 'මකන්න',
    inProgress: 'ක්‍රියාත්මකයි',
    completed: 'අවසන්',
    analysisTitle: 'තරඟයෙන් පසු විශ්ලේෂණය',
    analyzing: 'විශ්ලේෂණය කරමින්',
    runAnalysis: 'සම්පූර්ණ විශ්ලේෂණය',
    reAnalyze: 'නැවත විශ්ලේෂණය',
    accuracy: 'නිරවද්‍යතාවය',
    bestMove: 'හොඳම චලනය',
    evalGraph: 'ඇගයීම් ප්‍රස්තාරය',
    keyMoments: 'වැදගත් අවස්ථා',
    classification: 'චලන වර්ගීකරණය',
    book: 'පොතේ චලනය',
    brilliant: 'විශිෂ්ටයි',
    great: 'අගනා චලනය',
    best: 'හොඳම',
    good: 'හොඳයි',
    inaccuracy: 'සුළු දෝෂය',
    mistake: 'වැරැද්ද',
    blunder: 'බරපතල වරද',
    showBestArrow: 'හොඳම චලන ඊතලය',
    analysisDepth: 'ගැඹුර',
    cpLossLabel: 'අලාභය',
    autoPlay: 'ධාවනය',
    pause: 'නවතන්න',
    exportPgn: 'PGN බාගන්න',
    leaderboardTitle: 'ශ්‍රේණිගත කිරීම',
    leaderboardSubtitle: 'සම්පූර්ණ කළ ඔන්ලයින් සහ එන්ජින් තරඟ වලින් ලැබුණු ලකුණු.',
    rank: 'ස්ථානය',
    player: 'ක්‍රීඩකයා',
    rating: 'ශ්‍රේණිය',
    record: 'ජ / ප / ස',
    winRate: 'ජය %',
    computerEngines: 'එන්ජින් මට්ටම්',
    onlinePlayers: 'ක්‍රීඩකයන්',
    noPlayersYet: 'ලැයිස්තුවේ ඉහළට යාමට තරඟයක් ක්‍රීඩා කරන්න.',
    profileTitle: 'ගිණුම සහ සැකසුම්',
    playerName: 'නම',
    country: 'රටේ කේතය',
    saveProfile: 'සුරකින්න',
    profileSaved: 'ගිණුම යාවත්කාලීන විය',
    wins: 'ජයග්‍රහණ',
    losses: 'පරාජයන්',
    draws: 'සම තරඟ',
    streak: 'අඛණ්ඩ ජය',
    gamesPlayed: 'තරඟ',
    settings: 'සැකසුම්',
    boardTheme: 'පුවරු තේමාව',
    language: 'භාෂාව',
    soundEffects: 'ශබ්ද ප්‍රයෝග',
    coordinates: 'ඛණ්ඩාංක',
    legalMoveHints: 'නීත්‍යානුකූල චලන',
    autoFlip: 'ස්වයං හැරවීම (2P)',
    showEvalBar: 'ඇගයීම් තීරුව',
    apkGuideTitle: 'Android APK නිර්මාණය',
    apkGuideSubtitle: 'PWA ලෙස ස්ථාපනය කරන්න හෝ Capacitor සමඟ APK ලබාගන්න.',
    close: 'වසන්න',
    confirmResign: 'මෙම තරඟයෙන් ඉවත් වන්නද?',
    confirmRestart: 'නව තරඟයක් අරඹන්නද?',
    cancel: 'අවලංගු',
  },
};

export function formatResultReason(reason: string | undefined | null, t: Translations): string {
  switch (reason) {
    case 'checkmate': return t.checkmate;
    case 'stalemate': return t.stalemate;
    case 'resignation': return t.resignation;
    case 'timeout': return t.timeout;
    case 'agreement': return t.agreement;
    case 'repetition': return t.repetition;
    case 'insufficient_material': return t.insufficientMaterial;
    case 'fifty_move': return t.fiftyMove;
    case 'illegal_moves': return t.illegalMoves;
    default: return reason ?? t.completed;
  }
}
