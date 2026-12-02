import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  PiggyBank,
  HandCoins,
  FileText,
  AlertTriangle,
  Send,
  ChevronRight,
  Award,
  Volume2,
  UserCheck,
  ArrowUpRight
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../lib/db';
import { calculateFundBalance } from '../lib/finance';
import { calculateGroupCreditScore } from '../lib/score';
import { sendSmsNotification, formatSmsMessage } from '../lib/sms';
import { showToast } from '../lib/toast';
import { triggerHaptic, speak, playChime } from '../lib/voice';

// ColorOS Aquamorphic Spring Physics Constants
const colorOsSpring = {
  type: 'spring',
  stiffness: 320,
  damping: 26,
  mass: 0.85
};

const colorOsSnappy = {
  type: 'spring',
  stiffness: 450,
  damping: 30
};

export default function Home({ onNavigate, group }) {
  const { t, i18n } = useTranslation();
  const [balanceData, setBalanceData] = useState({ fundBalance: 0, totalSavings: 0, loansOutstanding: 0 });
  const [lastMeeting, setLastMeeting] = useState(null);
  const [overdueLoans, setOverdueLoans] = useState([]);
  const [membersMap, setMembersMap] = useState({});
  const [scoreData, setScoreData] = useState(null);

  useEffect(() => {
    async function loadHomeData() {
      try {
        const targetGroupId = group?.id;
        let members = [];
        let meetings = [];
        let loans = [];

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

          [members, meetings, loans] = await Promise.all([
            getByGroupId(db.members),
            getByGroupId(db.meetings),
            getByGroupId(db.loans)
          ]);
        } else {
          [members, meetings, loans] = await Promise.all([
            db.members.toArray(),
            db.meetings.toArray(),
            db.loans.toArray()
          ]);
        }

        const memberIds = new Set(members.map(m => m.id));
        const meetingIds = new Set(meetings.map(m => m.id));
        const loanIds = new Set(loans.map(l => l.id));

        const [allAttendance, allSavings, allRepayments, allFines] = await Promise.all([
          db.attendance.toArray(),
          db.savings.toArray(),
          db.repayments.toArray(),
          db.fines.toArray()
        ]);

        const attendance = allAttendance.filter(a => memberIds.has(a.memberId) || meetingIds.has(a.meetingId));
        const savings = allSavings.filter(s => (targetGroupId && (s.groupId === targetGroupId || s.groupId === Number(targetGroupId))) || memberIds.has(s.memberId) || meetingIds.has(s.meetingId));
        const repayments = allRepayments.filter(r => loanIds.has(r.loanId) || memberIds.has(r.memberId) || meetingIds.has(r.meetingId));
        const fines = allFines.filter(f => memberIds.has(f.memberId) || meetingIds.has(f.meetingId));

        const mMap = {};
        members.forEach(m => { mMap[m.id] = m; });
        setMembersMap(mMap);

        const fundCalc = calculateFundBalance({ savings, repayments, loans, fines });
        setBalanceData(fundCalc);

        if (meetings.length > 0) {
          const sorted = [...meetings].sort((a, b) => new Date(b.meetingDate) - new Date(a.meetingDate));
          setLastMeeting(sorted[0]);
        } else {
          setLastMeeting(null);
        }

        const overdue = loans.filter(l => l.status === 'overdue');
        setOverdueLoans(overdue);

        const score = calculateGroupCreditScore({ members, meetings, attendance, savings, loans, repayments });
        setScoreData(score);
      } catch (err) {
        console.error('Home data load error:', err);
      }
    }

    loadHomeData();
  }, [group?.id]);

  const handleSendReminderSms = (loan) => {
    triggerHaptic('tap');
    const member = membersMap[loan.memberId];
    if (!member) return;

    const message = formatSmsMessage({
      type: 'overdue_alert',
      memberName: member.name,
      groupName: group?.name,
      amount: loan.principal,
      language: i18n.language || 'hi'
    });

    sendSmsNotification(member.phone, message);
    showToast(`${t('home.sms_link_ready', 'SMS लिंक तैयार')}: ${member.name}`, 'info');
  };

  const handleSpeakBalance = () => {
    playChime('tap');
    triggerHaptic('tap');
    const lang = i18n.language || 'hi';
    const balanceTexts = {
      hi: `समूह का कुल जमा कोष ${balanceData.fundBalance} रुपये है। कुल बचत ${balanceData.totalSavings} रुपये और बकाया ऋण ${balanceData.loansOutstanding} रुपये है।`,
      sat: `ᱜᱟᱶᱛᱟ ᱨᱮᱱᱟᱜ ᱡᱚᱢᱟ ᱯᱩᱸᱡᱤ ${balanceData.fundBalance} ᱴᱟᱠᱟ ᱠᱟᱱᱟ ᱾ ᱢᱩᱴᱷ ᱵᱟᱪᱟᱣ ${balanceData.totalSavings} ᱴᱟᱠᱟ ᱟᱨ ᱵᱟᱹᱠᱤ ᱨᱤᱬ ${balanceData.loansOutstanding} ᱴᱟᱠᱟ ᱾`,
      ho: `समिति रेनाः कुल जमा ${balanceData.fundBalance} टका मेनाः। कुल बचत ${balanceData.totalSavings} टका आर बाकी लोन ${balanceData.loansOutstanding} टका मेनाः।`,
      mun: `समिति रेनाः कुल जमा ${balanceData.fundBalance} टका मेनाः। कुल बचत ${balanceData.totalSavings} टका आर बाकी ऋण ${balanceData.loansOutstanding} टका मेनाः।`,
      en: `Current group fund balance is ${balanceData.fundBalance} rupees. Total savings ${balanceData.totalSavings} rupees, and outstanding loans ${balanceData.loansOutstanding} rupees.`
    };
    const text = balanceTexts[lang] || balanceTexts.hi;
    speak(text, { lang });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={colorOsSpring}
      className="space-y-4 sm:space-y-5 max-w-2xl mx-auto"
    >
      {/* 1. ColorOS Aquamorphic Fluid Fund Balance Card */}
      <motion.div
        whileHover={{ y: -3, scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        transition={colorOsSnappy}
        onClick={handleSpeakBalance}
        className="relative overflow-hidden bg-gradient-to-br from-[#165A3E] via-[#1a6b4a] to-[#0E3D2A] text-white rounded-[24px] sm:rounded-[32px] p-4 sm:p-7 shadow-[0_18px_45px_-10px_rgba(22,90,62,0.3)] border border-emerald-500/40 cursor-pointer select-none"
      >
        {/* Soft Background Radial Light */}
        <div className="absolute top-0 right-0 w-56 h-56 bg-emerald-300/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-amber-400/10 rounded-full blur-xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-emerald-200/90 flex items-center gap-1.5 truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="truncate">{t('home.group_balance', 'समूह कुल कोष (Fund Balance)')}</span>
            </span>

            {/* Listen Button Pill */}
            <motion.span
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              className="text-[10.5px] sm:text-[11px] font-bold bg-white/20 hover:bg-white/30 backdrop-blur-md text-white px-2.5 sm:px-3 py-1 rounded-full flex items-center gap-1.5 border border-white/20 shadow-2xs transition-all shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              <span>{t('home.listen', 'सुनें')}</span>
            </motion.span>
          </div>

          <div className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white my-1 sm:my-1.5 font-sans flex items-baseline gap-1">
            <span>₹{balanceData.fundBalance.toLocaleString('en-IN')}</span>
          </div>

          <div className="mt-3 sm:mt-4 pt-3 sm:pt-3.5 border-t border-emerald-500/40 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-[11px] sm:text-xs text-emerald-100 font-semibold">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0" />
              <span className="truncate">{t('home.total_savings', 'कुल बचत')}: <strong className="text-white font-black text-xs sm:text-sm">₹{balanceData.totalSavings.toLocaleString('en-IN')}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
              <span className="truncate">{t('home.loans_outstanding', 'बकाया ऋण')}: <strong className="text-amber-300 font-black text-xs sm:text-sm">₹{balanceData.loansOutstanding.toLocaleString('en-IN')}</strong></span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 2. 4 Primary Action Tiles Grid (ColorOS Aquamorphic Glass Tiles) */}
      <div className="space-y-2.5">
        <h3 className="font-extrabold text-sm sm:text-base text-slate-800 px-1 flex items-center justify-between">
          <span>{t('home.quick_actions', 'मुख्य कार्य')}</span>
          <span className="text-[11px] text-slate-400 font-bold">1-टैप शॉर्टकट</span>
        </h3>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Meeting Tile */}
          <motion.button
            type="button"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.94 }}
            transition={colorOsSnappy}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('meeting'); }}
            className="aquamorphic-glass-glow p-4 sm:p-5 rounded-[28px] text-left transition-all border border-emerald-200/50 hover:border-emerald-500/50 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 text-[#165A3E] flex items-center justify-center mb-3 shadow-[0_4px_12px_rgba(22,90,62,0.12)]">
                <Calendar className="w-6 h-6 stroke-[2.4]" />
              </div>
              <div className="font-black text-slate-900 text-sm sm:text-base leading-tight truncate">
                {t('home.meeting_tile', 'बैठक रजिस्टर')}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 truncate">
                {t('home.weekly_meeting', 'साप्ताहिक बैठक')}
              </div>
            </div>
            <div className="mt-3 flex items-center text-[11px] font-bold text-emerald-800 gap-1">
              <span>शुरू करें</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </motion.button>

          {/* Savings Tile */}
          <motion.button
            type="button"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.94 }}
            transition={colorOsSnappy}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('meeting', { step: 2 }); }}
            className="aquamorphic-glass-glow p-4 sm:p-5 rounded-[28px] text-left transition-all border border-amber-200/50 hover:border-amber-500/50 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-50 text-[#E8892B] flex items-center justify-center mb-3 shadow-[0_4px_12px_rgba(232,137,43,0.15)]">
                <PiggyBank className="w-6 h-6 stroke-[2.4]" />
              </div>
              <div className="font-black text-slate-900 text-sm sm:text-base leading-tight truncate">
                {t('home.savings_tile', 'बचत संचय')}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 truncate">
                {t('home.record_savings', 'बचत दर्ज करें')}
              </div>
            </div>
            <div className="mt-3 flex items-center text-[11px] font-bold text-[#E8892B] gap-1">
              <span>जमा देखें</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </motion.button>

          {/* Loans Tile */}
          <motion.button
            type="button"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.94 }}
            transition={colorOsSnappy}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('loans'); }}
            className="aquamorphic-glass-glow p-4 sm:p-5 rounded-[28px] text-left transition-all border border-rose-200/50 hover:border-rose-400 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shadow-[0_4px_12px_rgba(225,29,72,0.12)]">
                  <HandCoins className="w-6 h-6 stroke-[2.4]" />
                </div>
                {overdueLoans.length > 0 && (
                  <span className="text-[9px] sm:text-[10px] font-black bg-rose-600 text-white px-2 py-0.5 rounded-full uppercase shadow-xs animate-pulse">
                    {overdueLoans.length} {t('home.overdue', 'बाकी')}
                  </span>
                )}
              </div>
              <div className="font-black text-slate-900 text-sm sm:text-base leading-tight truncate">
                {t('home.loans_tile', 'ऋण व किस्त')}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 truncate">
                {t('home.new_loan_emi', 'नया ऋण व किस्त')}
              </div>
            </div>
            <div className="mt-3 flex items-center text-[11px] font-bold text-rose-700 gap-1">
              <span>किस्त खाता</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </motion.button>

          {/* Reports & Score Tile */}
          <motion.button
            type="button"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.94 }}
            transition={colorOsSnappy}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('reports'); }}
            className="aquamorphic-glass-glow p-4 sm:p-5 rounded-[28px] text-left transition-all border border-blue-200/50 hover:border-blue-400 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-[0_4px_12px_rgba(37,99,235,0.12)]">
                  <FileText className="w-6 h-6 stroke-[2.4]" />
                </div>
                {scoreData && (
                  <span className="text-[9px] sm:text-[10px] font-black bg-[#165A3E] text-white px-2.5 py-0.5 rounded-full shadow-2xs">
                    {scoreData.totalScore}/100
                  </span>
                )}
              </div>
              <div className="font-black text-slate-900 text-sm sm:text-base leading-tight truncate">
                {t('home.reports_tile', 'खाता रिपोर्ट')}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 truncate">
                {t('home.passbook_score', 'पासबुक व स्कोर')}
              </div>
            </div>
            <div className="mt-3 flex items-center text-[11px] font-bold text-blue-800 gap-1">
              <span>डाउनलोड करें</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </motion.button>
        </div>

        {/* Secretary CKYC & Member Document Hub Floating Banner */}
        <motion.div
          whileHover={{ y: -3, scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          transition={colorOsSnappy}
          onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('ckyc'); }}
          className="aquamorphic-glass-glow p-4 rounded-[26px] border border-emerald-300/80 shadow-xs hover:border-[#165A3E] cursor-pointer flex items-center justify-between gap-3 min-w-0"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#165A3E] to-[#124933] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <UserCheck className="w-6 h-6 stroke-[2.4]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-slate-900 text-sm sm:text-base truncate">
                  {t('ckyc.title', 'सचिव CKYC व सदस्य केंद्र')}
                </span>
                <span className="text-[9px] font-black bg-amber-400 text-slate-950 px-2 py-0.5 rounded-md uppercase shadow-2xs">
                  NABARD CKYC
                </span>
              </div>
              <div className="text-xs text-slate-600 font-medium truncate mt-0.5">
                {t('ckyc.subtitle', 'आधार, पैन व बैंक खाता सत्यापन एवं इन-ऐप PDF')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 text-[#165A3E] font-black text-xs bg-white/90 border border-emerald-200 px-3 py-1.5 rounded-xl flex-shrink-0 shadow-2xs">
            <span>{t('common.view', 'खोलें')}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </motion.div>
      </div>

      {/* 3. Upcoming Dues Alert (if any) */}
      {overdueLoans.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={colorOsSpring}
          className="bg-rose-50/80 border border-rose-200 rounded-[26px] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{t('home.upcoming_dues', 'अतिदेय ऋण अनुस्मारक')}</span>
            </div>
            <span className="bg-rose-600 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase shadow-2xs">
              {t('home.overdue', 'अतिदेय')}
            </span>
          </div>

          <div className="space-y-2">
            {overdueLoans.map((loan) => {
              const borrower = membersMap[loan.memberId] || { name: 'सदस्य' };
              return (
                <div
                  key={loan.id}
                  className="bg-white/90 rounded-2xl p-3 border border-rose-200/80 flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white text-xs flex-shrink-0 shadow-xs"
                      style={{ backgroundColor: borrower.avatarColor || '#E8892B' }}
                    >
                      {borrower.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 text-sm truncate">{borrower.name}</div>
                      <div className="text-xs text-rose-600 font-semibold truncate">
                        ₹{loan.principal} • {t('home.overdue', 'किस्त बकाया')}
                      </div>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleSendReminderSms(loan)}
                    className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>SMS</span>
                  </motion.button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* 4. Last Meeting & Score Teaser (ColorOS Frosted Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {/* Last Meeting Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={colorOsSnappy}
          className="aquamorphic-glass-glow rounded-[26px] p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-1.5">
              <span>{t('home.last_meeting', 'पिछली बैठक')}</span>
              <span className="text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] font-black border border-emerald-200">
                {t('common.done', 'सम्पन्न')}
              </span>
            </div>
            <div className="font-black text-xl text-slate-900">
              #{lastMeeting?.meetingNumber || 12}
            </div>
            <div className="text-xs text-slate-500 mt-1 mb-3">
              {lastMeeting?.meetingDate || '16 अक्टूबर 2026'}
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('meeting'); }}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#165A3E] font-bold text-xs flex items-center justify-between border border-slate-200/80"
          >
            <span>{t('home.meeting_tile', 'बैठक रजिस्टर खोलें')}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </motion.button>
        </motion.div>

        {/* Credit Score Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={colorOsSnappy}
          className="aquamorphic-glass-glow rounded-[26px] p-4 sm:p-5 flex flex-col justify-between border border-amber-200/70"
        >
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-amber-800 mb-1.5">
              <span className="flex items-center gap-1.5 font-black">
                <Award className="w-4 h-4 text-[#E8892B]" />
                <span>{t('score.title', 'समिति क्रेडिट स्कोर')}</span>
              </span>
              <span className="bg-[#165A3E] text-white px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-2xs">
                {scoreData?.band || 'Good'}
              </span>
            </div>
            <div className="text-2xl font-black text-[#165A3E] mt-1">
              {scoreData?.totalScore || 78} <span className="text-xs text-slate-400 font-bold">/ 100</span>
            </div>
            <div className="text-xs text-slate-600 font-medium mt-1 mb-3">
              {t('score.band_excellent', 'बैंक लिंकेज हेतु उत्तम स्थिति')}
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => { playChime('tap'); triggerHaptic('tap'); onNavigate('reports'); }}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#E8892B] to-[#d4781e] text-white font-bold text-xs flex items-center justify-between shadow-2xs"
          >
            <span>{t('home.reports_tile', 'रिपोर्ट व रेटिंग देखें')}</span>
            <ChevronRight className="w-3.5 h-3.5 text-white" />
          </motion.button>
        </motion.div>
      </div>
    </motion.div>
  );
}
