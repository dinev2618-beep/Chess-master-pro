import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, ExternalLink, Smartphone, Store, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Translations } from '../i18n';

interface ApkGuideModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  initialTab?: 'install' | 'apk' | 'playstore';
}

const APK_STEPS = [
  {
    title: '1. Install Capacitor Android packages',
    cmd: 'npm install @capacitor/core @capacitor/cli @capacitor/android',
  },
  {
    title: '2. Initialize Capacitor project',
    cmd: 'npx cap init "CHESS MASTER PRO" "com.chessmasterpro.app" --web-dir=dist',
  },
  {
    title: '3. Build web bundle and add Android platform',
    cmd: 'npm run build && npx cap add android',
  },
  {
    title: '4. Sync web assets into Android Studio project',
    cmd: 'npx cap sync android',
  },
  {
    title: '5. Build installable Android APK',
    cmd: 'cd android && ./gradlew assembleDebug',
  },
];

const PLAYSTORE_STEPS = [
  {
    title: '1. Generate your private upload keystore (keep safely)',
    cmd: 'keytool -genkey -v -keystore chessmaster-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload',
  },
  {
    title: '2. Configure signing inside android/app/build.gradle and build AAB bundle',
    cmd: 'cd android && ./gradlew bundleRelease',
  },
  {
    title: '3. Alternative: Package directly from your live HTTPS PWA via Bubblewrap (TWA)',
    cmd: 'npx @bubblewrap/cli init --manifest https://YOUR_DOMAIN/manifest.webmanifest && npx @bubblewrap/cli build',
  },
  {
    title: '4. Upload signed app bundle (.aab) in Google Play Console',
    cmd: 'android/app/build/outputs/bundle/release/app-release.aab',
  },
];

