import React, { useState } from 'react';
import { Copy, Check, Globe, Lock, Plus, RefreshCw, Search, Users, Wifi, WifiOff } from 'lucide-react';
import type { Translations } from '../i18n';
import type { OnlineRoomState, PublicRoomListing, TimeControlMinutes } from '../types';

const TIME_CONTROLS: TimeControlMinutes[] = [3, 5, 10, 15, 30, 60];

interface OnlineLobbyProps {
  wsStatus: 'connecting' | 'connected' | 'reconnecting';
  isSearching: boolean;
  searchingTc: TimeControlMinutes | null;
  waitingRoom: OnlineRoomState | null;
  openRooms: PublicRoomListing[];
  error: string | null;
  t: Translations;
  onFindMatch: (tc: TimeControlMinutes) => void;
  onCancelSearch: () => void;
  onCreateRoom: (tc: TimeControlMinutes, isPrivate: boolean, color: 'w' | 'b' | 'random') => void;
  onJoinRoom: (code: string) => void;
  onLeaveWaitingRoom: () => void;
  onRefreshRooms: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  wsStatus,
  isSearching,
  searchingTc,
  waitingRoom,
  openRooms,
  error,
  t,
  onFindMatch,
  onCancelSearch,
  onCreateRoom,
  onJoinRoom,
  onLeaveWaitingRoom,
  onRefreshRooms,
}) => {
  const [selectedTc, setSelectedTc] = useState<TimeControlMinutes>(15);
  const [roomPrivacy, setRoomPrivacy] = useState<'public' | 'private'>('public');
  const [preferredColor, setPreferredColor] = useState<'random' | 'w' | 'b'>('random');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (waitingRoom) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-8 pb-24 lg:pb-12">
        <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-6 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/35">
            <Users className="h-7 w-7 text-[#E8CA68] animate-pulse" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#F5F1E8] mb-1">
            {t.waitingOpponent}
          </h2>
          <p className="text-xs text-[#A8A092] mb-5">
            {waitingRoom.timeControlMinutes === 0 ? t.unlimited : `${waitingRoom.timeControlMinutes} ${t.min}`} · {waitingRoom.isPrivate ? t.privateRoom : t.publicRoom}
          </p>

          <div className="mx-auto mb-5 flex max-w-xs items-center justify-between gap-2 rounded-xl bg-[#09090B] border border-[#D4AF37]/40 px-4 py-3">
            <span className="font-mono-tabular text-2xl font-bold tracking-[0.22em] text-[#E8CA68]">
              {waitingRoom.code}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(waitingRoom.code)}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-[#1D1C22] px-3 text-xs font-medium text-[#F5F1E8] hover:bg-[#2A2832] transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.copied : t.copyCode}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLeaveWaitingRoom}
            className="h-11 rounded-xl bg-[#1E1D24] border border-[#D4AF37]/25 px-6 text-sm font-medium text-[#F5F1E8] hover:bg-[#282630] transition-colors"
          >
            {t.leaveRoom}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8]">
            {t.onlineArena}
          </h1>
          <p className="text-sm text-[#A8A092] mt-1">{t.onlineSubtitle}</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium">
          {wsStatus === 'connected' ? (
            <span className="flex items-center gap-1.5 text-emerald-400">
              <Wifi className="h-3.5 w-3.5" />
              {t.connected}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-amber-400">
              <WifiOff className="h-3.5 w-3.5" />
              {wsStatus === 'connecting' ? t.connecting : t.reconnecting}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-xl bg-red-950/40 border border-red-500/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Matchmaking & Create Room */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Quick Matchmaking */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/25 p-5">
            <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-3">{t.findMatch}</h2>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc}
                  type="button"
                  disabled={isSearching}
                  onClick={() => setSelectedTc(tc)}
                  className={`h-11 rounded-xl font-mono-tabular text-sm font-semibold border transition-colors ${
                    selectedTc === tc
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                      : 'bg-[#19181E] border-transparent text-[#A8A092] hover:text-[#F5F1E8]'
                  }`}
                >
                  {tc}m
                </button>
              ))}
            </div>

            {isSearching ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0D0D10] border border-[#D4AF37]/30 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Search className="h-4 w-4 text-[#E8CA68] animate-pulse" />
                  <div>
                    <p className="text-sm font-medium text-[#F5F1E8]">{t.searching}</p>
                    <p className="text-xs font-mono-tabular text-[#A8A092]">
                      {searchingTc} {t.min}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCancelSearch}
                  className="h-10 rounded-lg bg-[#24232A] px-4 text-xs font-semibold text-[#F5F1E8] hover:bg-[#312F39]"
                >
                  {t.cancelSearch}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={wsStatus !== 'connected'}
                onClick={() => onFindMatch(selectedTc)}
                className="w-full h-12 rounded-xl gold-button text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Search className="h-4 w-4" />
                <span>
                  {t.findMatch} · {selectedTc} {t.min}
                </span>
              </button>
            )}
          </div>

          {/* Create Game Room */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
            <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-3">{t.createRoom}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="flex rounded-xl bg-[#0C0C0F] p-1 border border-[#D4AF37]/15">
                <button
                  type="button"
                  onClick={() => setRoomPrivacy('public')}
                  className={`flex flex-1 h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    roomPrivacy === 'public' ? 'bg-[#1F1E25] text-[#E8CA68]' : 'text-[#A8A092]'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{t.publicRoom}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoomPrivacy('private')}
                  className={`flex flex-1 h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    roomPrivacy === 'private' ? 'bg-[#1F1E25] text-[#E8CA68]' : 'text-[#A8A092]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>{t.privateRoom}</span>
                </button>
              </div>

              <div className="flex rounded-xl bg-[#0C0C0F] p-1 border border-[#D4AF37]/15">
                {(['random', 'w', 'b'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPreferredColor(c)}
                    className={`flex-1 h-10 rounded-lg text-xs font-semibold transition-colors ${
                      preferredColor === c ? 'bg-[#1F1E25] text-[#E8CA68]' : 'text-[#A8A092]'
                    }`}
                  >
                    {c === 'random' ? t.random : c === 'w' ? t.white : t.black}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={wsStatus !== 'connected'}
              onClick={() => onCreateRoom(selectedTc, roomPrivacy === 'private', preferredColor)}
              className="w-full h-11 rounded-xl bg-[#1D1C22] border border-[#D4AF37]/40 text-sm font-semibold text-[#E8CA68] hover:bg-[#26242D] transition-colors flex items-center justify-center gap-2 disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span>{t.createRoom}</span>
            </button>
          </div>
        </div>

        {/* Right: Join by Code & Open Public Rooms */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
            <h2 className="font-display text-lg font-bold text-[#F5F1E8] mb-3">{t.joinRoom}</h2>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim().length >= 4) {
                  onJoinRoom(joinCode.trim().toUpperCase());
                }
              }}
            >
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder={t.roomCodePlaceholder}
                className="flex-1 h-11 rounded-xl bg-[#09090B] border border-[#D4AF37]/25 px-3.5 font-mono-tabular text-sm uppercase tracking-widest text-[#F5F1E8] placeholder:text-[#756F64] placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                disabled={wsStatus !== 'connected' || joinCode.trim().length < 4}
                className="h-11 rounded-xl gold-button px-5 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                {t.join}
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold text-[#F5F1E8]">{t.openRooms}</h2>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A1920] text-[#A8A092] hover:text-[#E8CA68] transition-colors"
                aria-label="Refresh rooms"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {openRooms.length === 0 ? (
              <div className="py-10 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-[#47433C]" />
                <p className="text-xs text-[#A8A092] leading-relaxed">{t.noOpenRooms}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {openRooms.map((rm) => (
                  <div
                    key={rm.code}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#0C0C0F] border border-[#D4AF37]/15 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F5F1E8] truncate">{rm.hostName}</p>
                      <p className="text-xs text-[#A8A092] font-mono-tabular">
                        {rm.hostRating} · {rm.timeControlMinutes === 0 ? t.unlimited : `${rm.timeControlMinutes}m`} · {rm.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinRoom(rm.code)}
                      className="h-9 rounded-lg gold-button px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {t.join}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
