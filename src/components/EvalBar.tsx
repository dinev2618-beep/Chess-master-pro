import React from 'react';
import { evalToWhitePercent, formatEvalScore } from '../utils/format';

interface EvalBarProps {
  evalCp: number;
  mate?: number | null;
  orientation?: 'w' | 'b';
  className?: string;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  evalCp,
  mate = null,
  orientation = 'w',
  className = '',
}) => {
  const whitePct = evalToWhitePercent(evalCp, mate);
  const label = formatEvalScore(evalCp, mate);
  const whiteLeading = mate !== null ? mate > 0 : evalCp >= 0;

  return (
    <div
      className={`relative flex w-5 sm:w-6 shrink-0 flex-col overflow-hidden rounded-md border border-[#D4AF37]/25 bg-[#1B1A1F] select-none ${className}`}
      title={`Evaluation: ${label}`}
      aria-label={`Position evaluation ${label}`}
    >
      {/* Top portion depending on orientation */}
      {orientation === 'w' ? (
        <>
          <div className="w-full bg-[#19181D] transition-all duration-300" style={{ height: `${100 - whitePct}%` }} />
          <div className="w-full bg-[#EAE2D1] transition-all duration-300" style={{ height: `${whitePct}%` }} />
        </>
      ) : (
        <>
          <div className="w-full bg-[#EAE2D1] transition-all duration-300" style={{ height: `${whitePct}%` }} />
          <div className="w-full bg-[#19181D] transition-all duration-300" style={{ height: `${100 - whitePct}%` }} />
        </>
      )}

      {/* Eval Numeric Label */}
      <span
        className={`pointer-events-none absolute left-0 right-0 text-center text-[8px] sm:text-[9px] font-bold font-mono-tabular ${
          (whiteLeading && orientation === 'w') || (!whiteLeading && orientation === 'b')
            ? 'bottom-1 text-[#111014]'
            : 'top-1 text-[#F5F1E8]'
        }`}
      >
        {label.replace('+', '')}
      </span>
    </div>
  );
};
