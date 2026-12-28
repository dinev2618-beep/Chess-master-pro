import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-950/90 border border-amber-500/45 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode — board, AI, 228 puzzles &amp; 88 guides ready.</span>
    </div>
  );
};
