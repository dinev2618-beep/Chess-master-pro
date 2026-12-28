import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ChessPiece } from './ChessPieces';
import { createIntroAudio, type IntroAudioHandle } from '../utils/introAudio';
import type { PieceType } from '../types';

const SCENE_STRATEGIST = '/src/assets/images/anime_chess_intro_1798093781232.jpg';
const SCENE_CLASH = '/src/assets/images/anime_chess_clash_1798094458725.jpg';

const FLOATING_PIECES: Array<{
  type: PieceType;
  color: 'w' | 'b';
  left: string;
  top: string;
  size: string;
  delay: string;
  dur: string;
  glow: string;
}> = [
  { type: 'q', color: 'w', left: '7%', top: '26%', size: 'w-12 h-12 sm:w-16 sm:h-16', delay: '0.1s', dur: '4.4s', glow: 'rgba(232,202,104,0.85)' },
  { type: 'n', color: 'b', left: '16%', top: '62%', size: 'w-11 h-11 sm:w-14 sm:h-14', delay: '0.45s', dur: '4.0s', glow: 'rgba(56,189,248,0.85)' },
  { type: 'b', color: 'w', left: '82%', top: '20%', size: 'w-11 h-11 sm:w-14 sm:h-14', delay: '0.25s', dur: '4.6s', glow: 'rgba(232,202,104,0.85)' },
  { type: 'r', color: 'b', left: '88%', top: '60%', size: 'w-10 h-10 sm:w-14 sm:h-14', delay: '0.6s', dur: '4.2s', glow: 'rgba(96,165,250,0.8)' },
  { type: 'k', color: 'w', left: '30%', top: '14%', size: 'w-10 h-10 sm:w-13 sm:h-13', delay: '0.8s', dur: '4.3s', glow: 'rgba(245,222,140,0.92)' },
  { type: 'p', color: 'w', left: '71%', top: '68%', size: 'w-8 h-8 sm:w-11 sm:h-11', delay: '0.35s', dur: '4.1s', glow: 'rgba(232,202,104,0.75)' },
  { type: 'n', color: 'w', left: '50%', top: '76%', size: 'w-9 h-9 sm:w-12 sm:h-12', delay: '1.1s', dur: '3.9s', glow: 'rgba(232,202,104,0.8)' },
  { type: 'q', color: 'b', left: '66%', top: '16%', size: 'w-9 h-9 sm:w-12 sm:h-12', delay: '0.95s', dur: '4.4s', glow: 'rgba(56,189,248,0.8)' },
];

const EMBERS = [
  { left: '8%', bottom: '6%', size: 4, delay: '0s', dur: '2.9s', color: '#F5DE8C' },
  { left: '15%', bottom: '12%', size: 3, delay: '0.4s', dur: '3.5s', color: '#7DD3FC' },
  { left: '23%', bottom: '4%', size: 5, delay: '0.7s', dur: '2.8s', color: '#F5DE8C' },
  { left: '31%', bottom: '10%', size: 3, delay: '0.2s', dur: '3.6s', color: '#F5DE8C' },
  { left: '39%', bottom: '6%', size: 4, delay: '0.9s', dur: '3.1s', color: '#7DD3FC' },
  { left: '47%', bottom: '14%', size: 5, delay: '0.5s', dur: '2.9s', color: '#F5DE8C' },
  { left: '55%', bottom: '5%', size: 3, delay: '1.1s', dur: '3.3s', color: '#F5DE8C' },
  { left: '63%', bottom: '11%', size: 4, delay: '0.3s', dur: '3.2s', color: '#FDE68A' },
  { left: '72%', bottom: '6%', size: 5, delay: '0.8s', dur: '2.9s', color: '#7DD3FC' },
  { left: '80%', bottom: '13%', size: 3, delay: '0.6s', dur: '3.4s', color: '#F5DE8C' },
  { left: '88%', bottom: '8%', size: 4, delay: '1.0s', dur: '3.0s', color: '#F5DE8C' },
  { left: '94%', bottom: '15%', size: 3, delay: '0.1s', dur: '3.2s', color: '#FDE68A' },
  { left: '28%', bottom: '18%', size: 3, delay: '1.2s', dur: '3.3s', color: '#F5DE8C' },
  { left: '68%', bottom: '17%', size: 4, delay: '1.4s', dur: '3.0s', color: '#F5DE8C' },
];

interface AnimeIntroProps {
  onFinish: () => void;
}

