import React, { useEffect, useState } from 'react';
import { Cpu, Trophy } from 'lucide-react';
import { apiFetchLeaderboard } from '../utils/api';
import type { Translations } from '../i18n';
import type { PlayerProfile } from '../types';

interface LeaderboardViewProps {
  currentPlayerId: string;
  t: Translations;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ currentPlayerId, t }) => {
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [engines, setEngines] = useState<PlayerProfile[]>([]);
  const [tab, setTab] = useState<'players' | 'engines'>('players');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiFetchLeaderboard()
      .then((data) => {
        if (!active) return;
        setPlayers(data.players);
        setEngines(data.engines);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load leaderboard right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = tab === 'players' ? players : engines;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8]">
            {t.leaderboardTitle}
          </h1>
          <p className="text-sm text-[#A8A092] mt-1">{t.leaderboardSubtitle}</p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#121216] border border-[#D4AF37]/20 p-1">
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              tab === 'players' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{t.onlinePlayers}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('engines')}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              tab === 'engines' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{t.computerEngines}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-950/40 border border-red-500/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-[#121216] border border-[#D4AF37]/20">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-[#1B1A20]" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Trophy className="mx-auto mb-3 h-10 w-10 text-[#47433C]" />
            <p className="text-sm text-[#A8A092]">{t.noPlayersYet}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#D4AF37]/15 text-[11px] font-semibold text-[#A8A092]">
                  <th className="py-3 px-4 w-16">{t.rank}</th>
                  <th className="py-3 px-4">{t.player}</th>
                  <th className="py-3 px-4 text-right">{t.rating}</th>
                  {tab === 'players' && (
                    <>
                      <th className="py-3 px-4 text-right hidden sm:table-cell">{t.record}</th>
                      <th className="py-3 px-4 text-right">{t.winRate}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((p, idx) => {
                  const isMe = p.id === currentPlayerId;
                  const total = p.wins + p.losses + p.draws;
                  const winPct = total > 0 ? Math.round((p.wins / total) * 100) : 0;
                  return (
                    <tr
                      key={p.id}
                      className={`border-b border-[#D4AF37]/10 last:border-b-0 text-sm transition-colors ${
                        isMe ? 'bg-[#D4AF37]/10' : 'hover:bg-[#19181F]'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#E8CA68]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-[#F5F1E8]">{p.username}</span>
                        <span className="ml-2 text-xs text-[#756F64] font-mono-tabular">{p.country}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#E8CA68]">
                        {p.rating}
                      </td>
                      {tab === 'players' && (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-[#A8A092] hidden sm:table-cell">
                            {p.wins} / {p.losses} / {p.draws}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-[#D2C9B8]">
                            {winPct}%
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
