import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Home, Calendar, HandCoins, UserCheck, FileText, Landmark, Globe, Volume2, WifiOff, Check, X, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../i18n/i18n';
import SpeakButton from '../components/SpeakButton';
import Toast from '../components/Toast';
import { subscribeSyncStatus } from '../lib/sync';
import { db } from '../lib/db';
import { calculateFundBalance } from '../lib/finance';
import { triggerHaptic, playChime, speak } from '../lib/voice';
import { requestDevicePermissions, isDevicePermissionsGranted } from '../lib/permissions';

export const LANGUAGES = [
  { code: 'hi', label: 'हिन्दी' },
  { code: 'sat', label: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'ho', label: 'ᱦᱳ (Ho)' },
  { code: 'mun', label: 'ᱢᱩᱱᱰᱟᱨᱤ' },
  { code: 'en', label: 'EN' }
];

export default function AppShell({
  currentTab,
  onTabChange,
  group,
  onResetGroup,
  screenNarration = '',
  onBack,
  canGoBack = false,
  children
}) {
  const { t, i18n } = useTranslation();
  const [fundBalance, setFundBalance] = useState(0);
  const [syncState, setSyncState] = useState({ isOnline: true, status: 'unconfigured' });
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(() => !isDevicePermissionsGranted());

  const handleGrantPermissions = async () => {
    triggerHaptic('success');
    const res = await requestDevicePermissions();
    setShowPermissionPrompt(false);
    if (res.success) {
      speak(t('permissions.granted_voice', 'स्पीकर, माइक और कैमरा तैयार हैं'), { lang: i18n.language || 'hi' });
    }
  };

  const currentLangCode = i18n.language || 'hi';
  const currentLangLabel = LANGUAGES.find(l => l.code === currentLangCode)?.label || 'हिन्दी';

  useEffect(() => {
    return subscribeSyncStatus(setSyncState);
  }, []);

  useEffect(() => {
    async function loadBalance() {
      try {
        const targetGroupId = group?.id;
        if (targetGroupId != null) {
          const getByGroupId = async (table) => {
            const direct = await table.where('groupId').equals(targetGroupId).toArray();
            if (direct.length > 0) return direct;
            const alt = typeof targetGroupId === 'string' ? Number(targetGroupId) : String(targetGroupId);
            if (!Number.isNaN(alt)) {
              const fallback = await table.where('groupId').equals(alt).toArray();
              if (fallback.length > 0) return fallback;
            }
            return [];
          };

          const [groupMembers, groupMeetings, groupLoans] = await Promise.all([
            getByGroupId(db.members),
            getByGroupId(db.meetings),
            getByGroupId(db.loans)
          ]);

          const memberIds = new Set(groupMembers.map(m => m.id));
          const meetingIds = new Set(groupMeetings.map(m => m.id));
          const loanIds = new Set(groupLoans.map(l => l.id));

          const [allSavings, allRepayments, allFines] = await Promise.all([
            db.savings.toArray(),
            db.repayments.toArray(),
            db.fines.toArray()
          ]);

          const savings = allSavings.filter(s => (s.groupId === targetGroupId || s.groupId === Number(targetGroupId)) || memberIds.has(s.memberId) || meetingIds.has(s.meetingId));
          const repayments = allRepayments.filter(r => loanIds.has(r.loanId) || memberIds.has(r.memberId) || meetingIds.has(r.meetingId));
          const fines = allFines.filter(f => memberIds.has(f.memberId) || meetingIds.has(f.meetingId));

          const calc = calculateFundBalance({ savings, repayments, loans: groupLoans, fines });
          setFundBalance(calc.fundBalance);
        } else {
          const [savings, repayments, loans, fines] = await Promise.all([
            db.savings.toArray(),
            db.repayments.toArray(),
            db.loans.toArray(),
            db.fines.toArray()
          ]);
          const calc = calculateFundBalance({ savings, repayments, loans, fines });
          setFundBalance(calc.fundBalance);
        }
      } catch (err) {
        console.error('Balance error:', err);
      }
    }
    loadBalance();
    const interval = setInterval(loadBalance, 3000);
    return () => clearInterval(interval);
  }, [currentTab, group?.id]);

  const navItems = [
    { id: 'home', labelKey: 'nav.home', icon: Home },
    { id: 'meeting', labelKey: 'nav.meeting', icon: Calendar },
    { id: 'loans', labelKey: 'nav.loans', icon: HandCoins },
    { id: 'ckyc', labelKey: 'nav.ckyc', icon: UserCheck },
    { id: 'reports', labelKey: 'nav.reports', icon: FileText },
  ];

  const handleNavClick = (tabId) => {
    playChime('tap');
    triggerHaptic('tap');
    onTabChange(tabId);
  };

  const handleSelectLanguage = async (code) => {
    playChime('tap');
    triggerHaptic('tap');
    await changeAppLanguage(code);
    setShowLangMenu(false);

    // Instant audible confirmation in the newly selected language
    const voiceConfirmations = {
      hi: 'हिन्दी भाषा चुनी गई',
      sat: 'ᱥᱟᱱᱛᱟᱲᱤ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱮᱱᱟ',
      ho: 'ᱦᱳ ᱡᱟᱜᱟᱨ ᱵᱟᱪᱷᱟᱣ ᱮᱱᱟ',
      mun: 'ᱢᱩᱱᱰᱟᱨᱤ ᱡᱟᱜᱟᱨ ᱵᱟᱪᱷᱟᱣ ᱮᱱᱟ',
      en: 'Language changed to English'
    };
    speak(voiceConfirmations[code] || 'भाषा बदल दी गई', { lang: code });
  };

  // Derive narration live from current active language
  const activeNarration = t(`narration.${currentTab}`, { defaultValue: screenNarration });

  return (
    <div className="fixed inset-0 w-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col lg:flex-row bg-[#F8F9FA] text-[#0F172A] z-10">
      {/* Desktop Left Sidebar (>= 1024px) - 100% Permanently Static & Fixed */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 bg-[#165A3E] text-white p-6 shadow-xl shrink-0 h-full overflow-hidden z-20 sticky top-0 left-0 select-none">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <img
            src="/logo.png"
            alt="सखीनिधि लोगो"
            className="w-11 h-11 rounded-full object-contain shadow-md shrink-0 bg-white p-0.5"
          />
          <div>
            <h1 className="font-black text-2xl leading-none tracking-tight">सखीनिधि</h1>
            <p className="text-[11px] text-emerald-200 mt-0.5 font-medium">SakhiNidhi • Tribe 2026</p>
          </div>
        </div>

        {/* Group Summary Box */}
        <div className="bg-[#0E3D2A] rounded-2xl p-4 mb-4 border border-emerald-700/50 shrink-0">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black text-amber-300 uppercase tracking-wider">
              समूह (SHG)
            </div>
            {onResetGroup && (
              <button
                type="button"
                onClick={onResetGroup}
                className="text-[10px] text-emerald-200 hover:text-white bg-emerald-800/80 hover:bg-emerald-700 px-2 py-0.5 rounded font-bold transition-all"
              >
                समूह बदलें
              </button>
            )}
          </div>
          <div className="text-base font-black truncate text-white mt-0.5">
            {group?.name || 'सखी मंडल, जमशेदपुर'}
          </div>
          <div className="text-xs text-emerald-200 font-medium">
            {group?.village || 'सुंदरनगर, पूर्वी सिंहभूम'}
          </div>
          <div className="mt-3 pt-3 border-t border-emerald-800 flex items-center justify-between">
            <span className="text-xs text-emerald-300">कोष (Balance):</span>
            <span className="font-black text-amber-300 text-base">₹{fundBalance.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Language Select */}
        <div className="mb-4 shrink-0">
          <div className="text-[11px] font-black text-emerald-200 uppercase tracking-wider mb-2">
            भाषा (Language)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => handleSelectLanguage(l.code)}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all text-center ${
                  currentLangCode === l.code
                    ? 'bg-[#E8892B] text-white shadow-xs'
                    : 'bg-emerald-900/50 hover:bg-emerald-800 text-emerald-100'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-base transition-all text-left ${
                  active
                    ? 'bg-white text-[#165A3E] shadow-sm font-black'
                    : 'text-emerald-100 hover:bg-emerald-800/40'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5] text-[#165A3E]' : 'stroke-[2]'}`} />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}

          {/* Bank Dashboard Link */}
          <button
            type="button"
            onClick={() => handleNavClick('bank')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-base transition-all text-left mt-3 border ${
              currentTab === 'bank'
                ? 'bg-amber-400 text-slate-900 border-amber-300 shadow-sm font-black'
                : 'text-amber-300 border-amber-400/40 hover:bg-amber-400/10'
            }`}
          >
            <Landmark className="w-5 h-5 stroke-[2]" />
            <span>{t('nav.bank')}</span>
          </button>
        </nav>

        {/* Footer Info */}
        <div className="pt-4 border-t border-emerald-800/60 text-xs text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${syncState.isOnline ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
            <span>{syncState.isOnline ? 'Online' : 'Offline Safe'}</span>
          </div>
          <span className="font-mono text-[11px] opacity-75">v1.0.0</span>
        </div>
      </aside>

      {/* Main Content Area - Static Header + Independent Scrolling Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        {/* Mobile / Tablet / Desktop Top Bar - 100% Permanently Static & Pinned */}
        <header className="shrink-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs safe-top-inset sticky top-0">
          <div className="px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 max-w-4xl mx-auto">
            {/* Left: Back Button (if canGoBack) + Group Brand */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              {canGoBack && onBack && (
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  onClick={onBack}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-[#165A3E] flex items-center justify-center border border-slate-200/90 shadow-2xs flex-shrink-0 transition-colors"
                  title="पीछे जाएं (Go Back)"
                >
                  <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                </motion.button>
              )}
              <img
                src="/logo.png"
                alt="सखीनिधि लोगो"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-contain shadow-xs shrink-0 bg-white p-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <h2 className="font-black text-xs sm:text-base leading-tight truncate text-slate-900 max-w-[150px] xs:max-w-[220px] sm:max-w-none">
                    {group?.name || 'सखी मंडल, जमशेदपुर'}
                  </h2>
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      syncState.isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                    }`}
                    title={syncState.isOnline ? 'Online' : 'Offline Safe'}
                  />
                  {onResetGroup && (
                    <button
                      type="button"
                      onClick={onResetGroup}
                      className="text-[8px] sm:text-[9px] font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-1 sm:px-1.5 py-0.5 rounded transition-all flex-shrink-0"
                    >
                      बदलें
                    </button>
                  )}
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 truncate max-w-[150px] xs:max-w-[220px] sm:max-w-none">
                  {group?.village || 'सुंदरनगर, पूर्वी सिंहभूम'}
                </div>
              </div>
            </div>

            {/* Right: Language Pill Dropdown + Speaker */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
              {/* Compact Language Pill */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLangMenu(!showLangMenu)}
                  className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] sm:text-xs flex items-center gap-1 border border-slate-200 transition-all"
                >
                  <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#165A3E]" />
                  <span>{currentLangLabel}</span>
                  <span className="text-[8px] sm:text-[9px] text-slate-400">▼</span>
                </button>

                {showLangMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowLangMenu(false)} />
                    <div className="absolute right-0 top-10 w-36 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50">
                      {LANGUAGES.map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => handleSelectLanguage(l.code)}
                          className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-slate-50 ${
                            currentLangCode === l.code ? 'text-[#165A3E] bg-emerald-50' : 'text-slate-700'
                          }`}
                        >
                          <span>{l.label}</span>
                          {currentLangCode === l.code && <Check className="w-3.5 h-3.5 text-[#165A3E]" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <SpeakButton text={activeNarration} />
            </div>
          </div>

          {/* Permission Prompt Banner for Android Speaker, Mic and Camera */}
          {showPermissionPrompt && (
            <div className="bg-gradient-to-r from-emerald-900 to-[#165A3E] text-white px-3.5 py-1.5 text-xs flex items-center justify-between gap-2 shadow-inner border-t border-emerald-700/60">
              <div className="flex items-center gap-2 min-w-0">
                <Volume2 className="w-4 h-4 text-amber-300 flex-shrink-0 animate-bounce" />
                <span className="truncate text-xs font-bold text-white">
                  {t('permissions.prompt', 'मोबाइल स्पीकर, माइक व कैमरा चालू करें')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleGrantPermissions}
                  className="bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-900 font-black px-2.5 py-1 rounded-xl text-xs shadow-xs"
                >
                  {t('permissions.allow', 'अनुमति दें')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPermissionPrompt(false)}
                  className="text-white/60 hover:text-white p-1 rounded-lg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Show offline banner ONLY when actually offline */}
          {!syncState.isOnline && (
            <div className="bg-[#E8892B] text-white px-4 py-1.5 text-xs font-bold flex items-center justify-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5" />
              <span>{t('common.offline_notice')}</span>
            </div>
          )}
        </header>

        {/* Page Content - ONLY this area scrolls smoothly */}
        <main className="flex-1 w-full overflow-y-auto px-3.5 sm:px-4 py-4 sm:py-6 pb-28 lg:pb-10 overscroll-contain">
          <div className="max-w-4xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< 1024px) - Pinned Dock */}
      <div className="lg:hidden fixed bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 z-40 max-w-lg mx-auto safe-bottom-inset pointer-events-none">
        <nav className="bg-white/95 backdrop-blur-md rounded-[22px] sm:rounded-[26px] p-1 sm:p-1.5 shadow-[0_12px_36px_-6px_rgba(22,90,62,0.18)] border border-slate-200/90 pointer-events-auto">
          <div className="grid grid-cols-5 gap-0.5 sm:gap-1 w-full relative">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative min-h-[46px] sm:min-h-[50px] py-1 px-0.5 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center transition-colors select-none touch-manipulation focus:outline-none min-w-0 ${
                    active
                      ? 'text-[#165A3E] font-black'
                      : 'text-slate-500 hover:text-slate-800 font-semibold'
                  }`}
                >
                  {/* ColorOS Fluid Animated Active Pill Indicator */}
                  {active && (
                    <motion.div
                      layoutId="activeDockPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 bg-emerald-100/90 rounded-xl sm:rounded-2xl border border-emerald-300/60 shadow-xs -z-10"
                    />
                  )}
                  <Icon className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform ${active ? 'stroke-[2.5] scale-110 text-[#165A3E]' : 'stroke-[1.8]'}`} />
                  <span className="text-[8.5px] sm:text-[10px] leading-tight text-center truncate w-full px-0.5 mt-0.5 font-bold">
                    {t(item.labelKey)}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Global Toast */}
      <Toast />
    </div>
  );
}
