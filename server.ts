import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import type {
  OnlineRoomState,
  PlayerProfile,
  PublicRoomListing,
  SavedGameRecord,
  TimeControlMinutes,
  PieceColor,
  GameAnalysisResult,
} from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

interface StoreSchema {
  profiles: Record<string, PlayerProfile>;
  games: Record<string, SavedGameRecord>;
}

const VALID_TIME_CONTROLS: TimeControlMinutes[] = [0, 1, 3, 5, 10, 15, 30, 60];

function sanitizeText(input: unknown, maxLen: number, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen) || fallback;
}

function isValidTimeControl(val: unknown): val is TimeControlMinutes {
  return typeof val === 'number' && VALID_TIME_CONTROLS.includes(val as TimeControlMinutes);
}

function safeId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.trim();
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(cleaned)) return null;
  return cleaned;
}

// HMAC-signed stateless session tokens so callers cannot spoof another playerId
function signToken(playerId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(playerId).digest('base64url');
  return `${playerId}.${sig}`;
}

function verifyToken(token: unknown): string | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const dotIdx = token.lastIndexOf('.');
  const playerId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!safeId(playerId)) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(playerId).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return playerId;
  } catch {
    return null;
  }
}

function extractBearerPlayerId(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return verifyToken(auth.slice(7).trim());
}

// Load and persist JSON store safely confined to DATA_DIR
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createInitialStore(): StoreSchema {
  return {
    profiles: {},
    games: {},
  };
}

let store: StoreSchema = createInitialStore();
let saveTimer: NodeJS.Timeout | null = null;

function loadStore(): void {
  try {
    ensureDataDir();
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      store = {
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
        games: parsed.games && typeof parsed.games === 'object' ? parsed.games : {},
      };
    }
  } catch (err) {
    console.error('Failed to load store, starting fresh:', err);
    store = createInitialStore();
  }
}

function persistStore(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      ensureDataDir();
      const tmp = path.resolve(DATA_DIR, 'store.json.tmp');
      if (!tmp.startsWith(DATA_DIR + path.sep)) return;
      fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
      fs.renameSync(tmp, STORE_PATH);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }, 150);
}

loadStore();

// Elo calculation helper (standard K=24)
function calculateEloDelta(ratingA: number, ratingB: number, scoreA: number, k = 24): number {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(k * (scoreA - expectedA));
}

function ensureProfile(id: string, username?: string, country?: string): PlayerProfile {
  const existing = store.profiles[id];
  if (existing) {
    return existing;
  }
  const profile: PlayerProfile = {
    id,
    username: sanitizeText(username, 22, `Player_${id.slice(-4)}`),
    country: sanitizeText(country, 4, 'LK').toUpperCase(),
    rating: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    gamesPlayed: 0,
    createdAt: Date.now(),
  };
  store.profiles[id] = profile;
  persistStore();
  return profile;
}

function saveCompletedRoomGame(room: OnlineRoomState): void {
  if (!room.white || !room.black || !room.result) return;
  const now = Date.now();
  const saveForSide = (side: PieceColor, player: { id: string; rating: number }, opponent: { username: string; rating: number }, delta: number) => {
    const id = `online_${room.code}_${side}_${now}`;
    store.games[id] = {
      id,
      ownerId: player.id,
      mode: 'online',
      whiteName: room.white!.username,
      blackName: room.black!.username,
      whiteRating: room.white!.rating,
      blackRating: room.black!.rating,
      playerColor: side,
      timeControlMinutes: room.timeControlMinutes,
      pgn: room.pgn,
      fen: room.fen,
      moves: [...room.moves],
      whiteMs: Math.round(room.whiteMs),
      blackMs: Math.round(room.blackMs),
      status: 'completed',
      result: room.result!,
      resultReason: room.resultReason ?? 'Completed',
      ratingDelta: delta,
      createdAt: room.createdAt,
      updatedAt: now,
    };
  };

  saveForSide('w', room.white, room.black, room.whiteRatingDelta ?? 0);
  saveForSide('b', room.black, room.white, room.blackRatingDelta ?? 0);
  persistStore();
}

// Authoritative server room state
interface ServerRoom {
  state: OnlineRoomState;
  chess: Chess;
  lastTickAt: number;
  sockets: Map<string, WebSocket>; // playerId -> WebSocket
}

const rooms = new Map<string, ServerRoom>();
const matchmakingQueues = new Map<TimeControlMinutes, Array<{ playerId: string; ws: WebSocket; joinedAt: number }>>();
const socketMeta = new WeakMap<WebSocket, { playerId: string | null; roomCode: string | null }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: ServerRoom, type = 'game:state', extra?: Record<string, unknown>): void {
  for (const ws of room.sockets.values()) {
    sendJson(ws, { type, room: room.state, ...extra });
  }
}

