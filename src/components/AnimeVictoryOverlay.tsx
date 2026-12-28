import React, { useEffect } from 'react';
import { BarChart3, Crown, Handshake, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { ChessPiece } from './ChessPieces';
import type { PieceType } from '../types';

const VICTORY_HERO_IMAGE = '/src/assets/images/anime_victory_hero_1798095185418.jpg';

const VICTORY_SPARKS = [
  { left: '8%', bottom: '8%', size: 5, delay: '0s', dur: '2.8s', color: '#FFF6D6' },
  { left: '16%', bottom: '12%', size: 4, delay: '0.35s', dur: '3.2s', color: '#E8CA68' },
  { left: '24%', bottom: '6%', size: 5, delay: '0.7s', dur: '2.9s', color: '#7DD3FC' },
  { left: '34%', bottom: '14%', size: 4, delay: '0.2s', dur: '3.4s', color: '#FDE68A' },
  { left: '44%', bottom: '5%', size: 6, delay: '0.85s', dur: '3.0s', color: '#FFF6D6' },
  { left: '54%', bottom: '10%', size: 4, delay: '0.4s', dur: '3.3s', color: '#E8CA68' },
  { left: '64%', bottom: '7%', size: 5, delay: '0.6s', dur: '2.7s', color: '#7DD3FC' },
  { left: '74%', bottom: '13%', size: 4, delay: '0.15s', dur: '3.5s', color: '#FDE68A' },
  { left: '83%', bottom: '9%', size: 5, delay: '0.95s', dur: '2.9s', color: '#E8CA68' },
  { left: '91%', bottom: '12%', size: 4, delay: '0.5s', dur: '3.1s', color: '#FFF6D6' },
];

const DEFEAT_EMBERS = [
  { left: '10%', top: '8%', size: 5, delay: '0s', dur: '3.8s', color: '#EF4444' },
  { left: '22%', top: '14%', size: 4, delay: '0.5s', dur: '4.2s', color: '#FCA5A5' },
  { left: '35%', top: '6%', size: 5, delay: '1.1s', dur: '3.6s', color: '#DC2626' },
  { left: '49%', top: '10%', size: 4, delay: '0.3s', dur: '4.5s', color: '#F87171' },
  { left: '63%', top: '5%', size: 5, delay: '0.8s', dur: '3.9s', color: '#EF4444' },
  { left: '76%', top: '12%', size: 4, delay: '1.4s', dur: '4.1s', color: '#B91C1C' },
  { left: '88%', top: '7%', size: 5, delay: '0.6s', dur: '3.7s', color: '#FCA5A5' },
];

const FLOATING_VICTORY_PIECES: Array<{
  type: PieceType;
  left: string;
  top: string;
  size: string;
  delay: string;
  dur: string;
}> = [
  { type: 'k', left: '6%', top: '20%', size: 'w-11 h-11 sm:w-14 sm:h-14', delay: '0.1s', dur: '4.1s' },
  { type: 'q', left: '86%', top: '22%', size: 'w-11 h-11 sm:w-14 sm:h-14', delay: '0.4s', dur: '4.4s' },
  { type: 'n', left: '10%', top: '58%', size: 'w-9 h-9 sm:w-12 sm:h-12', delay: '0.7s', dur: '3.9s' },
  { type: 'r', left: '84%', top: '56%', size: 'w-9 h-9 sm:w-12 sm:h-12', delay: '0.5s', dur: '4.2s' },
];

interface AnimeVictoryOverlayProps {
  variant?: 'victory' | 'defeat' | 'draw';
  headline?: string;
  subtitle: string;
  isCheckmate?: boolean;
  xpEarned?: number;
  ratingDelta?: number;
  rematchLabel: string;
  analyzeLabel: string;
  lobbyLabel: string;
  ratingLabel: string;
  showAnalyze: boolean;
  onAnalyze: () => void;
  onRematch: () => void;
  onBack: () => void;
  onClose: () => void;
}

export const AnimeVictoryOverlay: React.FC<AnimeVictoryOverlayProps> = ({
  variant = 'victory',
  headline,
  subtitle,
  isCheckmate = false,
  xpEarned,
  ratingDelta,
  rematchLabel,
  analyzeLabel,
  lobbyLabel,
  ratingLabel,
  showAnalyze,
  onAnalyze,
  onRematch,
  onBack,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isVictory = variant === 'victory';
  const isDefeat = variant === 'defeat';
  const titleText = headline ?? (isVictory ? 'YOU WIN!' : isDefeat ? 'DEFEAT' : 'DRAW!');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleText}
      className="victory-backdrop-in fixed inset-0 z-[90] overflow-hidden bg-[#09090B] select-none"
    >
      {/* Background artwork & atmospheric glow tailored to Victory / Defeat / Draw */}
      {isVictory ? (
        <>
          <img
            src={VICTORY_HERO_IMAGE}
            alt="Anime chess champion raising a glowing golden king in victory"
            decoding="async"
            className="victory-hero-zoom absolute inset-0 h-full w-full object-cover object-[50%_22%]"
          />
          <div
            className="victory-rays-spin pointer-events-none absolute left-1/2 top-1/2 -ml-[75vmax] -mt-[75vmax] h-[150vmax] w-[150vmax] opacity-55 mix-blend-screen"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/28 to-[#09090B]/48"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(246,229,166,0.2),transparent_58%)]"
            aria-hidden="true"
          />
          <div
            className="intro-flash-burst pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(255,250,225,0.9),rgba(232,202,104,0.38)_36%,transparent_72%)]"
            aria-hidden="true"
          />
          <div
            className="intro-shockwave pointer-events-none absolute left-1/2 top-[44%] h-44 w-44 rounded-full border-[3px] border-[#F6E5A6]"
            aria-hidden="true"
          />
        </>
      ) : isDefeat ? (
        <>
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(185,28,28,0.34),rgba(9,9,11,0.96)_66%)]"
            aria-hidden="true"
          />
          <div
            className="intro-shockwave pointer-events-none absolute left-1/2 top-[42%] h-44 w-44 rounded-full border-[2px] border-red-500/75"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 h-40 w-40 sm:h-52 sm:w-52 opacity-15"
            aria-hidden="true"
          >
            <div className="rotate-[-28deg] w-full h-full">
              <ChessPiece type="k" color="w" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(212,175,55,0.22),rgba(100,116,139,0.16)_38%,rgba(9,9,11,0.96)_72%)]"
            aria-hidden="true"
          />
          <div
            className="draw-ring-pulse pointer-events-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 h-56 w-56 sm:h-72 sm:w-72 rounded-full border border-[#E8CA68]/35"
            aria-hidden="true"
          />
        </>
      )}

      {/* Floating pieces (Victory) */}
      {isVictory && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {FLOATING_VICTORY_PIECES.map((piece, idx) => (
            <div
              key={idx}
              className={`intro-float-piece absolute ${piece.size} opacity-80`}
              style={
                {
                  left: piece.left,
                  top: piece.top,
                  '--delay': piece.delay,
                  '--dur': piece.dur,
                  filter: 'drop-shadow(0 0 18px rgba(246,229,166,0.9))',
                } as React.CSSProperties
              }
            >
              <ChessPiece type={piece.type} color="w" />
            </div>
          ))}
        </div>
      )}

      {/* Particles: Rising sparks (Victory) / Falling crimson embers (Defeat) */}
      {isVictory && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {VICTORY_SPARKS.map((spark, idx) => (
            <span
              key={idx}
              className="intro-ember absolute rounded-full"
              style={
                {
                  left: spark.left,
                  bottom: spark.bottom,
                  width: spark.size,
                  height: spark.size,
                  backgroundColor: spark.color,
                  '--delay': spark.delay,
                  '--dur': spark.dur,
                  boxShadow: `0 0 12px 2px ${spark.color}`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {isDefeat && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {DEFEAT_EMBERS.map((ember, idx) => (
            <span
              key={idx}
              className="defeat-ember absolute rounded-full"
              style={
                {
                  left: ember.left,
                  top: ember.top,
                  width: ember.size,
                  height: ember.size,
                  backgroundColor: ember.color,
                  '--delay': ember.delay,
                  '--dur': ember.dur,
                  boxShadow: `0 0 10px 2px ${ember.color}`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Dismiss / View Board Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="View board"
        title="View board"
        className="absolute right-4 top-4 sm:right-6 sm:top-6 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-md border border-[#E8CA68]/45 text-[#F5F1E8] hover:border-[#F6E5A6] hover:text-[#F6E5A6] transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Main Outcome Headline & Actions */}
      <div
        className={`relative z-20 flex h-full w-full flex-col items-center px-4 pb-6 pt-16 sm:pb-10 text-center ${
          isVictory ? 'justify-end' : 'justify-center'
        }`}
      >
        {isVictory ? (
          <div className="intro-crown-drop mb-1 flex items-center justify-center text-[#F6E5A6]">
            <Crown
              className="h-10 w-10 sm:h-12 sm:w-12"
              strokeWidth={1.8}
              style={{ filter: 'drop-shadow(0 0 16px rgba(246,229,166,0.9))' }}
            />
          </div>
        ) : isDefeat ? (
          <div className="defeat-crown-tilt mb-2 flex items-center justify-center text-red-400">
            <ShieldAlert
              className="h-12 w-12 sm:h-14 sm:w-14"
              strokeWidth={1.6}
              style={{ filter: 'drop-shadow(0 0 18px rgba(239,68,68,0.75))' }}
            />
          </div>
        ) : (
          <div className="intro-crown-drop mb-2 flex items-center justify-center text-[#E8CA68]">
            <Handshake
              className="h-12 w-12 sm:h-14 sm:w-14"
              strokeWidth={1.6}
              style={{ filter: 'drop-shadow(0 0 14px rgba(232,202,104,0.6))' }}
            />
          </div>
        )}

        {isCheckmate && (
          <p
            className={`victory-fade-up mb-1 text-xs sm:text-sm font-bold uppercase tracking-[0.38em] ${
              isDefeat ? 'text-red-300' : 'text-[#FDE68A]'
            }`}
            style={{ '--delay': '0.12s' } as React.CSSProperties}
          >
            Checkmate
          </p>
        )}

        <h1
          className={`font-display text-5xl sm:text-7xl md:text-8xl font-bold tracking-[0.08em] leading-none ${
            isVictory ? 'victory-title-text' : isDefeat ? 'defeat-title-text' : 'draw-title-text'
          }`}
        >
          {titleText}
        </h1>

        <div
          className={`intro-line-expand my-2.5 h-[2px] w-48 sm:w-80 bg-gradient-to-r from-transparent ${
            isDefeat ? 'via-red-500' : 'via-[#F6E5A6]'
          } to-transparent`}
        />

        <p
          className="victory-fade-up text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#EAE2D1]"
          style={{ '--delay': '0.45s' } as React.CSSProperties}
        >
          {subtitle}
        </p>

        {(ratingDelta !== undefined || (xpEarned !== undefined && xpEarned > 0)) && (
          <p
            className="victory-fade-up mt-1.5 font-mono-tabular text-sm sm:text-base font-bold text-[#F6E5A6] flex items-center justify-center gap-3"
            style={{ '--delay': '0.55s' } as React.CSSProperties}
          >
            {ratingDelta !== undefined && (
              <span className={ratingDelta < 0 ? 'text-red-300' : 'text-[#F6E5A6]'}>
                {ratingLabel}: {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
              </span>
            )}
            {xpEarned !== undefined && xpEarned > 0 && (
              <span className="text-[#7DD3FC]">+{xpEarned} XP</span>
            )}
          </p>
        )}

        {/* Action Buttons */}
        <div
          className="victory-fade-up mt-5 flex w-full max-w-md flex-wrap items-center justify-center gap-2.5"
          style={{ '--delay': '0.68s' } as React.CSSProperties}
        >
          {showAnalyze && (
            <button
              type="button"
              onClick={onAnalyze}
              className="flex h-11 flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl gold-button px-5 text-sm font-semibold shadow-xl"
            >
              <BarChart3 className="h-4 w-4" />
              <span>{analyzeLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRematch}
            className="flex h-11 flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl bg-black/65 backdrop-blur-md border border-[#E8CA68]/55 px-5 text-sm font-semibold text-[#F5F1E8] hover:border-[#F6E5A6] hover:text-[#F6E5A6] transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{rematchLabel}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="victory-fade-up mt-2.5 h-8 rounded-lg px-4 text-xs font-medium text-[#D2C9B8] hover:text-[#F5F1E8] transition-colors"
          style={{ '--delay': '0.78s' } as React.CSSProperties}
        >
          {lobbyLabel}
        </button>
      </div>
    </div>
  );
};
