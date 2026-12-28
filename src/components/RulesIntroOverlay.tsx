import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ChevronRight, Clock, EyeOff, RefreshCw, ShieldCheck, X } from 'lucide-react';

interface RulesIntroOverlayProps {
  onFinish: () => void;
}

type IntroLang = 'en' | 'si' | 'ta';

interface RuleItem {
  icon: 'eye' | 'alert' | 'repeat';
  title: string;
  desc: string;
  accent: string;
}

interface LangSlide {
  id: IntroLang;
  tabLabel: string;
  kicker: string;
  heading: string;
  skipLabel: string;
  nextLabel: string;
  startLabel: string;
  fontClass: string;
  rules: RuleItem[];
}

const TOTAL_READ_SECONDS = 60;

const SLIDES: LangSlide[] = [
  {
    id: 'en',
    tabLabel: 'English',
    kicker: 'CHESS MASTER PRO',
    heading: 'Match Rules',
    skipLabel: 'Skip',
    nextLabel: 'Next',
    startLabel: 'Play Now',
    fontClass: '',
    rules: [
      {
        icon: 'eye',
        title: 'No Check Indicator',
        desc: 'Checks are hidden visually and audibly. Stay sharp and spot threats yourself.',
        accent: 'text-[#E8CA68] border-[#D4AF37]/35 bg-[#D4AF37]/10',
      },
      {
        icon: 'alert',
        title: '2 Illegal Moves = Loss',
        desc: 'Your 1st illegal move gives a 1/2 warning. A 2nd illegal move ends the match in a loss.',
        accent: 'text-red-300 border-red-500/35 bg-red-500/10',
      },
      {
        icon: 'repeat',
        title: 'Threefold Repetition = Draw',
        desc: 'If the exact same position occurs 3 times, the match automatically ends in a draw.',
        accent: 'text-sky-300 border-sky-400/35 bg-sky-400/10',
      },
    ],
  },
  {
    id: 'si',
    tabLabel: 'සිංහල',
    kicker: 'CHESS MASTER PRO',
    heading: 'තරඟ නීති',
    skipLabel: 'මඟ හරින්න',
    nextLabel: 'ඊළඟ',
    startLabel: 'ක්‍රීඩා කරන්න',
    fontClass: 'font-sinhala',
    rules: [
      {
        icon: 'eye',
        title: 'චෙක් සලකුණ සැඟවී ඇත',
        desc: 'චෙක් අවස්ථා දෘශ්‍ය හෝ ශබ්ද ලෙස නොපෙන්වයි. අවධානයෙන් පුවරුව නිරීක්ෂණය කරන්න.',
        accent: 'text-[#E8CA68] border-[#D4AF37]/35 bg-[#D4AF37]/10',
      },
      {
        icon: 'alert',
        title: 'නීති විරෝධී චලන 2 = පරාජය',
        desc: 'පළමු වරට 1/2 අනතුරු ඇඟවීමක් ලැබේ. දෙවන වරට තරඟය පරාජයෙන් අවසන් වේ.',
        accent: 'text-red-300 border-red-500/35 bg-red-500/10',
      },
      {
        icon: 'repeat',
        title: 'තුන්වරක් නැවතීම = සමයි',
        desc: 'එකම පිහිටීම තුන්වරක් ඇතිවුවහොත්, තරඟය ස්වයංක්‍රීයව සම වීමෙන් අවසන් වේ.',
        accent: 'text-sky-300 border-sky-400/35 bg-sky-400/10',
      },
    ],
  },
  {
    id: 'ta',
    tabLabel: 'தமிழ்',
    kicker: 'CHESS MASTER PRO',
    heading: 'ஆட்ட விதிகள்',
    skipLabel: 'தவிர்',
    nextLabel: 'அடுத்து',
    startLabel: 'விளையாடு',
    fontClass: 'font-tamil',
    rules: [
      {
        icon: 'eye',
        title: 'செக் குறி மறைக்கப்பட்டுள்ளது',
        desc: 'செக் நிலைகள் திரையிலும் ஒலியிலும் காட்டப்படாது. கவனமாக பலகையைக் கண்காணிக்கவும்.',
        accent: 'text-[#E8CA68] border-[#D4AF37]/35 bg-[#D4AF37]/10',
      },
      {
        icon: 'alert',
        title: '2 தவறான நகர்வுகள் = தோல்வி',
        desc: 'முதல் தவறுக்கு 1/2 எச்சரிக்கை கிடைக்கும். இரண்டாவது தவறில் ஆட்டம் தோல்வியில் முடியும்.',
        accent: 'text-red-300 border-red-500/35 bg-red-500/10',
      },
      {
        icon: 'repeat',
        title: 'மூன்று முறை மீண்டும் = சமநிலை',
        desc: 'அதே நிலை மூன்று முறை வந்தால், ஆட்டம் தானாகவே சமநிலையில் முடிவடையும்.',
        accent: 'text-sky-300 border-sky-400/35 bg-sky-400/10',
      },
    ],
  },
];