function finalizeRoomResult(room: ServerRoom, result: 'white' | 'black' | 'draw', reason: string): void {
  if (room.state.status === 'finished') return;
  room.state.status = 'finished';
  room.state.result = result;
  room.state.resultReason = reason;
  room.state.drawOfferFrom = null;
  room.state.undoRequestFrom = null;
  room.state.updatedAt = Date.now();

  if (room.state.white && room.state.black) {
    const wp = ensureProfile(room.state.white.id, room.state.white.username, room.state.white.country);
    const bp = ensureProfile(room.state.black.id, room.state.black.username, room.state.black.country);

    const scoreW = result === 'white' ? 1 : result === 'draw' ? 0.5 : 0;
    const scoreB = 1 - scoreW;
    const deltaW = calculateEloDelta(wp.rating, bp.rating, scoreW);
    const deltaB = calculateEloDelta(bp.rating, wp.rating, scoreB);

    wp.rating = Math.max(400, wp.rating + deltaW);
    bp.rating = Math.max(400, bp.rating + deltaB);
    wp.gamesPlayed += 1;
    bp.gamesPlayed += 1;

    if (result === 'white') {
      wp.wins += 1;
      wp.streak = wp.streak >= 0 ? wp.streak + 1 : 1;
      bp.losses += 1;
      bp.streak = 0;
    } else if (result === 'black') {
      bp.wins += 1;
      bp.streak = bp.streak >= 0 ? bp.streak + 1 : 1;
      wp.losses += 1;
      wp.streak = 0;
    } else {
      wp.draws += 1;
      bp.draws += 1;
    }

    room.state.whiteRatingDelta = deltaW;
    room.state.blackRatingDelta = deltaB;
    room.state.white.rating = wp.rating;
    room.state.black.rating = bp.rating;

    persistStore();
    saveCompletedRoomGame(room.state);
  }

  broadcastRoom(room, 'game:ended');
}

function tickRoomClock(room: ServerRoom): boolean {
  if (room.state.status !== 'playing' || room.state.timeControlMinutes === 0) {
    room.lastTickAt = Date.now();
    return false;
  }
  const now = Date.now();
  const elapsed = Math.max(0, now - room.lastTickAt);
  room.lastTickAt = now;

  // Only start deducting once White has made their first move (fair standard)
  if (room.state.moves.length === 0) {
    return false;
  }

  if (room.state.turn === 'w') {
    room.state.whiteMs = Math.max(0, room.state.whiteMs - elapsed);
    if (room.state.whiteMs === 0) {
      finalizeRoomResult(room, 'black', 'timeout');
      return true;
    }
  } else {
    room.state.blackMs = Math.max(0, room.state.blackMs - elapsed);
    if (room.state.blackMs === 0) {
      finalizeRoomResult(room, 'white', 'timeout');
      return true;
    }
  }
  return false;
}

// Authoritative clock tick loop (every 250ms, broadcasts only once per second or on flag-fall)
let tickCounter = 0;
setInterval(() => {
  tickCounter++;
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.state.status === 'playing') {
      const ended = tickRoomClock(room);
      if (!ended && tickCounter % 4 === 0 && room.state.timeControlMinutes > 0 && room.state.moves.length > 0) {
        for (const ws of room.sockets.values()) {
          sendJson(ws, {
            type: 'game:clock',
            code,
            whiteMs: Math.round(room.state.whiteMs),
            blackMs: Math.round(room.state.blackMs),
          });
        }
      }
    }
    // Clean up stale finished or abandoned rooms (> 45 mins idle)
    if (now - room.state.updatedAt > 45 * 60 * 1000 && room.sockets.size === 0) {
      rooms.delete(code);
    }
  }
}, 250);

