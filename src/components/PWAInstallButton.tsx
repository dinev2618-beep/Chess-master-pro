import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
  label?: string;
  onFallback?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
  label = 'Install App',
  onFallback,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted && onFallback) {
        // User dismissed or prompt unavailable
      }
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    onFallback?.();
  };

  if (isInstallable || isIOS || onFallback) {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className={`flex items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap shrink-0 transition-colors ${
            isInstallable
              ? 'gold-button'
              : 'bg-[#1A1812] border border-[#D4AF37]/40 text-[#E8CA68] hover:border-[#D4AF37]'
          } ${compact ? 'h-9 px-3 text-xs' : 'h-11 px-4 text-sm'} ${fullWidth ? 'w-full' : ''}`}
        >
          {isIOS && !isInstallable ? (
            <Share className="h-3.5 w-3.5" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>{label}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-bold text-[#F5F1E8]">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="text-[#A8A092] hover:text-[#F5F1E8]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-[#D2C9B8] leading-relaxed mb-4">
                1. Tap the <strong className="text-[#F5F1E8]">Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong className="text-[#F5F1E8]">Add to Home Screen</strong>.
                <br />
                3. Tap <strong className="text-[#F5F1E8]">Add</strong> to launch CHESS MASTER PRO fullscreen in portrait or landscape.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-xl gold-button text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