export const ApkGuideModal: React.FC<ApkGuideModalProps> = ({
  open,
  onClose,
  t,
  initialTab = 'install',
}) => {
  const [tab, setTab] = useState<'install' | 'apk' | 'playstore'>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bundleSizeLabel, setBundleSizeLabel] = useState<string>('~1.8 MB');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      fetch('/api/download-info')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.zipBytes === 'number' && data.zipBytes > 0) {
            const mb = (data.zipBytes / (1024 * 1024)).toFixed(2);
            setBundleSizeLabel(`${mb} MB`);
          }
        })
        .catch(() => {
          // Keep default estimate
        });
    }
  }, [open, initialTab]);

  if (!open) return null;

  const copyCommand = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#3A3732] sm:hidden" />

        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#E8CA68]">
              {tab === 'playstore' ? (
                <Store className="h-5 w-5" />
              ) : tab === 'install' ? (
                <Download className="h-5 w-5" />
              ) : (
                <Smartphone className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F1E8]">
                {tab === 'playstore'
                  ? 'Publish on Google Play Store'
                  : tab === 'install'
                  ? 'Download & Install App'
                  : t.apkGuideTitle}
              </h2>
              <p className="text-xs text-[#A8A092]">
                {tab === 'playstore'
                  ? 'Build a signed Android App Bundle (.aab) and launch on Play Console.'
                  : tab === 'install'
                  ? 'Install directly on Android, iOS, or desktop for instant offline play.'
                  : t.apkGuideSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A8A092] hover:bg-[#1E1D24] hover:text-[#F5F1E8]"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#09090B] border border-[#D4AF37]/20 p-1 mb-5">
          <button
            type="button"
            onClick={() => setTab('install')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'install' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install App</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('apk')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'apk' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Android APK</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('playstore')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'playstore' ? 'bg-[#D4AF37] text-[#09090B]' : 'text-[#A8A092] hover:text-[#F5F1E8]'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Play Store</span>
          </button>
        </div>

        {tab === 'install' && (
          <div className="space-y-4 mb-5">
            <div className="rounded-2xl bg-[#0B0B0E] border border-[#D4AF37]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Chess Master Pro app icon"
                  className="h-14 w-14 rounded-2xl border border-[#D4AF37]/30 shrink-0"
                />
                <div>
                  <p className="font-display text-base font-bold text-[#F5F1E8]">CHESS MASTER PRO</p>
                  <p className="text-xs text-[#A8A092]">
                    100% Free ($0) · Portrait &amp; Landscape · Size:{' '}
                    <span className="font-mono-tabular font-semibold text-emerald-400">{bundleSizeLabel}</span>{' '}
                    (well under 80 MB)
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Already Installed</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl gold-button px-5 text-sm font-semibold shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span>Install Free</span>
                </button>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => copyCommand(window.location.origin, 'app-url')}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1A1921] border border-[#D4AF37]/30 px-4 text-xs font-semibold text-[#F5F1E8] hover:border-[#D4AF37] transition-colors"
              >
                {copiedId === 'app-url' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">App Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#E8CA68]" />
                    <span>Copy Link to Open on Phone</span>
                  </>
                )}
              </button>
              <a
                href="/api/download-app"
                download="chess-master-pro-offline.zip"
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1A1921] border border-[#D4AF37]/40 px-4 text-xs font-semibold text-[#E8CA68] hover:bg-[#23212C] hover:border-[#D4AF37] transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Offline ZIP ({bundleSizeLabel})</span>
              </a>
            </div>

            {!isInstalled && !isInstallable && (
              <div className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/15 p-4 space-y-2.5 text-xs text-[#D2C9B8] leading-relaxed">
                {isIOS ? (
                  <>
                    <p className="font-semibold text-[#E8CA68]">Install Directly on iPhone / iPad ($0)</p>
                    <p>1. Open this link in <strong className="text-[#F5F1E8]">Safari</strong> on your phone.</p>
                    <p>2. Tap the <strong className="text-[#F5F1E8]">Share</strong> button at the bottom of Safari.</p>
                    <p>3. Tap <strong className="text-[#F5F1E8]">Add to Home Screen</strong> → <strong className="text-[#F5F1E8]">Add</strong> ({bundleSizeLabel}, free).</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-[#E8CA68]">Install Directly on Android Phone ($0)</p>
                    <p>1. Open this link directly in <strong className="text-[#F5F1E8]">Chrome</strong> on your phone (not inside a preview window).</p>
                    <p>2. Tap the browser menu (<strong className="text-[#F5F1E8]">⋮</strong>) → <strong className="text-[#F5F1E8]">Install app</strong> (or <strong className="text-[#F5F1E8]">Add to Home screen</strong>).</p>
                    <p>3. Confirm installation — launches fullscreen in portrait or landscape, works offline, only {bundleSizeLabel}.</p>
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#16151C] p-3">
                <p className="font-semibold text-emerald-400 mb-0.5">$0 Total Cost</p>
                <p className="text-[#A8A092]">No subscription and no Play Store fee required.</p>
              </div>
              <div className="rounded-xl bg-[#16151C] p-3">
                <p className="font-semibold text-[#E8CA68] mb-0.5">Ultra-Light ({bundleSizeLabel})</p>
                <p className="text-[#A8A092]">Over 35× smaller than your 80 MB budget.</p>
              </div>
              <div className="rounded-xl bg-[#16151C] p-3">
                <p className="font-semibold text-[#E8CA68] mb-0.5">Portrait &amp; Landscape</p>
                <p className="text-[#A8A092]">AI engine & puzzles work without internet.</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'apk' && (
          <div className="space-y-3 mb-5">
            <div className="rounded-xl bg-[#16140F] border border-emerald-500/35 px-4 py-3 text-xs text-[#EAE2D1] leading-relaxed">
              <strong className="text-emerald-400">Free Automated Signed APK ($0 — No Play Store):</strong>{' '}
              This project includes <code className="font-mono-tabular text-[#E8CA68]">.github/workflows/build-free-apk.yml</code> and{' '}
              <code className="font-mono-tabular text-[#E8CA68]">FREE_APK_DISTRIBUTION.md</code>. Sync to a public GitHub repo and GitHub Actions automatically builds, shrinks, signs, and publishes a shareable download link for <code className="font-mono-tabular text-[#EAE2D1]">chess-master-pro-release.apk</code>.
            </div>
            {APK_STEPS.map((step, idx) => (
              <div key={idx} className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/15 p-3">
                <p className="text-xs font-semibold text-[#E8CA68] mb-1.5">{step.title}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto text-[11px] font-mono-tabular text-[#EAE2D1] whitespace-nowrap py-1">
                    {step.cmd}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand(step.cmd, `apk-${idx}`)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1A1920] text-[#A8A092] hover:text-[#E8CA68] transition-colors"
                    aria-label="Copy command"
                  >
                    {copiedId === `apk-${idx}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
            <div className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/15 p-3 text-xs text-[#D2C9B8] space-y-1 leading-relaxed">
              <p className="font-semibold text-[#E8CA68]">Android Phone Installation Steps:</p>
              <p>1. Download <code className="font-mono-tabular text-[#F5F1E8]">chess-master-pro-release.apk</code> and open it from Files → Downloads.</p>
              <p>2. If asked, tap <strong>Settings → Allow from this source</strong>, then go back.</p>
              <p>3. Tap <strong>Install</strong> — AI/GM engine, 228 puzzles, 88 guides, clocks &amp; themes work offline.</p>
            </div>
            <p className="text-xs text-[#A8A092] leading-relaxed">
              <strong className="text-emerald-400">100% Free ($0) · Typical APK size: 4–10 MB</strong> (well under 80 MB). Local output path: <code className="font-mono-tabular text-[#EAE2D1]">android/app/build/outputs/apk/debug/app-debug.apk</code>. Set <code className="font-mono-tabular text-[#E8CA68]">server.url</code> in <code className="font-mono-tabular text-[#EAE2D1]">capacitor.config.ts</code> only if you want online multiplayer inside the APK instead of 100% offline bundling.
            </p>
          </div>
        )}

        {tab === 'playstore' && (
          <div className="space-y-4 mb-5">
            <div className="rounded-xl bg-[#1A160D] border border-[#D4AF37]/35 px-4 py-3 text-xs text-[#EAE2D1] leading-relaxed">
              <strong className="text-[#E8CA68]">Don&apos;t want to spend money?</strong> Google Play charges a one-time $25 USD developer fee. Use the{' '}
              <button
                type="button"
                onClick={() => setTab('install')}
                className="underline font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Install App ($0, {bundleSizeLabel})
              </button>{' '}
              or{' '}
              <button
                type="button"
                onClick={() => setTab('apk')}
                className="underline font-semibold text-[#E8CA68] hover:text-[#F5F1E8]"
              >
                Free Android APK ($0, 4–12 MB)
              </button>{' '}
              tabs to download and share the app completely free.
            </div>

            <div className="space-y-3">
              {PLAYSTORE_STEPS.map((step, idx) => (
                <div key={idx} className="rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/15 p-3">
                  <p className="text-xs font-semibold text-[#E8CA68] mb-1.5">{step.title}</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 overflow-x-auto text-[11px] font-mono-tabular text-[#EAE2D1] whitespace-nowrap py-1">
                      {step.cmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyCommand(step.cmd, `ps-${idx}`)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1A1920] text-[#A8A092] hover:text-[#E8CA68] transition-colors"
                      aria-label="Copy command"
                    >
                      {copiedId === `ps-${idx}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#16151C] border border-[#D4AF37]/20 p-4">
              <p className="text-xs font-semibold text-[#F5F1E8] mb-2">Ready-to-Submit Play Store Assets</p>
              <ul className="space-y-1.5 text-xs text-[#A8A092]">
                <li>• <strong className="text-[#EAE2D1]">Privacy Policy (Live):</strong>{' '}
                  <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="text-[#E8CA68] underline">
                    /privacy.html
                  </a>
                </li>
                <li>• <strong className="text-[#EAE2D1]">Digital Asset Links (Live):</strong>{' '}
                  <code className="font-mono-tabular text-[#EAE2D1]">/.well-known/assetlinks.json</code> (paste your Play SHA-256 fingerprint after upload)
                </li>
                <li>• <strong className="text-[#EAE2D1]">Configs Generated:</strong>{' '}
                  <code className="font-mono-tabular text-[#E8CA68]">twa-manifest.json</code>,{' '}
                  <code className="font-mono-tabular text-[#E8CA68]">capacitor.config.ts</code> &amp;{' '}
                  <code className="font-mono-tabular text-[#E8CA68]">PLAY_STORE_GUIDE.md</code>
                </li>
                <li>• <strong className="text-[#EAE2D1]">512×512 Icon (Ready):</strong>{' '}
                  <code className="font-mono-tabular text-[#EAE2D1]">/pwa-512x512.png</code> — add a 1024×500 feature graphic &amp; 2–8 screenshots in Play Console.
                </li>
                <li>• Submit the signed <code className="font-mono-tabular text-[#EAE2D1]">.aab</code> to <strong className="text-[#EAE2D1]">Internal Testing</strong> first, then roll out to Production.</li>
              </ul>
            </div>

            <a
              href="https://play.google.com/console"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1C22] border border-[#D4AF37]/40 text-xs font-semibold text-[#E8CA68] hover:bg-[#27252E] transition-colors"
            >
              <span>Open Google Play Console</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl gold-button text-sm font-semibold"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
};