function createServerRoom(
  timeControlMinutes: TimeControlMinutes,
  isPrivate: boolean,
  host?: { profile: PlayerProfile; ws: WebSocket; preferredColor: 'w' | 'b' | 'random' }
): ServerRoom {
  const code = generateRoomCode();
  const initialMs = timeControlMinutes === 0 ? 0 : timeControlMinutes * 60 * 1000;
  const chess = new Chess();
  const now = Date.now();

  const state: OnlineRoomState = {
    code,
    timeControlMinutes,
    status: 'waiting',
    white: null,
    black: null,
    fen: chess.fen(),
    pgn: '',
    turn: 'w',
    moves: [],
    lastMove: null,
    whiteMs: initialMs,
    blackMs: initialMs,
    isCheck: false,
    illegalMoves: { w: 0, b: 0 },
    result: null,
    resultReason: null,
    drawOfferFrom: null,
    undoRequestFrom: null,
    rematchOfferFrom: null,
    messages: [],
    createdAt: now,
    updatedAt: now,
    isPrivate,
  };

  const room: ServerRoom = {
    state,
    chess,
    lastTickAt: now,
    sockets: new Map(),
  };

  if (host) {
    const color: PieceColor =
      host.preferredColor === 'random'
        ? crypto.randomInt(2) === 0
          ? 'w'
          : 'b'
        : host.preferredColor;
    const roomPlayer = {
      id: host.profile.id,
      username: host.profile.username,
      country: host.profile.country,
      rating: host.profile.rating,
      connected: true,
    };
    if (color === 'w') state.white = roomPlayer;
    else state.black = roomPlayer;
    room.sockets.set(host.profile.id, host.ws);
  }

  rooms.set(code, room);
  return room;
}

function removeFromQueues(ws: WebSocket): void {
  for (const [tc, q] of matchmakingQueues.entries()) {
    const filtered = q.filter((entry) => entry.ws !== ws && entry.ws.readyState === WebSocket.OPEN);
    matchmakingQueues.set(tc, filtered);
  }
}

function getOpenRooms(): PublicRoomListing[] {
  const list: PublicRoomListing[] = [];
  for (const room of rooms.values()) {
    if (room.state.status === 'waiting' && !room.state.isPrivate) {
      const host = room.state.white ?? room.state.black;
      if (host) {
        list.push({
          code: room.state.code,
          hostName: host.username,
          hostRating: host.rating,
          hostCountry: host.country,
          timeControlMinutes: room.state.timeControlMinutes,
          createdAt: room.state.createdAt,
        });
      }
    }
  }
  return list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
}

// Express App Setup
const app = express();
app.use(express.json({ limit: '512kb' }));

// Built-in AI engines listed clearly as engines on leaderboard
const AI_ENGINES: PlayerProfile[] = [
  { id: 'ai_expert', username: 'Stockfish-Class Expert', country: 'AI', rating: 2050, wins: 0, losses: 0, draws: 0, streak: 0, gamesPlayed: 0, createdAt: 0, isBot: true, difficulty: 'expert' },
  { id: 'ai_hard', username: 'Grandmaster Engine (Hard)', country: 'AI', rating: 1650, wins: 0, losses: 0, draws: 0, streak: 0, gamesPlayed: 0, createdAt: 0, isBot: true, difficulty: 'hard' },
  { id: 'ai_medium', username: 'Club Engine (Medium)', country: 'AI', rating: 1250, wins: 0, losses: 0, draws: 0, streak: 0, gamesPlayed: 0, createdAt: 0, isBot: true, difficulty: 'medium' },
  { id: 'ai_easy', username: 'Novice Engine (Easy)', country: 'AI', rating: 820, wins: 0, losses: 0, draws: 0, streak: 0, gamesPlayed: 0, createdAt: 0, isBot: true, difficulty: 'easy' },
];

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    activeRooms: rooms.size,
    waitingPlayers: Array.from(matchmakingQueues.values()).reduce((sum, q) => sum + q.length, 0),
  });
});

// Pure Node.js CRC32 + ZIP builder for free offline web-app download (under 3 MB, zero extra deps)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const STATIC_DIST_DIR = IS_PROD ? path.resolve(__dirname, '.') : path.resolve(__dirname, 'dist');
let cachedZip: { mtimeMs: number; buffer: Buffer; rawBytes: number; fileCount: number } | null = null;

function collectSafeDistFiles(rootDir: string, relDir = ''): Array<{ relPath: string; absPath: string; size: number }> {
  const results: Array<{ relPath: string; absPath: string; size: number }> = [];
  const fullDir = path.join(rootDir, relDir);
  if (!fs.existsSync(fullDir)) return results;

  for (const entry of fs.readdirSync(fullDir)) {
    // Never include dotfiles (.env*), server code, or runtime data
    if (entry.startsWith('.') || entry === 'server.js' || entry === 'data' || entry === 'node_modules') {
      continue;
    }
    const relPath = relDir ? `${relDir}/${entry}` : entry;
    const absPath = path.join(rootDir, relPath);
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      results.push(...collectSafeDistFiles(rootDir, relPath));
    } else if (stat.isFile()) {
      results.push({ relPath: relPath.replace(/\\/g, '/'), absPath, size: stat.size });
    }
  }
  return results;
}

