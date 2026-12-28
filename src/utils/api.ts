import type { GameAnalysisResult, PlayerProfile, PublicRoomListing, SavedGameRecord } from '../types';

let memorySessionToken: string | null = null;

export function getSessionToken(): string | null {
  return memorySessionToken;
}

export function setSessionToken(token: string | null): void {
  memorySessionToken = token;
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (memorySessionToken) {
    headers.Authorization = `Bearer ${memorySessionToken}`;
  }
  return headers;
}

export async function apiInitProfile(existingId?: string, username?: string, country?: string): Promise<{ profile: PlayerProfile; token: string }> {
  const res = await fetch('/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: existingId, username, country }),
  });
  if (!res.ok) throw new Error('Failed to load profile');
  const data = (await res.json()) as { profile: PlayerProfile; token: string };
  memorySessionToken = data.token;
  return data;
}

export async function apiUpdateProfile(username: string, country: string): Promise<PlayerProfile> {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ username, country }),
  });
  if (!res.ok) throw new Error('Failed to update profile');
  const data = (await res.json()) as { profile: PlayerProfile };
  return data.profile;
}

export async function apiFetchLeaderboard(): Promise<{ players: PlayerProfile[]; engines: PlayerProfile[] }> {
  const res = await fetch('/api/leaderboard');
  if (!res.ok) throw new Error('Failed to load leaderboard');
  return res.json();
}

export async function apiFetchRooms(): Promise<PublicRoomListing[]> {
  const res = await fetch('/api/rooms');
  if (!res.ok) throw new Error('Failed to load rooms');
  const data = (await res.json()) as { rooms: PublicRoomListing[] };
  return data.rooms;
}

export async function apiFetchGames(): Promise<SavedGameRecord[]> {
  const res = await fetch('/api/games', { headers: authHeaders() });
  if (!res.ok) throw new Error('Failed to load saved games');
  const data = (await res.json()) as { games: SavedGameRecord[] };
  return data.games;
}

export async function apiSaveGame(record: Partial<SavedGameRecord>): Promise<{ game: SavedGameRecord; profile?: PlayerProfile }> {
  const res = await fetch('/api/games', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(record),
  });
  if (!res.ok) throw new Error('Failed to save game');
  return res.json();
}

export async function apiSaveAnalysis(gameId: string, analysis: GameAnalysisResult): Promise<SavedGameRecord> {
  const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/analysis`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ analysis }),
  });
  if (!res.ok) throw new Error('Failed to save analysis');
  const data = (await res.json()) as { game: SavedGameRecord };
  return data.game;
}

export async function apiDeleteGame(gameId: string): Promise<void> {
  const res = await fetch(`/api/games/${encodeURIComponent(gameId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete game');
}
