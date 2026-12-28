import React, { useEffect, useState } from 'react';
import { Award, Box, Check, ExternalLink, Lock, Play, Shield, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { BOARD_THEMES } from '../themes';
import { ACHIEVEMENTS, getRankInfo, type ProgressionState } from '../utils/progression';
import { soundManager } from '../utils/sound';
import type { Translations } from '../i18n';
import type { PlayerProfile, PuzzleProgress, UserSettings } from '../types';

interface ProfileSettingsViewProps {
  profile: PlayerProfile;
  settings: UserSettings;
  t: Translations;
  progression?: ProgressionState;
  puzzleProgress?: PuzzleProgress;
  studiedCount?: number;
  onSaveProfile: (username: string, country: string) => Promise<void>;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onReplayIntro?: () => void;
  onReplayRulesIntro?: () => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  profile,
  settings,
  t,
  progression,
  puzzleProgress,
  studiedCount = 0,
  onSaveProfile,
  onUpdateSettings,
  onReplayIntro,
  onReplayRulesIntro,
}) => {
  const rank = progression ? getRankInfo(progression.xp) : null;
  const unlockedCount = progression ? Object.keys(progression.unlockedAchievements).length : 0;
  const [username, setUsername] = useState(profile.username);
  const [country, setCountry] = useState(profile.country);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [dataClearedFlag, setDataClearedFlag] = useState(false);

  useEffect(() => {
    setUsername(profile.username);
    setCountry(profile.country);
  }, [profile.username, profile.country]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 2) return;
    setSaving(true);
    try {
      await onSaveProfile(username.trim(), country.trim().toUpperCase().slice(0, 2) || 'LK');
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-5 pb-24 lg:pb-12">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F1E8] mb-5">
        {t.profileTitle}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Profile Card & Stats */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/25 p-5">
            <div className="flex items-center gap-4 mb-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E2C15A] to-[#9A7D24] font-display text-2xl font-bold text-[#09090B]">
                {profile.username.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-[#F5F1E8] truncate">{profile.username}</p>
                <p className="font-mono-tabular text-sm font-semibold text-[#E8CA68]">
                  {t.rating}: {profile.rating} · {profile.country}
                </p>
                {rank && (
                  <p className="text-xs text-[#D2C9B8] mt-0.5">
                    Level {rank.level} · {rank.title}
                  </p>
                )}
              </div>
            </div>

            {progression && rank && (
              <div className="mb-5">
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="font-medium text-[#E8CA68]">XP Progress</span>
                  <span className="font-mono-tabular text-[#D2C9B8]">
                    {progression.xp} XP
                    {rank.xpForNextLevel > 0 ? ` · ${rank.xpIntoLevel}/${rank.xpForNextLevel} to Lvl ${rank.level + 1}` : ' · Max Rank'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#09090B] border border-[#D4AF37]/20">
                  <div
                    className="h-full bg-gradient-to-r from-[#D4AF37] via-[#F6E5A6] to-[#E8CA68] transition-all duration-300"
                    style={{ width: `${rank.progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center pt-4 border-t border-[#D4AF37]/15 mb-5">
              <div>
                <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8]">{profile.wins}</p>
                <p className="text-[11px] text-[#A8A092]">{t.wins}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8]">{profile.losses}</p>
                <p className="text-[11px] text-[#A8A092]">{t.losses}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-lg font-bold text-[#F5F1E8]">{profile.draws}</p>
                <p className="text-[11px] text-[#A8A092]">{t.draws}</p>
              </div>
              <div>
                <p className="font-mono-tabular text-lg font-bold text-[#E8CA68]">{profile.streak}</p>
                <p className="text-[11px] text-[#A8A092]">{t.streak}</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#A8A092] mb-1">{t.playerName}</label>
                <input
                  type="text"
                  value={username}
                  maxLength={22}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#09090B] border border-[#D4AF37]/25 px-3.5 text-sm text-[#F5F1E8] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A8A092] mb-1">{t.country}</label>
                <input
                  type="text"
                  value={country}
                  maxLength={2}
                  onChange={(e) => setCountry(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="LK"
                  className="w-full h-11 rounded-xl bg-[#09090B] border border-[#D4AF37]/25 px-3.5 font-mono-tabular text-sm uppercase text-[#F5F1E8] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <button
                type="submit"
                disabled={saving || username.trim().length < 2}
                className="w-full h-11 rounded-xl gold-button text-sm font-semibold flex items-center justify-center gap-2"
              >
                {savedFlag ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{t.profileSaved}</span>
                  </>
                ) : (
                  <span>{t.saveProfile}</span>
                )}
              </button>
            </form>
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="press-scale mt-3 w-full h-10 rounded-xl bg-[#1A1921] border border-[#D4AF37]/30 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Replay Intro Animation</span>
              </button>
            )}
            {onReplayRulesIntro && (
              <button
                type="button"
                onClick={onReplayRulesIntro}
                className="press-scale mt-2 w-full h-10 rounded-xl bg-[#1A1921] border border-[#D4AF37]/20 text-xs font-semibold text-[#D2C9B8] hover:text-[#F5F1E8] hover:border-[#D4AF37]/50 flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Rules Intro (EN / සි / த)</span>
              </button>
            )}
          </div>
        </div>

        {/* Settings: Language, Themes, Toggles */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Language */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
            <h2 className="text-sm font-semibold text-[#F5F1E8] mb-3">{t.language}</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'en' })}
                className={`h-11 rounded-xl text-sm font-semibold border transition-colors ${
                  settings.language === 'en'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                    : 'bg-[#19181E] border-transparent text-[#A8A092]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ language: 'si' })}
                className={`h-11 rounded-xl text-sm font-semibold border transition-colors ${
                  settings.language === 'si'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                    : 'bg-[#19181E] border-transparent text-[#A8A092]'
                }`}
              >
                සිංහල (Sinhala)
              </button>
            </div>
          </div>

          {/* Board Theme Swatches */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
            <h2 className="text-sm font-semibold text-[#F5F1E8] mb-3">{t.boardTheme}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BOARD_THEMES.map((th) => {
                const active = settings.boardTheme === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onUpdateSettings({ boardTheme: th.id })}
                    className={`flex flex-col items-start gap-2 rounded-xl p-2.5 border transition-colors ${
                      active
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                        : 'bg-[#19181E] border-transparent hover:border-[#D4AF37]/30'
                    }`}
                  >
                    <div className="grid grid-cols-4 w-full h-7 overflow-hidden rounded-md border border-black/30">
                      <div style={{ backgroundColor: th.lightSquare }} />
                      <div style={{ backgroundColor: th.darkSquare }} />
                      <div style={{ backgroundColor: th.lightSquare }} />
                      <div style={{ backgroundColor: th.darkSquare }} />
                    </div>
                    <span className="text-xs font-medium text-[#F5F1E8] truncate w-full text-left">
                      {settings.language === 'si' ? th.nameSi : th.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Board Mode (2D / 3D) */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
            <h2 className="text-sm font-semibold text-[#F5F1E8] mb-3 flex items-center gap-2">
              <Box className="h-4 w-4 text-[#E8CA68]" />
              <span>Board Style</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ boardMode: '2d' })}
                className={`h-11 rounded-xl text-sm font-semibold border transition-colors ${
                  settings.boardMode !== '3d'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                    : 'bg-[#19181E] border-transparent text-[#A8A092]'
                }`}
              >
                2D Classic Board
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ boardMode: '3d' })}
                className={`h-11 rounded-xl text-sm font-semibold border transition-colors ${
                  settings.boardMode === '3d'
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E8CA68]'
                    : 'bg-[#19181E] border-transparent text-[#A8A092]'
                }`}
              >
                3D Realistic Board
              </button>
            </div>
          </div>

          {/* Preferences Toggles */}
          <div className="rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5 divide-y divide-[#D4AF37]/10">
            {[
              {
                key: 'soundEnabled' as const,
                label: t.soundEffects,
                icon: settings.soundEnabled ? <Volume2 className="h-4 w-4 text-[#E8CA68]" /> : <VolumeX className="h-4 w-4 text-[#756F64]" />,
              },
              { key: 'showCoordinates' as const, label: t.coordinates },
              { key: 'showLegalMoves' as const, label: t.legalMoveHints },
              { key: 'autoFlipLocal' as const, label: t.autoFlip },
              { key: 'showEvalBar' as const, label: t.showEvalBar },
            ].map((item) => {
              const checked = settings[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onUpdateSettings({ [item.key]: !checked })}
                  className="flex w-full items-center justify-between py-3.5 first:pt-0 last:pb-0 text-left"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#F5F1E8]">
                    {item.icon}
                    {item.label}
                  </span>
                  <span
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      checked ? 'bg-[#D4AF37]' : 'bg-[#2A2832]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#09090B] transition-transform ${
                        checked ? 'translate-x-5.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
            <div className="pt-3.5 flex items-center justify-between gap-2">
              <span className="text-xs text-[#A8A092]">Preview move &amp; checkmate sound</span>
              <button
                type="button"
                disabled={!settings.soundEnabled}
                onClick={() => soundManager.checkmate()}
                className="press-scale h-9 rounded-lg bg-[#1A1921] border border-[#D4AF37]/25 px-3 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] disabled:opacity-40 transition-colors"
              >
                Test Sound
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Achievements Showcase Grid */}
      {progression && puzzleProgress && (
        <div className="mt-6 rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-lg font-bold text-[#F5F1E8] flex items-center gap-2">
              <Award className="h-5 w-5 text-[#E8CA68]" />
              <span>Achievements</span>
            </h2>
            <span className="font-mono-tabular text-xs font-semibold text-[#E8CA68]">
              {unlockedCount} / {ACHIEVEMENTS.length} Unlocked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = Boolean(progression.unlockedAchievements[ach.id]);
              const currentVal = Math.min(ach.target, ach.getProgress(progression, puzzleProgress, studiedCount));
              const pct = Math.round((currentVal / ach.target) * 100);
              return (
                <div
                  key={ach.id}
                  className={`rounded-xl p-3.5 border transition-colors ${
                    unlocked
                      ? 'bg-[#1B1810] border-[#D4AF37]/50'
                      : 'bg-[#0C0C0F] border-[#D4AF37]/12 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className={`text-xs font-bold ${unlocked ? 'text-[#F6E5A6]' : 'text-[#D2C9B8]'}`}>
                      {ach.title}
                    </p>
                    <span className="text-[10px] font-mono-tabular text-[#E8CA68] shrink-0">
                      {unlocked ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400">
                          <Check className="h-3 w-3" /> +{ach.xpReward} XP
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[#756F64]">
                          <Lock className="h-3 w-3" /> +{ach.xpReward} XP
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A8A092] leading-snug mb-2.5">{ach.description}</p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C1B22]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        unlocked ? 'bg-gradient-to-r from-[#D4AF37] to-[#F6E5A6]' : 'bg-[#D4AF37]/45'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-right font-mono-tabular text-[10px] text-[#756F64]">
                    {currentVal} / {ach.target}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Privacy Policy, Data Deletion & App Info (Google Play Store Compliance) */}
      <div className="mt-6 rounded-2xl bg-[#121216] border border-[#D4AF37]/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#F5F1E8] flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#E8CA68]" />
              <span>Privacy Policy &amp; App Info</span>
            </h2>
            <p className="text-xs text-[#A8A092] mt-1">
              CHESS MASTER PRO v1.0.0 · 228 Puzzles · 88 Guides · Offline Ready · Portrait &amp; Landscape
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="press-scale flex h-10 items-center gap-1.5 rounded-xl bg-[#1A1921] border border-[#D4AF37]/30 px-3.5 text-xs font-semibold text-[#E8CA68] hover:border-[#D4AF37] transition-colors"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Privacy Policy</span>
            </button>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="press-scale flex h-10 items-center gap-1.5 rounded-xl bg-[#1A1921] border border-[#D4AF37]/20 px-3.5 text-xs font-semibold text-[#D2C9B8] hover:border-[#D4AF37]/50 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Page</span>
            </a>
            {!confirmClearData ? (
              <button
                type="button"
                onClick={() => setConfirmClearData(true)}
                className="press-scale flex h-10 items-center gap-1.5 rounded-xl bg-[#1A1921] border border-red-500/25 px-3.5 text-xs font-semibold text-red-300 hover:border-red-500/60 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{dataClearedFlag ? 'Data Cleared' : 'Clear Local Data'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem('cmp_local_games_v1');
                      localStorage.removeItem('cmp_puzzles_v1');
                      localStorage.removeItem('cmp_studied_strategies_v1');
                      localStorage.removeItem('cmp_progression_v1');
                    } catch {
                      // ignore storage errors
                    }
                    setConfirmClearData(false);
                    setDataClearedFlag(true);
                    window.setTimeout(() => setDataClearedFlag(false), 2600);
                  }}
                  className="h-10 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearData(false)}
                  className="h-10 rounded-xl bg-[#24232A] px-3 text-xs font-medium text-[#F5F1E8]"
                >
                  {t.cancel}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-App Privacy Policy Modal */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/82 backdrop-blur-sm p-4"
          onClick={() => setPrivacyOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[86vh] overflow-y-auto rounded-2xl bg-[#121216] border border-[#D4AF37]/40 p-5 sm:p-6 shadow-2xl space-y-4 text-xs sm:text-sm text-[#D2C9B8] leading-relaxed"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#E8CA68]">
                  Privacy Policy — CHESS MASTER PRO
                </h3>
                <p className="text-[11px] text-[#A8A092]">Effective date: December 28, 2026</p>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A8A092] hover:bg-[#1E1D24] hover:text-[#F5F1E8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p>
              CHESS MASTER PRO respects your privacy. This policy explains what data the app stores
              when you play against the AI, play locally, solve the 228 offline puzzles, study the
              88 strategy lessons, or join online multiplayer rooms.
            </p>
            <div>
              <h4 className="font-semibold text-[#F5F1E8] mb-1">1. Information Stored</h4>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Player Profile:</strong> Display name, optional country code, rating, win/loss/draw stats, and streak.</li>
                <li><strong>Games &amp; Analysis:</strong> Saved PGN/FEN games, clocks, illegal-move counts, and analysis reports stored locally on your device (and synced when online).</li>
                <li><strong>Online Room Chat:</strong> Short messages sent inside multiplayer rooms are relayed live to your opponent.</li>
                <li><strong>Preferences &amp; Progress:</strong> Language, sound, board theme, 2D/3D mode, puzzle progress, and studied lessons stored locally.</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-[#F5F1E8] mb-1">2. No Trackers or Sensitive Permissions</h4>
              <p>
                We do <strong>not</strong> sell personal data, display third-party ads, run tracking SDKs,
                or request camera, microphone, contacts, or precise GPS location permissions.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#F5F1E8] mb-1">3. Data Deletion &amp; Contact</h4>
              <p>
                Delete saved games in History, tap <strong>Clear Local Data</strong> in Settings, or clear
                app storage on your device at any time. No email or password is required to play.
                Contact: <a href="mailto:dinev2618@gmail.com" className="text-[#E8CA68] underline">dinev2618@gmail.com</a>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrivacyOpen(false)}
              className="w-full h-10 rounded-xl gold-button text-xs font-semibold"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