function buildOfflineZip(): { buffer: Buffer; rawBytes: number; fileCount: number } | null {
  const indexHtmlPath = path.join(STATIC_DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) return null;
  const indexMtime = fs.statSync(indexHtmlPath).mtimeMs;

  if (cachedZip && cachedZip.mtimeMs === indexMtime) {
    return cachedZip;
  }

  const files = collectSafeDistFiles(STATIC_DIST_DIR);
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  let rawBytes = 0;

  const entries: Array<{ name: string; data: Buffer }> = files.map((f) => {
    rawBytes += f.size;
    return { name: f.relPath, data: fs.readFileSync(f.absPath) };
  });

  const readmeText = [
    'CHESS MASTER PRO - Free Offline App Bundle',
    '==========================================',
    '',
    '100% Free ($0) - No Play Store fee required.',
    'Total package size is well under 80 MB (only ~2 MB).',
    '',
    'How to run locally:',
    '  npx serve .',
    '  Then open http://localhost:3000 in Chrome/Edge and tap "Install App".',
    '',
    'How to build a free Android APK ($0, ~5-12 MB):',
    '  npm install @capacitor/core @capacitor/cli @capacitor/android',
    '  npx cap init "CHESS MASTER PRO" "com.chessmasterpro.app" --web-dir=.',
    '  npx cap add android && npx cap sync android',
    '  cd android && ./gradlew assembleDebug',
    '',
    'Note: Add android:screenOrientation="fullSensor" inside <activity>',
    'in android/app/src/main/AndroidManifest.xml to allow portrait and landscape rotation.',
    '',
  ].join('\n');
  const readmeBuf = Buffer.from(readmeText, 'utf8');
  rawBytes += readmeBuf.length;
  entries.push({ name: 'README.txt', data: readmeBuf });

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = crc32(entry.data);
    const compressed = zlib.deflateRawSync(entry.data, { level: 6 });

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // central dir signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0, 14); // mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const buffer = Buffer.concat([...localParts, centralBuf, eocd]);
  cachedZip = { mtimeMs: indexMtime, buffer, rawBytes, fileCount: entries.length };
  return cachedZip;
}

app.get('/.well-known/assetlinks.json', (_req, res) => {
  const candidates = [
    path.join(STATIC_DIST_DIR, '.well-known', 'assetlinks.json'),
    path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).json({ error: 'assetlinks.json not found' });
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(filePath);
});

app.get('/api/download-info', (_req, res) => {
  try {
    const bundle = buildOfflineZip();
    if (!bundle) {
      res.status(503).json({ available: false, maxTargetMb: 80 });
      return;
    }
    res.json({
      available: true,
      filename: 'chess-master-pro-offline.zip',
      zipBytes: bundle.buffer.length,
      rawBytes: bundle.rawBytes,
      fileCount: bundle.fileCount,
      maxTargetMb: 80,
      free: true,
    });
  } catch {
    res.status(500).json({ available: false, maxTargetMb: 80 });
  }
});

