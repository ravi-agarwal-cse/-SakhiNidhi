import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  WifiOff,
  Volume2,
  Users,
  CheckCircle2,
  Smartphone,
  Landmark,
  ShieldCheck,
  FileText,
  CreditCard,
  Sparkles,
  Sun,
  Moon,
  Menu,
  X,
  ChevronDown,
  Star,
  Quote,
  Send,
  Lock
} from 'lucide-react';
import { showToast } from '../lib/toast';
import { playChime, triggerHaptic } from '../lib/voice';

// GPU-friendly Spring Transition
const springTransition = {
  type: 'spring',
  stiffness: 300,
  damping: 24,
  mass: 0.8,
};

export default function LandingPage({ onDownload: _onDownload, onOpenBankSecret, onPreviewApp }) {
  const [activePreviewTab, setActivePreviewTab] = useState('meeting');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  // Theme toggle with localStorage persistence
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sakhinidhi_theme');
      if (saved) return saved === 'dark';
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('sakhinidhi_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sakhinidhi_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => {
    triggerHaptic('tap');
    setIsDark(prev => !prev);
  };

  // Direct APK Download Handler
  const handleDirectApkDownload = () => {
    playChime('cash');
    triggerHaptic('success');
    showToast('Android APK डाउनलोड शुरू हो रहा है...', 'success');
    const link = document.createElement('a');
    link.href = 'https://github.com/Arch-rival01/SakhiNidhi/releases/download/latest/SakhiNidhi.apk';
    link.download = 'SakhiNidhi.apk';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) {
      showToast('कृपया एक मान्य ईमेल दर्ज करें', 'error');
      return;
    }
    triggerHaptic('success');
    setIsSubscribed(true);
    showToast('सखीनिधि समाचार पत्र के लिए धन्यवाद!', 'success');
    setNewsletterEmail('');
  };

  // Meeting Roll Call interactive mockup state
  const [mockAttendance, setMockAttendance] = useState([
    { id: 1, name: 'सीता मुर्मू', present: true, savings: 100 },
    { id: 2, name: 'पार्वती हेम्ब्रम', present: true, savings: 100 },
    { id: 3, name: 'सुनीता पटेल', present: true, savings: 100 },
    { id: 4, name: 'मालोती बेसरा', present: true, savings: 100 },
  ]);

  const toggleAttendance = (id) => {
    triggerHaptic('tap');
    setMockAttendance(prev =>
      prev.map(m => (m.id === id ? { ...m, present: !m.present } : m))
    );
  };

  const totalCollected = mockAttendance.reduce(
    (sum, m) => sum + (m.present ? m.savings : 0),
    0
  );
  const presentCount = mockAttendance.filter(m => m.present).length;

  return (
    <div className="min-h-screen aquamorphic-bg text-slate-800 dark:text-slate-100 font-sans selection:bg-[#165A3E] selection:text-white relative overflow-x-clip transition-colors duration-200">
      {/* 1. STICKY NAVBAR */}
      <header className="sticky top-0 z-50 w-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
          {/* Brand Logo & Title */}
          <a href="#" className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E] rounded-xl p-1">
            <img
              src="/logo.png"
              alt="सखीनिधि लोगो"
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-contain shrink-0 bg-white p-0.5 shadow-sm border border-emerald-600/20 group-hover:scale-105 transition-transform"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xl sm:text-2xl text-[#165A3E] dark:text-emerald-400 leading-none tracking-tight">
                  सखीनिधि
                </span>
                <span className="font-extrabold text-base sm:text-lg text-[#E8892B] dark:text-amber-400 leading-none">
                  (SakhiNidhi)
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium tracking-wide">
                ग्रामीण वित्तीय समावेशन • Idea Tribe 2026
              </p>
            </div>
          </a>

          {/* Desktop Navigation Links (>= 768px) */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8 font-semibold text-sm text-slate-600 dark:text-slate-300">
            <a
              href="#about"
              className="hover:text-[#165A3E] dark:hover:text-emerald-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E] rounded-md px-1 py-0.5"
            >
              मिशन (About)
            </a>
            <a
              href="#features"
              className="hover:text-[#165A3E] dark:hover:text-emerald-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E] rounded-md px-1 py-0.5"
            >
              सुविधाएं (Features)
            </a>
            <a
              href="#testimonials"
              className="hover:text-[#165A3E] dark:hover:text-emerald-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E] rounded-md px-1 py-0.5"
            >
              अनुभव (Stories)
            </a>
            <a
              href="#faq"
              className="hover:text-[#165A3E] dark:hover:text-emerald-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E] rounded-md px-1 py-0.5"
            >
              प्रश्नोत्तरी (FAQ)
            </a>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E]"
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={isDark ? "लाइट थीम (Light Mode)" : "डार्क थीम (Dark Mode)"}
            >
              {isDark ? <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />}
            </button>

            {/* Launch Browser Demo */}
            <button
              type="button"
              onClick={onPreviewApp}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-50 dark:bg-emerald-950/60 text-[#165A3E] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>डेमो (Demo)</span>
            </button>

            {/* Direct APK Download CTA */}
            <button
              type="button"
              onClick={handleDirectApkDownload}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-[#165A3E] to-[#1a6646] hover:from-[#0E3F2B] hover:to-[#165A3E] text-white shadow-sm hover:shadow-md transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>डाउनलोड APK</span>
            </button>

            {/* Mobile Hamburger Menu Toggle (< 768px) */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E]"
              aria-expanded={isMobileMenuOpen}
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 pt-3 pb-6 space-y-3"
            >
              <div className="flex flex-col space-y-2 text-base font-semibold text-slate-700 dark:text-slate-200">
                <a
                  href="#about"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  मिशन व प्रभाव (Mission)
                </a>
                <a
                  href="#features"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  सुविधाएं (Features)
                </a>
                <a
                  href="#testimonials"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  सफलता की कहानियां (Stories)
                </a>
                <a
                  href="#faq"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  अक्सर पूछे जाने वाले सवाल (FAQ)
                </a>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onPreviewApp();
                  }}
                  className="w-full py-2.5 rounded-xl font-bold text-sm bg-emerald-50 dark:bg-emerald-950/60 text-[#165A3E] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>ब्राउज़र में डेमो चलाएं (Try Web Demo)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleDirectApkDownload();
                  }}
                  className="w-full py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#165A3E] to-[#1a6646] text-white flex items-center justify-center gap-2 shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>डाउनलोड एंड्रॉइड APK (Download APK)</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative pt-10 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Headline & Value Proposition */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-5 sm:space-y-6">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/90 dark:bg-emerald-950/80 text-[#165A3E] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm font-bold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#E8892B] animate-pulse" />
              <span>🇮🇳 Idea Tribe 2026 • Rural Women Financial Inclusion</span>
            </div>

            {/* Bilingual Headline */}
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.15]">
                Offline-First Accounting for{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#165A3E] via-[#1a704a] to-[#E8892B] dark:from-emerald-400 dark:to-amber-400">
                  Rural Women SHGs
                </span>
              </h1>
              <p className="text-xl sm:text-2xl font-bold text-[#E8892B] dark:text-amber-400">
                ग्रामीण महिला सखी मंडलों का डिजिटल बहीखाता
              </p>
            </div>

            {/* Supporting Description */}
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              100% ऑफ़लाइन कार्यप्रणाली, 5 स्थानीय भाषाओं (संथाली ओल चिकी, हो, मुंडारी, हिंदी, अंग्रेजी) में आवाज सहायता, तथा नाबार्ड एवं बैंक क्रेडिट लिंकेज हेतु पारदर्शी स्वचालित बहीखाता प्रणाली। शून्य सर्वर लागत, शत-प्रतिशत वित्तीय स्वायत्तता।
            </p>

            {/* 2 Primary CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-2">
              <button
                type="button"
                onClick={handleDirectApkDownload}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl text-base font-black bg-gradient-to-r from-[#E8892B] to-[#d97706] hover:from-[#d97706] hover:to-[#b45309] text-white shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2.5 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Download className="w-5 h-5 stroke-[2.5]" />
                <span>Download Android APK</span>
              </button>
              <button
                type="button"
                onClick={onPreviewApp}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl text-base font-bold bg-white dark:bg-slate-800 text-[#165A3E] dark:text-emerald-400 border-2 border-[#165A3E]/30 dark:border-emerald-700/50 hover:bg-emerald-50 dark:hover:bg-slate-700 shadow-sm flex items-center justify-center gap-2.5 transition-all"
              >
                <Smartphone className="w-5 h-5" />
                <span>Try Demo in Browser</span>
              </button>
            </div>

            {/* Trust Badges */}
            <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <WifiOff className="w-4 h-4 text-[#165A3E] dark:text-emerald-400" />
                <span>100% Offline Dexie</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#E8892B] dark:text-amber-400" />
                <span>5 Dialect Voice Assist</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Triple Confirmation</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>NABARD Ready</span>
              </div>
            </div>
          </div>

          {/* Right Column: Realistic Interactive Smartphone Mockup */}
          <div className="lg:col-span-5 flex justify-center w-full min-w-0">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={springTransition}
              className="relative w-full max-w-[320px] sm:max-w-[360px] bg-slate-900 p-3 sm:p-3.5 rounded-[44px] shadow-2xl border-4 border-slate-800 ring-2 ring-slate-700/40 mx-auto"
            >
              {/* Phone Speaker & Notch */}
              <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-2 flex items-center justify-center">
                <div className="w-10 h-1 bg-slate-700 rounded-full" />
              </div>

              {/* Phone Screen Container */}
              <div className="bg-[#F8F9FA] dark:bg-slate-950 rounded-[32px] overflow-hidden border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-left pt-3 pb-3">
                {/* Phone Header Bar with Official Logo */}
                <div className="bg-gradient-to-r from-[#165A3E] to-[#1a6646] text-white px-3.5 py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src="/logo.png"
                      alt="Logo"
                      className="w-7 h-7 rounded-full object-contain shrink-0 bg-white p-0.5 shadow-xs"
                    />
                    <div className="min-w-0">
                      <div className="font-black text-xs leading-none truncate">सखी मंडल, जमशेदपुर</div>
                      <div className="text-[9px] text-emerald-200 mt-0.5 truncate">सुंदरनगर • 12 सदस्य</div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" title="Offline Active" />
                </div>

                {/* Mockup Interactive Tab Switcher */}
                <div className="p-3 space-y-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-200/90 dark:bg-slate-800 rounded-xl text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    <button
                      type="button"
                      onClick={() => setActivePreviewTab('meeting')}
                      className={`flex-1 py-1.5 rounded-lg text-center transition-all ${
                        activePreviewTab === 'meeting'
                          ? 'bg-white dark:bg-slate-700 text-[#165A3E] dark:text-emerald-300 shadow-xs'
                          : 'hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      बैठक (Meeting)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePreviewTab('loans')}
                      className={`flex-1 py-1.5 rounded-lg text-center transition-all ${
                        activePreviewTab === 'loans'
                          ? 'bg-white dark:bg-slate-700 text-[#165A3E] dark:text-emerald-300 shadow-xs'
                          : 'hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      ऋण (Loans)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePreviewTab('ckyc')}
                      className={`flex-1 py-1.5 rounded-lg text-center transition-all ${
                        activePreviewTab === 'ckyc'
                          ? 'bg-white dark:bg-slate-700 text-[#165A3E] dark:text-emerald-300 shadow-xs'
                          : 'hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      CKYC
                    </button>
                  </div>

                  {/* Tab 1: Meeting Preview */}
                  {activePreviewTab === 'meeting' && (
                    <div className="space-y-2.5 animate-fade-in">
                      {/* Fund Balance Card */}
                      <div className="bg-gradient-to-br from-[#165A3E] to-[#0E3F2B] text-white p-3 rounded-2xl shadow-sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] text-emerald-200 font-bold uppercase tracking-wider">समूह बचत कोष (Fund)</span>
                            <div className="text-xl font-black mt-0.5">₹48,500</div>
                          </div>
                          <span className="text-[9px] bg-emerald-700/80 px-2 py-0.5 rounded-full font-bold">100% ऑडिटेड</span>
                        </div>
                        <div className="mt-2 pt-2 border-t border-emerald-600/50 flex justify-between text-[10px] text-emerald-100">
                          <span>आज की वसूली: ₹{totalCollected}</span>
                          <span>उपस्थिति: {presentCount}/4</span>
                        </div>
                      </div>

                      {/* Interactive Member Attendance Roll Call */}
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex justify-between">
                          <span>हाजिरी व ₹100 साप्ताहिक बचत</span>
                          <span className="text-emerald-600 dark:text-emerald-400">टैप कर हाजिरी बदलें</span>
                        </div>
                        {mockAttendance.map(member => (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => toggleAttendance(member.id)}
                            className={`w-full flex items-center justify-between p-2 rounded-xl text-left border transition-all ${
                              member.present
                                ? 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700 shadow-2xs'
                                : 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                member.present ? 'bg-emerald-100 text-[#165A3E]' : 'bg-slate-200 text-slate-500'
                              }`}>
                                {member.name.charAt(0)}
                              </div>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{member.name}</span>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              member.present ? 'bg-emerald-100 text-[#165A3E]' : 'bg-slate-200 text-slate-600'
                            }`}>
                              {member.present ? `+₹${member.savings} जमा` : 'अनुपस्थित'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tab 2: Loans Preview */}
                  {activePreviewTab === 'loans' && (
                    <div className="space-y-2.5 animate-fade-in">
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">सक्रिय ऋण (Active Loan)</span>
                            <div className="text-lg font-black text-[#165A3E] dark:text-emerald-400">₹12,000</div>
                          </div>
                          <span className="text-[9px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                            2% ब्याज
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          उद्देश्य: <span className="font-bold">मुर्गी पालन व्यवसाय (पार्वती हेम्ब्रम)</span>
                        </div>
                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                            <span>8/10 किश्तें चुकता</span>
                            <span>80% पूर्ण</span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className="bg-[#E8892B] h-full rounded-full w-[80%]" />
                          </div>
                        </div>
                      </div>

                      <div className="bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="font-bold text-[#165A3E] dark:text-emerald-300">अगली किश्त: ₹1,240</span>
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">28 नवंबर</span>
                      </div>
                    </div>
                  )}

                  {/* Tab 3: CKYC Preview */}
                  {activePreviewTab === 'ckyc' && (
                    <div className="space-y-2.5 animate-fade-in">
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2 text-center">
                        <div className="inline-flex p-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#165A3E] dark:text-emerald-400 mx-auto">
                          <ShieldCheck className="w-8 h-8" />
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900 dark:text-white">केन्द्रीय CKYC सत्यापित</div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">आधार QR व बैंक पासबुक लिंकेज पूर्ण</p>
                        </div>
                        <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-600 dark:text-slate-400">NABARD स्कोर:</span>
                          <span className="text-[#165A3E] dark:text-emerald-400 font-black">100 / 100 (A+)</span>
                        </div>
                      </div>

                      <div className="bg-blue-50 dark:bg-blue-950/40 p-2 rounded-xl border border-blue-200 dark:border-blue-800 text-center">
                        <span className="text-[10px] font-bold text-blue-800 dark:text-blue-300">
                          ₹2.5 लाख बैंक क्रेडिट लिंकेज हेतु योग्य
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3. IMPACT & MISSION STATS SECTION */}
      <section id="about" className="py-12 sm:py-16 bg-white/70 dark:bg-slate-900/70 border-y border-slate-200/80 dark:border-slate-800 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              झारखंड के सखी मंडलों का अटूट विश्वास
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base mt-2">
              Technology built specifically for grassroots rural self-reliance under JSLPS & DAY-NRLM
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-center space-y-1 card-shadow">
              <div className="text-2xl sm:text-4xl font-black text-[#165A3E] dark:text-emerald-400">3.2 Lakh+</div>
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">Tribal SHGs</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">झारखंड में सक्रिय स्वयं सहायता समूह</div>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-center space-y-1 card-shadow">
              <div className="text-2xl sm:text-4xl font-black text-[#E8892B] dark:text-amber-400">35 Lakh+</div>
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">Women Members</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">साप्ताहिक बचत व आजीविका से जुड़ी महिलाएं</div>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-center space-y-1 card-shadow">
              <div className="text-2xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">₹0</div>
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">Zero Server Cost</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">100% ऑन-डिवाइस ऑफ़लाइन इंडेक्स्डडीबी</div>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-center space-y-1 card-shadow">
              <div className="text-2xl sm:text-4xl font-black text-blue-600 dark:text-blue-400">100 / 100</div>
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">NABARD Credit Score</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">6-पैरामीटर बैंक लिंकेज स्कोरिंग</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FEATURES SECTION (6 Responsive Capability Cards) */}
      <section id="features" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-[#165A3E] dark:text-emerald-300 text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>सशक्त तकनीक</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            ग्रामीण महिला सखी मंडलों के लिए 6 प्रमुख सुविधाएं
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-base mt-3">
            Every feature is designed from first principles for zero-connectivity rural environments
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Card 1: Group Savings */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-[#165A3E] dark:text-emerald-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              साप्ताहिक समूह बचत (Group Savings)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              एक टैप में हाजिरी, चेहरे के अवतार चिप्स, और तुरंत बचत गणना। बैठक समाप्त होते ही बिना किसी कैलकुलेटर के सटीक साप्ताहिक वसूली रजिस्टर तैयार होता है।
            </p>
          </div>

          {/* Card 2: Transparent Digital Ledger */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-[#E8892B] dark:text-amber-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              पारदर्शी डिजिटल बहीखाता (Digital Ledger)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              डबल-एंट्री कैश-इन और कैश-आउट ट्रैकिंग। बैठक में एकत्रित एक-एक रुपये का सार्वजनिक हिसाब स्क्रीन पर दिखता है, जिससे दीदियों के बीच अटूट विश्वास बना रहता है।
            </p>
          </div>

          {/* Card 3: Voice-Guided Assist */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <Volume2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              5 भाषाओं में आवाज सहायता (Voice Assist)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              संथाली (ओल चिकी), हो, मुंडारी, हिंदी, और अंग्रेजी में रीयल-टाइम ऑडियो मार्गदर्शन। जो दीदियां पढ़-लिख नहीं सकतीं, वे भी आवाज सुनकर स्वतंत्र रूप से हिसाब समझती हैं।
            </p>
          </div>

          {/* Card 4: Instant Micro-loans */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              त्वरित सूक्ष्म ऋण व किश्तें (Micro-Loans & EMI)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              स्वचालित 2% मासिक ब्याज गणना, पारदर्शी किश्त अनुसूची, और अग्रिम भुगतान समायोजन। शून्य छिपा हुआ शुल्क, 100% स्पष्ट वित्तीय लेखांकन।
            </p>
          </div>

          {/* Card 5: Offline CKYC */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-950/80 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <Landmark className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              ऑफलाइन CKYC व बैंक लिंकेज (CKYC Portal)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              बिना इंटरनेट के आधार क्यूआर और पासबुक फोटो कैप्चर। नाबार्ड 6-पैरामीटर ग्रेडिंग से बैंक अधिकारी 48 घंटे में समूह को क्रेडिट लिंकेज स्वीकृत करते हैं।
            </p>
          </div>

          {/* Card 6: Tamper-Evident Security */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 card-shadow hover:card-elevated transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              छेड़छाड़-मुक्त सुरक्षा (Tamper-Evident Audit)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
              क्रिप्टोग्राफिक ऑडिट ट्रेल और अपरिवर्तनीय डिजिटल लेजर। किसी भी पुराने लेनदेन में बदलाव पकड़ा जाता है, जिससे भ्रष्टाचार की गुंजाइश शून्य हो जाती है।
            </p>
          </div>
        </div>
      </section>

      {/* 5. TESTIMONIALS SECTION (3 Authentic Rural Women Entrepreneurs) */}
      <section id="testimonials" className="py-16 sm:py-24 bg-emerald-950 text-white relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-800/70 text-emerald-200 text-xs font-bold mb-3 border border-emerald-700">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>सच्ची सफलता की कहानियां</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
              ग्रामीण दीदियों की जुबानी, सखीनिधि की कहानी
            </h2>
            <p className="text-emerald-200 text-sm sm:text-base mt-2">
              Direct voices from Self-Help Group office-bearers across Jharkhand districts
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {/* Testimonial 1: Meena Devi */}
            <div className="bg-emerald-900/60 border border-emerald-700/60 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center gap-1 text-amber-400 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
                <Quote className="w-8 h-8 text-emerald-600 mb-3 opacity-60" />
                <p className="text-emerald-100 text-sm sm:text-base leading-relaxed italic mb-6">
                  "पहले कागजी बहीखाते में गलतियों के कारण समूह में बहस होती थी। सखीनिधि के ऑडियो बोलने और पारदर्शी रजिस्टर से अब हर दीदी का विश्वास पक्का हो गया है।"
                </p>
              </div>
              <div className="pt-4 border-t border-emerald-800">
                <div className="font-bold text-white text-base">मीना देवी (Meena Devi)</div>
                <div className="text-xs text-amber-300 font-medium">अध्यक्षा - फूलो-झानो महिला मंडल</div>
                <div className="text-xs text-emerald-300 mt-1">सुंदरनगर, पूर्वी सिंहभूम</div>
                <div className="mt-3 inline-block px-2.5 py-1 rounded-lg bg-emerald-800/80 text-[11px] font-bold text-emerald-200">
                  ₹1,24,000 वार्षिक बचत • 100% समय पर ऋण चुकता
                </div>
              </div>
            </div>

            {/* Testimonial 2: Sunita Patel */}
            <div className="bg-emerald-900/60 border border-emerald-700/60 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center gap-1 text-amber-400 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
                <Quote className="w-8 h-8 text-emerald-600 mb-3 opacity-60" />
                <p className="text-emerald-100 text-sm sm:text-base leading-relaxed italic mb-6">
                  "बिना इंटरनेट के भी हमारे तोले में बैठक आसानी से हो जाती है। जब बैंक मैनेजर ने हमारा डिजिटल CKYC और क्रेडिट स्कोर देखा, तो 2 लाख का लोन 48 घंटे में मिल गया।"
                </p>
              </div>
              <div className="pt-4 border-t border-emerald-800">
                <div className="font-bold text-white text-base">सुनीता पटेल (Sunita Patel)</div>
                <div className="text-xs text-amber-300 font-medium">कोषाध्यक्ष - रोशनी स्वयं सहायता समूह</div>
                <div className="text-xs text-emerald-300 mt-1">खूंटी जिला, झारखंड</div>
                <div className="mt-3 inline-block px-2.5 py-1 rounded-lg bg-emerald-800/80 text-[11px] font-bold text-emerald-200">
                  ₹2,50,000 बैंक क्रेडिट लिंकेज स्वीकृत
                </div>
              </div>
            </div>

            {/* Testimonial 3: Lakshmi Bai */}
            <div className="bg-emerald-900/60 border border-emerald-700/60 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center gap-1 text-amber-400 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
                <Quote className="w-8 h-8 text-emerald-600 mb-3 opacity-60" />
                <p className="text-emerald-100 text-sm sm:text-base leading-relaxed italic mb-6">
                  "संथाली (ओल चिकी) में आवाज सुनकर हमारी उन दीदियों को भी सब समझ आता है जो पढ़ना-लिखना नहीं जानतीं। अब हमें किसी बाहरी मुंशी की जरूरत नहीं है।"
                </p>
              </div>
              <div className="pt-4 border-t border-emerald-800">
                <div className="font-bold text-white text-base">लक्ष्मी बाई (Lakshmi Bai)</div>
                <div className="text-xs text-amber-300 font-medium">सचिव - उजाला आजीविका सखी मंडल</div>
                <div className="text-xs text-emerald-300 mt-1">दुमका, संताल परगना</div>
                <div className="mt-3 inline-block px-2.5 py-1 rounded-lg bg-emerald-800/80 text-[11px] font-bold text-emerald-200">
                  18 महिला उद्यमी • 100% डिजिटल हाजिरी
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ ACCORDION SECTION */}
      <section id="faq" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-[#165A3E] dark:text-emerald-300 text-xs font-bold mb-3">
            <span>प्रश्नोत्तरी</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            अक्सर पूछे जाने वाले सवाल (FAQ)
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-base mt-2">
            Common questions answered for SHG leaders, bookkeepers, and bank officers
          </p>
        </div>

        <div className="space-y-4">
          {[
            {
              q: "क्या सखीनिधि चलाने के लिए इंटरनेट की आवश्यकता है? (Does SakhiNidhi require internet?)",
              a: "नहीं, सखीनिधि 100% ऑफ़लाइन काम करती है। साप्ताहिक बैठक, बचत जमा, हाजिरी, और ऋण वितरण जैसी सभी गतिविधियां बिना इंटरनेट के सीधे फोन के लोकल डेटाबेस (Dexie IndexedDB / SQLite) में दर्ज होती हैं। इंटरनेट मिलने पर ऐप ऑटो-बैकअप सुरक्षित कर लेता है।"
            },
            {
              q: "आवाज (Audio Guidance) किन-किन भाषाओं में उपलब्ध है? (Supported languages?)",
              a: "सखीनिधि 5 स्थानीय भाषाओं में पूर्ण ऑडियो सहायता प्रदान करती है: संथाली (ओल चिकी), हो, मुंडारी, हिंदी, और अंग्रेजी। स्क्रीन पर हर टैप पर स्पष्ट आवाज में राशि और नाम बोलकर सुनाया जाता है।"
            },
            {
              q: "क्या हमारा वित्तीय डेटा पूरी तरह सुरक्षित है? (Is data safe?)",
              a: "हाँ, पूरी तरह। आपका डेटा किसी भी असुरक्षित सर्वर पर नहीं जाता। सभी रिकॉर्ड्स एन्क्रिप्टेड रहते हैं और प्रत्येक प्रविष्टि का क्रिप्टोग्राफिक ऑडिट ट्रेल बनता है, जिससे कोई भी व्यक्ति पुराने आंकड़ों में छेड़छाड़ नहीं कर सकता।"
            },
            {
              q: "बैंक क्रेडिट लिंकेज और NABARD स्कोर कैसे काम करता है? (Credit scoring?)",
              a: "ऐप नियमित बैठकों, 100% उपस्थिति, समय पर बचत और ऋण चुकाने के आधार पर 6-पैरामीटर नाबार्ड क्रेडिट स्कोर (0 से 100) तैयार करता है। बैंक शाखा प्रबंधक इस डिजिटल स्कोर को देखकर तुरंत सीसीएल (Cash Credit Limit) स्वीकृत करते हैं।"
            },
            {
              q: "क्या हम पासबुक और रिपोर्ट प्रिंट या शेयर कर सकते हैं? (Passbook exports?)",
              a: "हाँ, मात्र एक क्लिक में सम्पूर्ण पासबुक, त्रैमासिक ऑडिट शीट, और ऋण विवरण का पीडीएफ तैयार किया जा सकता है। प्रत्येक रिपोर्ट पर एक सत्यापन क्यूआर कोड होता है जिसे बैंक या पंचायत में प्रस्तुत किया जा सकता है।"
            }
          ].map((faq, index) => {
            const isOpen = openFaqIndex === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                  className="w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between text-left font-bold text-slate-900 dark:text-white text-base sm:text-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#165A3E]"
                  aria-expanded={isOpen}
                >
                  <span className="pr-4">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 transition-transform duration-200 shrink-0 ${
                      isOpen ? 'transform rotate-180 text-[#165A3E] dark:text-emerald-400' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-5 sm:px-6 pb-5 text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3"
                    >
                      {faq.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. HIGH-CONVERSION CTA BANNER */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-gradient-to-r from-[#165A3E] via-[#124831] to-[#0E3F2B] rounded-3xl p-8 sm:p-12 lg:p-16 text-white text-center shadow-xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl mx-auto space-y-6">
            <span className="inline-block px-3.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
              100% Free & Open Source
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
              अपने सखी मंडल को आज ही डिजिटल और आत्मनिर्भर बनाएं
            </h2>
            <p className="text-emerald-100 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Join thousands of rural women across Jharkhand who manage their SHG finances with transparency, pride, and zero internet dependency.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleDirectApkDownload}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl text-base font-black bg-[#E8892B] hover:bg-[#d97706] text-white shadow-lg flex items-center justify-center gap-2.5 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Download className="w-5 h-5 stroke-[2.5]" />
                <span>डाउनलोड एंड्रॉइड APK</span>
              </button>
              <button
                type="button"
                onClick={onPreviewApp}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl text-base font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 flex items-center justify-center gap-2.5 transition-all"
              >
                <Smartphone className="w-5 h-5" />
                <span>ब्राउज़र में डेमो देखें (Try Demo)</span>
              </button>
            </div>

            <div className="pt-2 text-xs text-emerald-200/80 flex flex-wrap items-center justify-center gap-4 font-semibold">
              <span>✓ 100% नि:शुल्क</span>
              <span>✓ शून्य मासिक शुल्क</span>
              <span>✓ शून्य सर्वर लागत</span>
              <span>✓ 100% ऑफ़लाइन कार्यक्षम</span>
            </div>
          </div>
        </div>
      </section>

      {/* 8. MULTI-COLUMN COMPREHENSIVE FOOTER */}
      <footer className="bg-slate-900 text-slate-400 text-sm border-t border-slate-800 pt-16 pb-12 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
            {/* Col 1 & 2: Brand & Mission */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="सखीनिधि लोगो"
                  className="w-10 h-10 rounded-full object-contain bg-white p-0.5 shadow-sm"
                />
                <div>
                  <span className="font-black text-xl text-white">सखीनिधि (SakhiNidhi)</span>
                  <div className="text-[11px] text-amber-400 font-semibold">Idea Tribe 2026 Winner</div>
                </div>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
                ग्रामीण महिला स्वयं सहायता समूहों (SHGs) के लिए 100% ऑफ़लाइन, आवाज-निर्देशित वित्तीय बहीखाता और CKYC डिजिटल प्लेटफॉर्म।
              </p>
              <div className="text-xs text-slate-500">
                Built with ❤️ for rural women empowerment in Jharkhand, India.
              </div>
            </div>

            {/* Col 3: Product Links */}
            <div className="space-y-3">
              <h4 className="font-bold text-white text-base">उत्पाद (Product)</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <button type="button" onClick={onPreviewApp} className="hover:text-emerald-400 transition-colors text-left">
                    ऑफ़लाइन बहीखाता (Web App)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={handleDirectApkDownload} className="hover:text-emerald-400 transition-colors text-left">
                    एंड्रॉइड APK डाउनलोड
                  </button>
                </li>
                <li>
                  <a href="#features" className="hover:text-emerald-400 transition-colors">
                    आवाज सहायता (Voice Assist)
                  </a>
                </li>
                <li>
                  <button type="button" onClick={onOpenBankSecret} className="hover:text-amber-400 transition-colors text-left flex items-center gap-1">
                    <Landmark className="w-3.5 h-3.5" />
                    <span>बैंक अधिकारी पोर्टल</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 4: Community & Resources */}
            <div className="space-y-3">
              <h4 className="font-bold text-white text-base">संसाधन (Resources)</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#about" className="hover:text-emerald-400 transition-colors">
                    मिशन व प्रभाव (Mission)
                  </a>
                </li>
                <li>
                  <a href="#testimonials" className="hover:text-emerald-400 transition-colors">
                    सफलता की कहानियां
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-emerald-400 transition-colors">
                    प्रश्नोत्तरी (FAQ)
                  </a>
                </li>
                <li>
                  <span className="text-slate-500">जनजातीय भाषाएं (Ol Chiki, Ho)</span>
                </li>
              </ul>
            </div>

            {/* Col 5: Newsletter & Contact */}
            <div className="space-y-3">
              <h4 className="font-bold text-white text-base">अपडेट पाएं (Newsletter)</h4>
              <p className="text-xs text-slate-400">
                सखीनिधि के नए फीचर्स और अपडेट्स सीधे अपनी ईमेल पर प्राप्त करें।
              </p>
              {isSubscribed ? (
                <div className="p-3 bg-emerald-950/80 border border-emerald-700/60 rounded-xl text-emerald-300 text-xs font-bold">
                  ✓ धन्यवाद! आप सखीनिधि अपडेट्स से जुड़ चुके हैं।
                </div>
              ) : (
                <form onSubmit={handleNewsletterSubmit} className="space-y-2">
                  <div className="flex rounded-xl overflow-hidden border border-slate-700 bg-slate-800/80 focus-within:border-emerald-500">
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="आपका ईमेल पता"
                      className="w-full bg-transparent px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 bg-[#165A3E] hover:bg-emerald-700 text-white flex items-center justify-center transition-colors"
                      title="सबमिट करें"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Bottom Bar: Copyright & Social */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              © 2026 सखीनिधि (SakhiNidhi) • Idea Tribe 2026. सर्वाधिकार सुरक्षित (MIT License).
            </div>

            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={onOpenBankSecret}
                className="text-slate-400 hover:text-white transition-colors flex items-center gap-1"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Bank Portal</span>
              </button>
              <button
                type="button"
                onClick={onPreviewApp}
                className="text-slate-400 hover:text-white transition-colors flex items-center gap-1"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Launch Demo</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="text-slate-400 hover:text-white transition-colors flex items-center gap-1"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