function renderRuleIcon(icon: RuleItem['icon']) {
  if (icon === 'eye') return <EyeOff className="h-5 w-5" />;
  if (icon === 'alert') return <AlertTriangle className="h-5 w-5" />;
  return <RefreshCw className="h-5 w-5" />;
}

export const RulesIntroOverlay: React.FC<RulesIntroOverlayProps> = ({ onFinish }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_READ_SECONDS);
  const [exiting, setExiting] = useState(false);

  const handleClose = useCallback(() => {
    setExiting((prev) => {
      if (prev) return true;
      window.setTimeout(onFinish, 260);
      return true;
    });
  }, [onFinish]);

  useEffect(() => {
    if (exiting) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          handleClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [exiting, handleClose]);

  const handleSelectTab = (idx: number) => {
    setActiveIndex(idx);
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      setActiveIndex((i) => i + 1);
    } else {
      handleClose();
    }
  };

  const slide = SLIDES[activeIndex];
  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <div
      className={`fixed inset-0 z-[105] flex items-center justify-center bg-[#07070A]/94 backdrop-blur-md p-4 transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Game Rules Introduction"
    >
      {/* Subtle ambient golden glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(212,175,55,0.16) 0%, rgba(9,9,11,0) 58%)',
        }}
      />

      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[#111115]/95 border border-[#D4AF37]/35 shadow-2xl overflow-hidden rules-card-enter">
        {/* Continuous 1-minute reading progress bar */}
        <div className="px-5 pt-4">
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#24232A]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F6E5A6] to-[#E8CA68] transition-all duration-1000 ease-linear"
              style={{ width: `${(secondsLeft / TOTAL_READ_SECONDS) * 100}%` }}
            />
          </div>
        </div>

        {/* Header with language tabs & Skip button */}
        <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-[#D4AF37]/15">
          <div className="flex items-center gap-1 rounded-xl bg-[#09090B] p-1 border border-[#D4AF37]/20">
            {SLIDES.map((s, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectTab(idx)}
                  className={`px-2.5 sm:px-3 h-8 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#D4AF37] text-[#09090B] shadow-sm'
                      : 'text-[#A8A092] hover:text-[#F5F1E8]'
                  }`}
                >
                  {s.tabLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="press-scale inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A1920] border border-[#D4AF37]/25 px-3 text-xs font-semibold text-[#D2C9B8] hover:text-[#F5F1E8] hover:border-[#D4AF37]/60 transition-colors shrink-0"
          >
            <span>{slide.skipLabel}</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Animated slide body */}
        <div key={slide.id} className={`px-5 py-5 sm:px-6 sm:py-6 ${slide.fontClass}`}>
          <div className="flex items-center gap-2.5 mb-4 rules-item-enter" style={{ animationDelay: '0ms' }}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#E8CA68]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.18em] text-[#E8CA68]/85">
                {slide.kicker}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5F1E8] leading-tight">
                {slide.heading}
              </h2>
            </div>
          </div>

          <div className="space-y-2.5">
            {slide.rules.map((rule, idx) => (
              <div
                key={rule.icon}
                className="rules-item-enter flex items-start gap-3 rounded-2xl bg-[#18171D]/90 border border-[#D4AF37]/15 p-3.5"
                style={{ animationDelay: `${70 + idx * 90}ms` }}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${rule.accent}`}
                >
                  {renderRuleIcon(rule.icon)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F5F1E8] leading-snug">
                    {rule.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#C7BFAE] leading-relaxed">
                    {rule.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer controls */}
        <div className="flex items-center justify-between gap-3 px-5 pb-5 pt-1 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {SLIDES.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeIndex ? 'w-5 bg-[#E8CA68]' : 'w-1.5 bg-[#3B3844]'
                  }`}
                />
              ))}
            </div>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-medium text-[#A8A092]">
              <Clock className="h-3 w-3 text-[#E8CA68]" />
              {secondsLeft}s
            </span>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="press-scale inline-flex h-10 items-center gap-1.5 rounded-xl gold-button px-5 text-xs font-bold whitespace-nowrap"
          >
            <span>{isLast ? slide.startLabel : slide.nextLabel}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