const ArcaneSigil: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 400 400" className={className} fill="none" aria-hidden="true">
    <circle cx="200" cy="200" r="186" stroke="rgba(232,202,104,0.42)" strokeWidth="1.2" strokeDasharray="10 6" />
    <circle cx="200" cy="200" r="168" stroke="rgba(232,202,104,0.28)" strokeWidth="1" />
    <circle cx="200" cy="200" r="128" stroke="rgba(232,202,104,0.45)" strokeWidth="1.4" />
    <rect x="110" y="110" width="180" height="180" stroke="rgba(232,202,104,0.32)" strokeWidth="1" transform="rotate(45 200 200)" />
    <rect x="110" y="110" width="180" height="180" stroke="rgba(125,211,252,0.22)" strokeWidth="1" />
    <polygon points="200,26 350,290 50,290" stroke="rgba(232,202,104,0.28)" strokeWidth="1" />
    <polygon points="200,374 350,110 50,110" stroke="rgba(232,202,104,0.2)" strokeWidth="1" />
    <circle cx="200" cy="200" r="56" stroke="rgba(255,244,200,0.48)" strokeWidth="1.6" />
  </svg>
);

export const AnimeIntro: React.FC<AnimeIntroProps> = ({ onFinish }) => {
  // 0: Awakening (0-2.2s) | 1: Strategist (2.2-5.2s) | 2: Clash (5.2-8.2s) | 3: Finale Title (8.2-11.0s)
  const [act, setAct] = useState<0 | 1 | 2 | 3>(0);
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const audioRef = useRef<IntroAudioHandle | null>(null);
  const startMsRef = useRef<number>(0);

  useEffect(() => {
    startMsRef.current = performance.now();
    const audio = createIntroAudio();
    audioRef.current = audio;

    // Try playing immediately (succeeds automatically in Android WebView & previously-interacted PWAs)
    const started = audio.start(0);
    if (!started) {
      setAudioBlocked(true);
    }

    // Unlock audio on the very first tap/key anywhere on screen, keeping it synced to the current act
    const unlock = () => {
      const elapsedSec = Math.max(0, (performance.now() - startMsRef.current) / 1000);
      if (audio.start(elapsedSec) || audio.getState() === 'running') {
        setAudioBlocked(false);
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };

    if (!started) {
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }

    const t1 = window.setTimeout(() => setAct(1), 2200);
    const t2 = window.setTimeout(() => setAct(2), 5200);
    const t3 = window.setTimeout(() => setAct(3), 8200);
    const tExit = window.setTimeout(() => setExiting(true), 10850);
    const tDone = window.setTimeout(() => {
      audio.stop();
      onFinish();
    }, 11500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      audio.stop();
      audioRef.current = null;
    };
  }, [onFinish]);

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;

    if (audioBlocked) {
      const elapsedSec = Math.max(0, (performance.now() - startMsRef.current) / 1000);
      audio.setMuted(false);
      audio.start(elapsedSec);
      setMuted(false);
      setAudioBlocked(false);
      return;
    }

    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const handleSkip = () => {
    if (exiting) return;
    audioRef.current?.stop();
    setExiting(true);
    window.setTimeout(onFinish, 320);
  };

  return (
    <div
      role="dialog"
      aria-label="CHESS MASTER PRO theatrical anime intro"
      className={`fixed inset-0 z-[100] overflow-hidden bg-[#09090B] select-none transition-all duration-600 ease-out ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* ==================== ACT 0: AWAKENING (0 - 2.2s) ==================== */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          act === 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(212,175,55,0.22),rgba(9,9,11,0.96)_68%)]" />
        {/* Rushing 3D Perspective Chessboard Floor */}
        <div className="pointer-events-none absolute inset-x-[-20%] bottom-[-35%] h-[82%] overflow-hidden opacity-75">
          <div className="intro-grid-floor h-[200%] w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-[#09090B]/35 to-[#09090B]" />
        </div>

        {/* Center Summoning Sigil & Expanding Shockwave */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <ArcaneSigil className="intro-sigil-spin w-[290px] h-[290px] sm:w-[430px] sm:h-[430px]" />
          <div className="absolute w-24 h-24 sm:w-32 sm:h-32 opacity-90" style={{ filter: 'drop-shadow(0 0 28px rgba(232,202,104,0.95))' }}>
            <ChessPiece type="k" color="w" />
          </div>
          <div className="intro-shockwave absolute left-1/2 top-1/2 h-40 w-40 rounded-full border-2 border-[#F6E5A6]" />
        </div>

        <div className="absolute inset-x-0 bottom-14 sm:bottom-20 flex justify-center px-4 text-center">
          <p className="intro-caption-beat text-xs sm:text-sm font-semibold uppercase text-[#E8CA68]">
            In a World of 64 Squares...
          </p>
        </div>
      </div>

      {/* ==================== ACT 1: THE STRATEGIST (2.2 - 5.2s) ==================== */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          act === 1 ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {act >= 1 && (
          <>
            <img
              src={SCENE_STRATEGIST}
              alt="Anime chess strategist summoning a golden king"
              decoding="async"
              className="intro-scene-drift absolute inset-0 h-full w-full object-cover object-center sm:object-[60%_25%]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/20 to-[#09090B]/50" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_35%_44%,rgba(232,202,104,0.28),transparent_50%)]" />

            {/* Diagonal Volumetric God-Rays */}
            <div className="intro-ray-pulse pointer-events-none absolute -top-24 left-[14%] h-[140%] w-[24%] bg-gradient-to-b from-[#F5E09A]/40 via-[#D4AF37]/10 to-transparent blur-xl" />
            <div
              className="intro-ray-pulse pointer-events-none absolute -top-24 left-[46%] h-[140%] w-[16%] bg-gradient-to-b from-[#F5E09A]/30 via-[#D4AF37]/8 to-transparent blur-2xl"
              style={{ animationDelay: '0.6s' }}
            />

            {act === 1 && (
              <>
                <div className="intro-speedline-burst pointer-events-none absolute inset-0" />
                <div className="intro-energy-slash pointer-events-none absolute top-[44%] -left-1/3 h-10 w-[85%] bg-gradient-to-r from-transparent via-[#FFF6D6]/85 to-transparent blur-md" />
                <div className="absolute inset-x-0 bottom-14 sm:bottom-20 flex justify-center px-4 text-center">
                  <p className="intro-caption-beat text-xs sm:text-sm font-semibold uppercase text-[#F5F1E8]">
                    ...Every Move Shapes Destiny
                  </p>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ==================== ACT 2: CLASH OF LEGENDS (5.2 - 8.2s) ==================== */}
      <div
        className={`absolute inset-0 transition-opacity duration-400 ${
          act === 2 ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {act >= 2 && (
          <div className={act === 2 ? 'intro-impact-shake absolute inset-0' : 'absolute inset-0'}>
            <img
              src={SCENE_CLASH}
              alt="Blazing sapphire knight clashing with golden queen on chessboard"
              decoding="async"
              className="intro-scene-drift absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-transparent to-[#09090B]/55" />

            {act === 2 && (
              <>
                {/* Twin Expanding Sapphire & Gold Shockwaves */}
                <div className="intro-shockwave pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 rounded-full border-[3px] border-[#7DD3FC]" />
                <div
                  className="intro-shockwave pointer-events-none absolute left-1/2 top-1/2 h-32 w-32 rounded-full border-[3px] border-[#FDE68A]"
                  style={{ animationDelay: '0.18s' }}
                />
                {/* Energy Clash Slashes */}
                <div className="intro-energy-slash pointer-events-none absolute top-[38%] -left-1/3 h-8 w-[90%] bg-gradient-to-r from-transparent via-[#7DD3FC]/90 to-transparent blur-md" />
                <div
                  className="intro-energy-slash pointer-events-none absolute top-[58%] -left-1/3 h-6 w-[90%] bg-gradient-to-r from-transparent via-[#FDE68A]/90 to-transparent blur-md"
                  style={{ animationDelay: '0.28s' }}
                />
                {/* Impact Flash */}
                <div className="intro-flash-burst pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.9),rgba(125,211,252,0.35)_38%,transparent_72%)]" />

                <div className="absolute inset-x-0 bottom-14 sm:bottom-20 flex justify-center px-4 text-center">
                  <p className="intro-caption-beat text-xs sm:text-sm font-semibold uppercase text-[#7DD3FC]">
                    One Crown. Zero Mercy.
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ==================== ACT 3: GRAND TITLE FINALE (8.2 - 11.0s) ==================== */}
      <div
        className={`absolute inset-0 transition-opacity duration-600 ${
          act === 3 ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {act >= 3 && (
          <>
            <img
              src={SCENE_STRATEGIST}
              alt=""
              aria-hidden="true"
              className="intro-ken-burns absolute inset-0 h-full w-full object-cover object-center opacity-50"
            />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(232,202,104,0.28),rgba(9,9,11,0.92)_68%)]" />

            {/* Dual Counter-Rotating Golden Arcane Circles */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-70">
              <ArcaneSigil className="intro-sigil-spin w-[340px] h-[340px] sm:w-[540px] sm:h-[540px]" />
              <ArcaneSigil className="intro-sigil-counter absolute w-[220px] h-[220px] sm:w-[340px] sm:h-[340px] opacity-65" />
            </div>

            <div className="intro-flash-burst pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(255,244,200,0.9),rgba(212,175,55,0.32)_44%,transparent_76%)]" />
            <div className="intro-shockwave pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 rounded-full border-2 border-[#E8CA68]" />

            {/* Title Lockup with Crown Crest */}
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-4 text-center">
              <svg
                viewBox="0 0 64 44"
                className="intro-crown-drop mb-3 h-10 w-14 sm:h-12 sm:w-16"
                fill="none"
                aria-hidden="true"
                style={{ filter: 'drop-shadow(0 0 18px rgba(232,202,104,0.85))' }}
              >
                <path
                  d="M6 34L10 12L24 22L32 6L40 22L54 12L58 34H6Z"
                  fill="url(#crown-gold-grad)"
                  stroke="#FFF6D6"
                  strokeWidth="1.5"
                />
                <rect x="8" y="36" width="48" height="4" rx="2" fill="#E8CA68" />
                <defs>
                  <linearGradient id="crown-gold-grad" x1="6" y1="6" x2="58" y2="38" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFF6D6" />
                    <stop offset="0.5" stopColor="#D4AF37" />
                    <stop offset="1" stopColor="#8C6D18" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="intro-line-expand mb-3 h-[2px] w-48 sm:w-80 bg-gradient-to-r from-transparent via-[#E8CA68] to-transparent" />

              <h1 className="font-display text-3xl sm:text-6xl font-bold tracking-[0.12em] leading-tight flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-5">
                <span className="intro-word-pop" style={{ '--delay': '0.18s' } as React.CSSProperties}>
                  CHESS
                </span>
                <span className="intro-word-pop" style={{ '--delay': '0.38s' } as React.CSSProperties}>
                  MASTER
                </span>
                <span className="intro-word-pop" style={{ '--delay': '0.58s' } as React.CSSProperties}>
                  PRO
                </span>
              </h1>

              <div className="intro-line-expand mt-3 h-[2px] w-36 sm:w-64 bg-gradient-to-r from-transparent via-[#E8CA68] to-transparent" />

              <p className="intro-sub-fade mt-3 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.38em] text-[#EAE2D1]">
                Master Every Move
              </p>
            </div>
          </>
        )}
      </div>

      {/* Persistent Ambient Floating Glowing Chess Pieces */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden="true">
        {FLOATING_PIECES.map((piece, idx) => (
          <div
            key={`${act >= 2 ? 'b' : 'a'}-${idx}`}
            className={`intro-float-piece absolute ${piece.size}`}
            style={
              {
                left: piece.left,
                top: piece.top,
                '--delay': piece.delay,
                '--dur': piece.dur,
                filter: `drop-shadow(0 0 16px ${piece.glow})`,
              } as React.CSSProperties
            }
          >
            <ChessPiece type={piece.type} color={piece.color} />
          </div>
        ))}
      </div>

      {/* Persistent Rising Golden & Sapphire Embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden="true">
        {EMBERS.map((ember, idx) => (
          <span
            key={idx}
            className="intro-ember absolute rounded-full"
            style={
              {
                left: ember.left,
                bottom: ember.bottom,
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

      {/* Theatrical Cinema Letterbox Bars */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-6 sm:h-9 bg-black/80" />
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 h-6 sm:h-9 bg-black/80 flex items-center justify-center px-4">
        <div className="w-full max-w-md h-[2px] overflow-hidden rounded-full bg-white/15">
          <div className="intro-progress-bar h-full w-full bg-gradient-to-r from-[#7DD3FC] via-[#F6E5A6] to-[#D4AF37]" />
        </div>
      </div>

      {/* Chapter Indicator (Top Left) */}
      <div className="pointer-events-none absolute left-4 top-8 sm:top-11 z-20 text-[10px] font-mono-tabular uppercase tracking-[0.26em] text-[#E8CA68]/85">
        {act === 0 ? 'I · Awakening' : act === 1 ? 'II · Strategist' : act === 2 ? 'III · Clash' : 'IV · Champion'}
      </div>

      {/* Sound & Skip Controls (Top Right) */}
      <div className="absolute right-4 top-8 sm:top-11 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={audioBlocked ? 'Enable intro sound' : muted ? 'Unmute intro sound' : 'Mute intro sound'}
          className={`h-9 rounded-full bg-black/60 backdrop-blur-md border px-3 text-xs font-semibold flex items-center gap-1.5 transition-colors ${
            audioBlocked
              ? 'border-[#E8CA68] text-[#E8CA68] animate-pulse'
              : 'border-[#D4AF37]/45 text-[#F5F1E8] hover:border-[#E8CA68] hover:text-[#E8CA68]'
          }`}
        >
          {muted && !audioBlocked ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {audioBlocked && <span>Sound On</span>}
        </button>

        <button
          type="button"
          onClick={handleSkip}
          className="h-9 rounded-full bg-black/60 backdrop-blur-md border border-[#D4AF37]/45 px-4 text-xs font-semibold text-[#F5F1E8] hover:border-[#E8CA68] hover:text-[#E8CA68] transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
