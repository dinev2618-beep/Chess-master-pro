import React, { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { BarChart3, Download, FileText, Play, Trash2, X } from 'lucide-react';
import { downloadPgnFile, formatRelativeDate } from '../utils/format';
import { formatResultReason, type Translations } from '../i18n';
import type { SavedGameRecord } from '../types';

interface HistoryViewProps {
  games: SavedGameRecord[];
  loading: boolean;
  error: string | null;
  t: Translations;
  onResumeGame: (game: SavedGameRecord) => void;
  onAnalyzeGame: (game: SavedGameRecord) => void;
  onImportPgn: (record: SavedGameRecord) => void;
  onDeleteGame: (id: string) => void;
  onRefresh: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  games,
  loading,
  error,
  t,
  onResumeGame,
  onAnalyzeGame,
  onImportPgn,
  onDeleteGame,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [showImport, setShowImport] = useState(false);
  const [pgnText, setPgnText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    onRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = games.filter((g) => (filter === 'all' ? true : g.status === filter));

  const handleParsePgn = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    const trimmed = pgnText.trim();
    if (!trimmed) return;

    const chess = new Chess();
    try {
      chess.loadPgn(trimmed);
      const history = chess.history();
      if (history.length === 0) {
        setImportError('No valid chess moves found in this PGN.');
        return;
      }
      const headers = chess.getHeaders();
      const whiteName = headers.White || 'White';
      const blackName = headers.Black || 'Black';
      const resHeader = headers.Result;
      const result: 'white' | 'black' | 'draw' =
        resHeader === '1-0' ? 'white' : resHeader === '0-1' ? 'black' : 'draw';

      const record: SavedGameRecord = {
        id: `pgn_${Date.now()}`,
        ownerId: 'local',
        mode: 'local',
        whiteName,
        blackName,
        playerColor: 'w',
        timeControlMinutes: 0,
        pgn: chess.pgn(),
        fen: chess.fen(),
        moves: history,
        whiteMs: 0,
        blackMs: 0,
        status: 'completed',
        result,
        resultReason: 'imported',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setShowImport(false);
      setPgnText('');
      onImportPgn(record);
    } catch {
      setImportError('Could not parse PGN. Please paste standard algebraic chess notation.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8]">
            {t.gameHistory}
          </h1>
          <p className="text-sm text-[#A8A092] mt-1">{t.historySubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setShowImport((v) => !v);
            }}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-[#19181F] border border-[#D4AF37]/35 px-3.5 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] transition-colors"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Import PGN</span>
          </button>

          <div className="flex items-center gap-1 rounded-xl bg-[#121216] border border-[#D4AF37]/20 p-1">
            {(['all', 'in_progress', 'completed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === f ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
                }`}
              >
                {f === 'all' ? 'All' : f === 'in_progress' ? t.inProgress : t.completed}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PGN Import Drawer for instant Post-Game Analysis */}
      {showImport && (
        <form
          onSubmit={handleParsePgn}
          className="mb-5 rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#F5F1E8]">Import PGN for Analysis</p>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="text-[#A8A092] hover:text-[#F5F1E8]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <textarea
            rows={4}
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
            placeholder="1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5..."
            className="w-full rounded-xl bg-[#09090B] border border-[#D4AF37]/25 p-3 font-mono-tabular text-xs text-[#F5F1E8] placeholder:text-[#756F64] focus:outline-none focus:border-[#D4AF37]"
          />
          {importError && <p className="text-xs text-red-300">{importError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="h-9 rounded-lg bg-[#1E1D24] px-4 text-xs font-medium text-[#D2C9B8]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={!pgnText.trim()}
              className="h-9 rounded-lg gold-button px-4 text-xs font-semibold flex items-center gap-1.5"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{t.reviewAnalyze}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="mb-4 rounded-xl bg-red-950/40 border border-red-500/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-[#121216] border border-[#D4AF37]/10" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 px-6 py-14 text-center">
          <BarChart3 className="mx-auto mb-3 h-10 w-10 text-[#47433C]" />
          <p className="text-base font-semibold text-[#F5F1E8] mb-1">{t.noSavedGames}</p>
          <p className="text-xs text-[#A8A092] max-w-sm mx-auto">{t.playToSave}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((g) => {
            const hasAnalysis = Boolean(g.analysis);
            const resultText =
              g.status === 'in_progress'
                ? t.inProgress
                : g.result === 'white'
                ? t.whiteWins
                : g.result === 'black'
                ? t.blackWins
                : t.drawResult;

            return (
              <div
                key={g.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-4 hover:border-[#D4AF37]/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-semibold text-[#F5F1E8] truncate">
                    {g.whiteName} <span className="text-[#756F64] font-normal">vs</span> {g.blackName}
                  </p>
                  <p className="text-xs text-[#A8A092] mt-1 font-mono-tabular">
                    {resultText}
                    {g.resultReason ? ` · ${formatResultReason(g.resultReason, t)}` : ''} · {g.moves.length} {t.moves.toLowerCase()} · {formatRelativeDate(g.updatedAt)}
                  </p>
                  {hasAnalysis && g.analysis && (
                    <p className="text-[11px] text-[#E8CA68] mt-1 font-mono-tabular">
                      {t.accuracy}: W {g.analysis.summary.whiteAccuracy.toFixed(1)}% · B {g.analysis.summary.blackAccuracy.toFixed(1)}%
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {g.status === 'in_progress' && (
                    <button
                      type="button"
                      onClick={() => onResumeGame(g)}
                      className="flex h-10 items-center gap-1.5 rounded-xl gold-button px-3.5 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{t.resume}</span>
                    </button>
                  )}

                  {g.moves.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onAnalyzeGame(g)}
                      className="flex h-10 items-center gap-1.5 rounded-xl bg-[#1D1C22] border border-[#D4AF37]/35 px-3.5 text-xs font-semibold text-[#E8CA68] hover:bg-[#27252E] transition-colors"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>{t.reviewAnalyze}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => downloadPgnFile(g.pgn || g.moves.join(' '), `chess-master-${g.id}.pgn`)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1A1920] text-[#A8A092] hover:text-[#F5F1E8] transition-colors"
                    aria-label={t.exportPgn}
                    title={t.exportPgn}
                  >
                    <Download className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteGame(g.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1A1920] text-[#A8A092] hover:text-red-400 transition-colors"
                    aria-label={t.delete}
                    title={t.delete}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
