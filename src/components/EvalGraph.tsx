import React, { useMemo } from 'react';
import type { AnalyzedMove } from '../types';
import { CLASSIFICATION_META, formatEvalScore } from '../utils/format';

interface EvalGraphProps {
  evals: number[]; // index 0 = start pos, index i = after ply i
  moves: AnalyzedMove[];
  activePly: number;
  onSelectPly: (ply: number) => void;
  totalPlies: number;
  height?: number;
}

const MAX_PLOT_CP = 900;

export const EvalGraph: React.FC<EvalGraphProps> = ({
  evals,
  moves,
  activePly,
  onSelectPly,
  totalPlies,
  height = 132,
}) => {
  const width = 600;
  const padX = 12;
  const padY = 12;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const midY = padY + plotH / 2;

  const denom = Math.max(totalPlies, evals.length - 1, 1);

  const toX = (ply: number) => padX + (ply / denom) * plotW;
  const toY = (cp: number) => {
    const clamped = Math.max(-MAX_PLOT_CP, Math.min(MAX_PLOT_CP, cp));
    return midY - (clamped / MAX_PLOT_CP) * (plotH / 2);
  };

  const { linePath, whiteAreaPath, blackAreaPath, points } = useMemo(() => {
    if (evals.length === 0) {
      return { linePath: '', whiteAreaPath: '', blackAreaPath: '', points: [] as Array<{ x: number; y: number; ply: number; cp: number }> };
    }
    const pts = evals.map((cp, i) => ({ x: toX(i), y: toY(cp), ply: i, cp }));
    const lp = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const lastX = pts[pts.length - 1].x.toFixed(1);
    const firstX = pts[0].x.toFixed(1);
    const wp = `${lp} L ${lastX} ${midY.toFixed(1)} L ${firstX} ${midY.toFixed(1)} Z`;
    const bp = `M ${firstX} ${padY + plotH} L ${firstX} ${midY.toFixed(1)} L ${lastX} ${midY.toFixed(1)} L ${lastX} ${padY + plotH} Z`;
    return { linePath: lp, whiteAreaPath: wp, blackAreaPath: bp, points: pts };
  }, [evals, denom, midY, plotH]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>): void => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padX) / plotW));
    const targetPly = Math.min(evals.length - 1, Math.round(ratio * denom));
    if (targetPly >= 0) onSelectPly(targetPly);
  };

  const cursorX = toX(Math.min(activePly, denom));
  const activeEval = evals[Math.min(activePly, evals.length - 1)] ?? 0;

  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-[#0D0D10] border border-[#D4AF37]/20 p-2">
      <div className="flex items-center justify-between px-1 pb-1 text-[11px] text-[#A8A092]">
        <span className="font-mono-tabular">
          {activePly === 0 ? 'Start' : `Move ${Math.ceil(activePly / 2)}${activePly % 2 === 1 ? '.' : '...'}`}
        </span>
        <span className="font-mono-tabular font-semibold text-[#E8CA68]">
          {formatEvalScore(activeEval)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full cursor-pointer select-none"
        style={{ height }}
        onClick={handleSvgClick}
        role="img"
        aria-label="Evaluation graph across game moves"
      >
        {/* Background black zone */}
        <rect x={padX} y={padY} width={plotW} height={plotH} fill="#141418" rx={6} />

        {/* Subtle reference grid lines */}
        <line x1={padX} y1={toY(450)} x2={width - padX} y2={toY(450)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        <line x1={padX} y1={toY(-450)} x2={width - padX} y2={toY(-450)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />

        {/* Black side area fill */}
        {blackAreaPath && <path d={blackAreaPath} fill="rgba(16, 15, 20, 0.85)" />}

        {/* Advantage fill clipped smoothly around midline */}
        {whiteAreaPath && (
          <defs>
            <clipPath id="above-mid">
              <rect x={padX} y={padY} width={plotW} height={plotH / 2} />
            </clipPath>
            <clipPath id="below-mid">
              <rect x={padX} y={midY} width={plotW} height={plotH / 2} />
            </clipPath>
          </defs>
        )}

        {whiteAreaPath && <path d={whiteAreaPath} fill="rgba(245, 241, 232, 0.82)" clipPath="url(#above-mid)" />}
        {whiteAreaPath && <path d={whiteAreaPath} fill="rgba(9, 9, 11, 0.92)" clipPath="url(#below-mid)" />}

        {/* Center equilibrium line */}
        <line x1={padX} y1={midY} x2={width - padX} y2={midY} stroke="rgba(212, 175, 55, 0.35)" strokeWidth="1" />

        {/* Gold evaluation stroke */}
        {linePath && (
          <path d={linePath} fill="none" stroke="#D4AF37" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round" />
        )}

        {/* Active cursor line */}
        <line x1={cursorX} y1={padY - 2} x2={cursorX} y2={padY + plotH + 2} stroke="#E8CA68" strokeWidth="1.6" />

        {/* Notable move dots (Brilliant / Great / Mistake / Blunder) */}
        {moves.map((m) => {
          if (
            m.classification !== 'brilliant' &&
            m.classification !== 'mistake' &&
            m.classification !== 'blunder'
          ) {
            return null;
          }
          const pt = points[m.ply];
          if (!pt) return null;
          const meta = CLASSIFICATION_META[m.classification];
          return (
            <circle
              key={m.ply}
              cx={pt.x}
              cy={pt.y}
              r={m.ply === activePly ? 5.2 : 3.6}
              fill={meta.color}
              stroke="#09090B"
              strokeWidth="1.2"
              onClick={(e) => {
                e.stopPropagation();
                onSelectPly(m.ply);
              }}
            />
          );
        })}

        {/* Active point highlight */}
        {points[activePly] && (
          <circle
            cx={points[activePly].x}
            cy={points[activePly].y}
            r={4.6}
            fill="#E8CA68"
            stroke="#09090B"
            strokeWidth="1.5"
          />
        )}
      </svg>
    </div>
  );
};