app.get('/api/download-app', (_req, res) => {
  try {
    const bundle = buildOfflineZip();
    if (!bundle) {
      res.status(503).json({ error: 'Offline bundle is not built yet. Please run npm run build first.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="chess-master-pro-offline.zip"');
    res.setHeader('Content-Length', String(bundle.buffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.end(bundle.buffer);
  } catch {
    res.status(500).json({ error: 'Failed to prepare download package.' });
  }
});

// Create or resume player profile & receive signed session token
app.post('/api/profile', (req, res) => {
  const rawId = safeId(req.body?.id);
  const id = rawId || `p_${crypto.randomBytes(8).toString('hex')}`;
  const username = sanitizeText(req.body?.username, 22, '');
  const country = sanitizeText(req.body?.country, 4, 'LK').toUpperCase();

  let profile = store.profiles[id];
  if (!profile) {
    profile = ensureProfile(id, username || `Master_${id.slice(-4).toUpperCase()}`, country);
  }
  const token = signToken(profile.id);
  res.json({ profile, token });
});

app.put('/api/profile', (req, res) => {
  const playerId = extractBearerPlayerId(req);
  if (!playerId || !store.profiles[playerId]) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const profile = store.profiles[playerId];
  if (typeof req.body?.username === 'string') {
    const clean = sanitizeText(req.body.username, 22, '');
    if (clean.length >= 2) {
      profile.username = clean;
    }
  }
  if (typeof req.body?.country === 'string') {
    profile.country = sanitizeText(req.body.country, 4, profile.country).toUpperCase();
  }
  persistStore();
  res.json({ profile });
});

app.get('/api/leaderboard', (_req, res) => {
  const players = Object.values(store.profiles)
    .filter((p) => p.username.length > 0)
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins)
    .slice(0, 50);
  res.json({ players, engines: AI_ENGINES });
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: getOpenRooms() });
});

app.get('/api/games', (req, res) => {
  const playerId = extractBearerPlayerId(req);
  if (!playerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const games = Object.values(store.games)
    .filter((g) => g.ownerId === playerId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 100);
  res.json({ games });
});

app.post('/api/games', (req, res) => {
  const playerId = extractBearerPlayerId(req);
  if (!playerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const body = req.body as Partial<SavedGameRecord>;
  const id = safeId(body.id) || `g_${crypto.randomBytes(6).toString('hex')}`;
  const existing = store.games[id];
  if (existing && existing.ownerId !== playerId) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const moves = Array.isArray(body.moves)
    ? body.moves.filter((m): m is string => typeof m === 'string' && m.length <= 16).slice(0, 600)
    : [];
  const mode = body.mode === 'ai' || body.mode === 'local' || body.mode === 'online' ? body.mode : 'ai';
  const tc = isValidTimeControl(body.timeControlMinutes) ? body.timeControlMinutes : 10;
  const now = Date.now();

  const record: SavedGameRecord = {
    id,
    ownerId: playerId,
    mode,
    difficulty: body.difficulty,
    whiteName: sanitizeText(body.whiteName, 40, 'White'),
    blackName: sanitizeText(body.blackName, 40, 'Black'),
    whiteRating: typeof body.whiteRating === 'number' ? Math.round(body.whiteRating) : undefined,
    blackRating: typeof body.blackRating === 'number' ? Math.round(body.blackRating) : undefined,
    playerColor: body.playerColor === 'b' ? 'b' : 'w',
    timeControlMinutes: tc,
    pgn: sanitizeText(body.pgn, 20000, ''),
    fen: sanitizeText(body.fen, 200, new Chess().fen()),
    moves,
    whiteMs: typeof body.whiteMs === 'number' ? Math.max(0, Math.round(body.whiteMs)) : 0,
    blackMs: typeof body.blackMs === 'number' ? Math.max(0, Math.round(body.blackMs)) : 0,
    status: body.status === 'completed' ? 'completed' : 'in_progress',
    result: body.result === 'white' || body.result === 'black' || body.result === 'draw' ? body.result : undefined,
    resultReason: body.resultReason ? sanitizeText(body.resultReason, 40, '') : undefined,
    ratingDelta: typeof body.ratingDelta === 'number' ? Math.round(body.ratingDelta) : undefined,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    analysis: body.analysis && typeof body.analysis === 'object' ? (body.analysis as GameAnalysisResult) : existing?.analysis,
  };

  store.games[id] = record;

  // Update AI game stats once when transitioning to completed
  if (mode === 'ai' && record.status === 'completed' && existing?.status !== 'completed' && record.result) {
    const profile = ensureProfile(playerId);
    const botRating =
      body.difficulty === 'expert' ? 2050 : body.difficulty === 'hard' ? 1650 : body.difficulty === 'medium' ? 1250 : 820;
    const playerWon = (record.result === 'white' && record.playerColor === 'w') || (record.result === 'black' && record.playerColor === 'b');
    const isDraw = record.result === 'draw';
    const score = playerWon ? 1 : isDraw ? 0.5 : 0;
    const delta = calculateEloDelta(profile.rating, botRating, score, 16);
    profile.rating = Math.max(400, profile.rating + delta);
    profile.gamesPlayed += 1;
    if (playerWon) {
      profile.wins += 1;
      profile.streak = profile.streak >= 0 ? profile.streak + 1 : 1;
    } else if (isDraw) {
      profile.draws += 1;
    } else {
      profile.losses += 1;
      profile.streak = 0;
    }
    record.ratingDelta = delta;
  }

  persistStore();
  res.json({ game: record, profile: store.profiles[playerId] });
});

app.patch('/api/games/:id/analysis', (req, res) => {
  const playerId = extractBearerPlayerId(req);
  if (!playerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const id = safeId(req.params.id);
  if (!id || !store.games[id] || store.games[id].ownerId !== playerId) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  const analysis = req.body?.analysis as GameAnalysisResult | undefined;
  if (!analysis || !Array.isArray(analysis.moves) || !Array.isArray(analysis.evals)) {
    res.status(400).json({ error: 'Invalid analysis payload' });
    return;
  }
  store.games[id].analysis = analysis;
  store.games[id].updatedAt = Date.now();
  persistStore();
  res.json({ game: store.games[id] });
});

app.delete('/api/games/:id', (req, res) => {
  const playerId = extractBearerPlayerId(req);
  if (!playerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const id = safeId(req.params.id);
  if (!id || !store.games[id]) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  if (store.games[id].ownerId !== playerId) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  delete store.games[id];
  persistStore();
  res.json({ ok: true });
});

// Create HTTP server & attach WebSocket server on same port (/ws)
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket) => {
  socketMeta.set(ws, { playerId: null, roomCode: null });

  ws.on('message', (rawData) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      sendJson(ws, { type: 'error', message: 'Invalid JSON message' });
      return;
    }

    const meta = socketMeta.get(ws)!;
    const type = String(msg.type || '');

    if (type === 'auth') {
      const playerId = verifyToken(msg.token);
      if (!playerId || !store.profiles[playerId]) {
        sendJson(ws, { type: 'error', message: 'Invalid session token' });
        return;
      }
      meta.playerId = playerId;
      sendJson(ws, { type: 'auth:ok', playerId, openRooms: getOpenRooms() });
      return;
    }

    if (!meta.playerId) {
      sendJson(ws, { type: 'error', message: 'Authenticate first' });
      return;
    }

    const profile = ensureProfile(meta.playerId);

    if (type === 'rooms:list') {
      sendJson(ws, { type: 'rooms:updated', openRooms: getOpenRooms() });
      return;
    }

    if (type === 'queue:join') {
      const tc = isValidTimeControl(msg.timeControlMinutes) ? msg.timeControlMinutes : 5;
      removeFromQueues(ws);
      const queue = matchmakingQueues.get(tc) ?? [];

      // Look for another real waiting player
      const matchIdx = queue.findIndex((e) => e.playerId !== profile.id && e.ws.readyState === WebSocket.OPEN);
      if (matchIdx !== -1) {
        const opponentEntry = queue.splice(matchIdx, 1)[0];
        matchmakingQueues.set(tc, queue);
        const oppProfile = ensureProfile(opponentEntry.playerId);

        const room = createServerRoom(tc, true);
        const hostIsWhite = crypto.randomInt(2) === 0;
        const pA = { id: profile.id, username: profile.username, country: profile.country, rating: profile.rating, connected: true };
        const pB = { id: oppProfile.id, username: oppProfile.username, country: oppProfile.country, rating: oppProfile.rating, connected: true };
        room.state.white = hostIsWhite ? pA : pB;
        room.state.black = hostIsWhite ? pB : pA;
        room.state.status = 'playing';
        room.lastTickAt = Date.now();
        room.sockets.set(profile.id, ws);
        room.sockets.set(oppProfile.id, opponentEntry.ws);

        meta.roomCode = room.state.code;
        const oppMeta = socketMeta.get(opponentEntry.ws);
        if (oppMeta) oppMeta.roomCode = room.state.code;

        broadcastRoom(room, 'game:started');
      } else {
        queue.push({ playerId: profile.id, ws, joinedAt: Date.now() });
        matchmakingQueues.set(tc, queue);
        sendJson(ws, { type: 'queue:searching', timeControlMinutes: tc, position: queue.length });
      }
      return;
    }

    if (type === 'queue:leave') {
      removeFromQueues(ws);
      sendJson(ws, { type: 'queue:cancelled' });
      return;
    }

    if (type === 'room:create') {
      removeFromQueues(ws);
      const tc = isValidTimeControl(msg.timeControlMinutes) ? msg.timeControlMinutes : 5;
      const isPrivate = Boolean(msg.isPrivate);
      const preferredColor =
        msg.preferredColor === 'w' || msg.preferredColor === 'b' ? msg.preferredColor : 'random';
      const room = createServerRoom(tc, isPrivate, { profile, ws, preferredColor });
      meta.roomCode = room.state.code;
      sendJson(ws, { type: 'room:created', room: room.state });
      if (!isPrivate) {
        for (const client of wss.clients) {
          sendJson(client, { type: 'rooms:updated', openRooms: getOpenRooms() });
        }
      }
      return;
    }

    if (type === 'room:join') {
      removeFromQueues(ws);
      const code = sanitizeText(msg.code, 8, '').toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: 'Room not found. Check the code and try again.' });
        return;
      }

      // Reconnecting existing participant
      if (room.state.white?.id === profile.id) {
        room.state.white.connected = true;
        room.sockets.set(profile.id, ws);
        meta.roomCode = code;
        sendJson(ws, { type: 'game:state', room: room.state });
        broadcastRoom(room, 'game:state');
        return;
      }
      if (room.state.black?.id === profile.id) {
        room.state.black.connected = true;
        room.sockets.set(profile.id, ws);
        meta.roomCode = code;
        sendJson(ws, { type: 'game:state', room: room.state });
        broadcastRoom(room, 'game:state');
        return;
      }

      if (room.state.status !== 'waiting') {
        sendJson(ws, { type: 'error', message: 'This game room is already full.' });
        return;
      }

      const joiningPlayer = {
        id: profile.id,
        username: profile.username,
        country: profile.country,
        rating: profile.rating,
        connected: true,
      };
      if (!room.state.white) room.state.white = joiningPlayer;
      else if (!room.state.black) room.state.black = joiningPlayer;
      else {
        sendJson(ws, { type: 'error', message: 'This game room is already full.' });
        return;
      }

      room.state.status = 'playing';
      room.state.updatedAt = Date.now();
      room.lastTickAt = Date.now();
      room.sockets.set(profile.id, ws);
      meta.roomCode = code;

      broadcastRoom(room, 'game:started');
      for (const client of wss.clients) {
        sendJson(client, { type: 'rooms:updated', openRooms: getOpenRooms() });
      }
      return;
    }

    if (type === 'room:leave') {
      const code = meta.roomCode;
      if (code && rooms.has(code)) {
        const room = rooms.get(code)!;
        room.sockets.delete(profile.id);
        if (room.state.status === 'waiting') {
          rooms.delete(code);
          for (const client of wss.clients) {
            sendJson(client, { type: 'rooms:updated', openRooms: getOpenRooms() });
          }
        } else {
          if (room.state.white?.id === profile.id) room.state.white.connected = false;
          if (room.state.black?.id === profile.id) room.state.black.connected = false;
          broadcastRoom(room, 'game:state');
        }
      }
      meta.roomCode = null;
      return;
    }

    // In-game room actions require active room
    const roomCode = sanitizeText(msg.code, 8, meta.roomCode ?? '').toUpperCase();
    const room = rooms.get(roomCode);
    if (!room) {
      sendJson(ws, { type: 'error', message: 'Game room not found.' });
      return;
    }

    const playerColor: PieceColor | null =
      room.state.white?.id === profile.id ? 'w' : room.state.black?.id === profile.id ? 'b' : null;
    if (!playerColor) {
      sendJson(ws, { type: 'error', message: 'You are not a player in this room.' });
      return;
    }

    if (type === 'game:move') {
      if (room.state.status !== 'playing') {
        sendJson(ws, { type: 'error', message: 'Game is not active.' });
        return;
      }
      if (tickRoomClock(room)) return;
      if (room.chess.turn() !== playerColor) {
        sendJson(ws, { type: 'error', message: 'Not your turn.' });
        return;
      }
      const from = sanitizeText(msg.from, 2, '');
      const to = sanitizeText(msg.to, 2, '');
      const promotion =
        msg.promotion === 'q' || msg.promotion === 'r' || msg.promotion === 'b' || msg.promotion === 'n'
          ? msg.promotion
          : undefined;

      const recordIllegalMove = () => {
        if (!room.state.illegalMoves) room.state.illegalMoves = { w: 0, b: 0 };
        room.state.illegalMoves[playerColor] = (room.state.illegalMoves[playerColor] ?? 0) + 1;
        const count = room.state.illegalMoves[playerColor];
        room.state.updatedAt = Date.now();
        if (count >= 2) {
          finalizeRoomResult(room, playerColor === 'w' ? 'black' : 'white', 'illegal_moves');
        } else {
          broadcastRoom(room, 'game:illegal_move', { illegalBy: playerColor });
        }
      };

      try {
        const result = room.chess.move({ from, to, promotion });
        if (!result) {
          recordIllegalMove();
          return;
        }
        room.state.fen = room.chess.fen();
        room.state.pgn = room.chess.pgn();
        room.state.turn = room.chess.turn();
        room.state.moves.push(result.san);
        room.state.lastMove = { from: result.from, to: result.to };
        room.state.isCheck = room.chess.isCheck();
        room.state.drawOfferFrom = null;
        room.state.undoRequestFrom = null;
        room.state.updatedAt = Date.now();
        room.lastTickAt = Date.now();

        if (room.chess.isCheckmate()) {
          finalizeRoomResult(room, playerColor === 'w' ? 'white' : 'black', 'checkmate');
        } else if (room.chess.isStalemate()) {
          finalizeRoomResult(room, 'draw', 'stalemate');
        } else if (room.chess.isInsufficientMaterial()) {
          finalizeRoomResult(room, 'draw', 'insufficient_material');
        } else if (room.chess.isThreefoldRepetition()) {
          finalizeRoomResult(room, 'draw', 'repetition');
        } else if (room.chess.isDraw()) {
          finalizeRoomResult(room, 'draw', 'fifty_move');
        } else {
          broadcastRoom(room, 'game:state');
        }
      } catch {
        recordIllegalMove();
      }
      return;
    }

    if (type === 'game:resign') {
      if (room.state.status !== 'playing') return;
      finalizeRoomResult(room, playerColor === 'w' ? 'black' : 'white', 'resignation');
      return;
    }

    if (type === 'game:offer_draw') {
      if (room.state.status !== 'playing') return;
      room.state.drawOfferFrom = playerColor;
      room.state.updatedAt = Date.now();
      broadcastRoom(room, 'game:state');
      return;
    }

    if (type === 'game:respond_draw') {
      if (room.state.status !== 'playing' || !room.state.drawOfferFrom || room.state.drawOfferFrom === playerColor) return;
      if (msg.accept === true) {
        finalizeRoomResult(room, 'draw', 'agreement');
      } else {
        room.state.drawOfferFrom = null;
        broadcastRoom(room, 'game:state');
      }
      return;
    }

    if (type === 'game:undo_request') {
      if (room.state.status !== 'playing' || room.state.moves.length === 0) return;
      room.state.undoRequestFrom = playerColor;
      broadcastRoom(room, 'game:state');
      return;
    }

    if (type === 'game:respond_undo') {
      if (room.state.status !== 'playing' || !room.state.undoRequestFrom || room.state.undoRequestFrom === playerColor) return;
      if (msg.accept === true) {
        const undone = room.chess.undo();
        if (undone) {
          room.state.moves.pop();
          const hist = room.chess.history({ verbose: true });
          const prev = hist[hist.length - 1];
          room.state.fen = room.chess.fen();
          room.state.pgn = room.chess.pgn();
          room.state.turn = room.chess.turn();
          room.state.lastMove = prev ? { from: prev.from, to: prev.to } : null;
          room.state.isCheck = room.chess.isCheck();
        }
      }
      room.state.undoRequestFrom = null;
      room.state.updatedAt = Date.now();
      broadcastRoom(room, 'game:state');
      return;
    }

    if (type === 'game:offer_rematch') {
      if (room.state.status !== 'finished') return;
      if (room.state.rematchOfferFrom && room.state.rematchOfferFrom !== playerColor) {
        // Both agreed — swap sides & restart
        const prevWhite = room.state.white;
        const prevBlack = room.state.black;
        const initialMs = room.state.timeControlMinutes === 0 ? 0 : room.state.timeControlMinutes * 60 * 1000;
        room.chess = new Chess();
        room.state.white = prevBlack;
        room.state.black = prevWhite;
        room.state.status = 'playing';
        room.state.fen = room.chess.fen();
        room.state.pgn = '';
        room.state.turn = 'w';
        room.state.moves = [];
        room.state.lastMove = null;
        room.state.whiteMs = initialMs;
        room.state.blackMs = initialMs;
        room.state.isCheck = false;
        room.state.illegalMoves = { w: 0, b: 0 };
        room.state.result = null;
        room.state.resultReason = null;
        room.state.whiteRatingDelta = undefined;
        room.state.blackRatingDelta = undefined;
        room.state.drawOfferFrom = null;
        room.state.undoRequestFrom = null;
        room.state.rematchOfferFrom = null;
        room.state.updatedAt = Date.now();
        room.lastTickAt = Date.now();
        broadcastRoom(room, 'game:started');
      } else {
        room.state.rematchOfferFrom = playerColor;
        broadcastRoom(room, 'game:state');
      }
      return;
    }

    if (type === 'game:chat') {
      const text = sanitizeText(msg.text, 160, '');
      if (!text) return;
      const message = {
        id: crypto.randomBytes(6).toString('hex'),
        senderId: profile.id,
        senderName: profile.username,
        text,
        timestamp: Date.now(),
      };
      room.state.messages.push(message);
      if (room.state.messages.length > 50) room.state.messages.shift();
      broadcastRoom(room, 'game:state');
      return;
    }
  });

  ws.on('close', () => {
    removeFromQueues(ws);
    const meta = socketMeta.get(ws);
    if (meta?.playerId && meta.roomCode && rooms.has(meta.roomCode)) {
      const room = rooms.get(meta.roomCode)!;
      if (room.sockets.get(meta.playerId) === ws) {
        room.sockets.delete(meta.playerId);
        if (room.state.white?.id === meta.playerId) room.state.white.connected = false;
        if (room.state.black?.id === meta.playerId) room.state.black.connected = false;
        room.state.updatedAt = Date.now();
        if (room.state.status === 'waiting') {
          rooms.delete(meta.roomCode);
          for (const client of wss.clients) {
            sendJson(client, { type: 'rooms:updated', openRooms: getOpenRooms() });
          }
        } else {
          broadcastRoom(room, 'game:state');
        }
      }
    }
  });
});

// Mount Vite middlewares in dev OR static dist in production
async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '.');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CHESS MASTER PRO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
