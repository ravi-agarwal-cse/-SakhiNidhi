import React, { useState, useEffect, useRef } from 'react';
import { getSpeechLocale } from '../lib/nativeSpeech';
import { motion } from 'framer-motion';
import { Check, ArrowRight, ArrowLeft, Lock, Volume2, Mic, MicOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import StepBar from '../components/StepBar';
import MemberAvatar from '../components/MemberAvatar';
import AmountKeypad from '../components/AmountKeypad';
import BigButton from '../components/BigButton';
import ConfirmDialog from '../components/ConfirmDialog';
import TripleConfirmationModal from '../components/TripleConfirmationModal';
import { db, logAudit } from '../lib/db';
import { splitRepayment, calculateMonthlyInterest } from '../lib/finance';
import { showToast } from '../lib/toast';
import { triggerHaptic, speak, stopSpeaking, playChime, startVoiceRecognition, stopVoiceRecognition, parseMeetingVoiceCommand } from '../lib/voice';
import confetti from 'canvas-confetti';

export default function Meeting({ group, onFinish }) {
  const { t, i18n } = useTranslation();
  const [currentStep, setCurrentStep] = useState(1);

  const timersRef = useRef([]);
  const setTrackedTimeout = (fn, delay) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    timersRef.current.push(id);
    return id;
  };

  const [members, setMembers] = useState([]);
  const [activeLoans, setActiveLoans] = useState([]);

  // Attendance state: { memberId: 'present' | 'absent' }
  const [attendanceMap, setAttendanceMap] = useState({});

  // Savings state: { memberId: amount }
  const [savingsMap, setSavingsMap] = useState({});

  // Repayments state: { loanId: amount }
  const [repaymentsMap, setRepaymentsMap] = useState({});

  // Active Keypad modal
  const [keypadConfig, setKeypadConfig] = useState(null);
  const [keypadAmount, setKeypadAmount] = useState('');

  // Triple confirmation popup
  const [tripleModal, setTripleModal] = useState({ isOpen: false, type: 'success', title: '', spokenMessage: '', amount: null, details: '' });

  // Lock confirmation dialog
  const [showLockDialog, setShowLockDialog] = useState(false);

  // Live Speech Command State
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');

  useEffect(() => {
    async function loadData() {
      const [allMembers, allLoans] = await Promise.all([
        db.members.toArray(),
        db.loans.where('status').equals('active').or('status').equals('overdue').toArray()
      ]);
      setMembers(allMembers);
      setActiveLoans(allLoans);

      const initialAtt = {};
      const initialSav = {};
      allMembers.forEach(m => {
        initialAtt[m.id] = 'present';
        initialSav[m.id] = group?.weeklySaving || 100;
      });
      setAttendanceMap(initialAtt);
      setSavingsMap(initialSav);
    }
    loadData();
  }, [group]);

  // Step 1: Attendance toggle
  const toggleAttendance = (memberId) => {
    setAttendanceMap(prev => {
      const current = prev[memberId];
      const next = current === 'present' ? 'absent' : 'present';
      playChime('tap');
      triggerHaptic('tap');
      return { ...prev, [memberId]: next };
    });
  };

  const handleMarkAllPresent = () => {
    playChime('success');
    triggerHaptic('tap');
    const all = {};
    members.forEach(m => { all[m.id] = 'present'; });
    setAttendanceMap(all);
  };

  // Step 2: Open keypad for saving
  const handleOpenSavingKeypad = (member) => {
    playChime('tap');
    setKeypadConfig({
      type: 'saving',
      member,
      currentAmount: String(savingsMap[member.id] || group?.weeklySaving || 100)
    });
    setKeypadAmount(String(savingsMap[member.id] || group?.weeklySaving || 100));
  };

  // Set default saving for all present members
  const handleSetAllDefaultSavings = () => {
    const def = group?.weeklySaving || 100;
    playChime('cash');
    triggerHaptic('success');
    const updated = { ...savingsMap };
    members.forEach(m => {
      if (attendanceMap[m.id] === 'present') {
        updated[m.id] = def;
      }
    });
    setSavingsMap(updated);
    speak(`सभी उपस्थित सदस्यों की ${def} रुपये बचत तय की गई`);
  };

  // Voice Command Action Processor
  const handleStartVoiceCommand = () => {
    if (isListening) {
      stopVoiceRecognition();
      setIsListening(false);
      setVoiceFeedback('');
      return;
    }

    setIsListening(true);
    setVoiceFeedback(t('meeting.listening', 'सुन रहे हैं... बोलिए'));
    triggerHaptic('tap');

    startVoiceRecognition({
      lang: getSpeechLocale(i18n.language),
      onResult: ({ transcript }) => {
        stopVoiceRecognition();
        setIsListening(false);
        const command = parseMeetingVoiceCommand(transcript, members);
        const lang = i18n.language || 'hi';

        if (command.type === 'ALL_PRESENT') {
          handleMarkAllPresent();
          setVoiceFeedback(`✅ ${t('meeting.mark_all_present', 'सभी उपस्थित')}`);
          const allSpoken = {
            hi: 'सभी सदस्य उपस्थित दर्ज किए गए।',
            sat: 'ᱡᱚᱛᱚ ᱥᱚᱦᱮᱫ ᱦᱟᱡᱤᱨ ᱚᱞ ᱮᱱᱟ ᱾',
            ho: 'सोबेन सदस्य हाजिर दर्ज हुबाएना।',
            mun: 'सोबेन सदस्य हाजिर दर्ज जाना।',
            en: 'All members marked present.'
          };
          setTrackedTimeout(() => {
            speak(allSpoken[lang] || allSpoken.hi, { lang });
          }, 200);
        } else if (command.type === 'MEMBER_ATTENDANCE') {
          const m = command.member;
          const isPres = command.status === 'present';
          setAttendanceMap(prev => ({ ...prev, [m.id]: command.status }));
          playChime('tap');
          triggerHaptic('tap');
          setVoiceFeedback(`✅ ${m.name}: ${isPres ? t('meeting.mark_present', 'उपस्थित') : t('meeting.mark_absent', 'अनुपस्थित')}`);
          const attSpoken = {
            hi: `${m.name} ${isPres ? 'उपस्थित' : 'अनुपस्थित'} दर्ज हुई।`,
            sat: `${m.name} ${isPres ? 'ᱢᱮᱱᱟᱭᱟ' : 'ᱵᱟᱹᱱᱩᱜ-ᱮᱭᱟ'} ᱚᱞ ᱮᱱᱟ ᱾`,
            ho: `${m.name} ${isPres ? 'मेनाया' : 'बानूया'} दर्ज हुबाएना।`,
            mun: `${m.name} ${isPres ? 'मेनाइया' : 'बानूइया'} दर्ज जाना।`,
            en: `${m.name} marked ${isPres ? 'present' : 'absent'}.`
          };
          setTrackedTimeout(() => {
            speak(attSpoken[lang] || attSpoken.hi, { lang });
          }, 200);
        } else if (command.type === 'RECORD_SAVING') {
          const m = command.member;
          const amt = command.amount;
          setAttendanceMap(prev => ({ ...prev, [m.id]: 'present' }));
          setSavingsMap(prev => ({ ...prev, [m.id]: amt }));
          playChime('cash');
          triggerHaptic('success');
          setVoiceFeedback(`✅ ${m.name}: ₹${amt}`);
          const savingSpoken = {
            hi: `${m.name} की बचत ${amt} रुपये दर्ज हो गई।`,
            sat: `${m.name} ᱟᱜ ᱵᱟᱪᱟᱣ ${amt} ᱴᱟᱠᱟ ᱚᱞ ᱮᱱᱟ ᱾`,
            ho: `${m.name} आः बचत ${amt} टका दर्ज हुबाएना।`,
            mun: `${m.name} आः बचत ${amt} टका दर्ज जाना।`,
            en: `${m.name}'s savings ${amt} rupees recorded.`
          };
          setTrackedTimeout(() => {
            speak(savingSpoken[lang] || savingSpoken.hi, { lang });
          }, 200);
        } else if (command.type === 'NEXT_STEP') {
          setCurrentStep(prev => Math.min(prev + 1, 4));
          playChime('tap');
          setVoiceFeedback('अगला कदम ▶');
        } else if (command.type === 'PREV_STEP') {
          setCurrentStep(prev => Math.max(prev - 1, 1));
          playChime('tap');
          setVoiceFeedback('पिछला कदम ◀');
        } else if (command.type === 'LOCK_MEETING') {
          setShowLockDialog(true);
        } else {
          // Avoid feedback loop if transcript is empty, very short, or matches previous spoken phrase
          const clean = (transcript || '').trim();
          const isFeedbackEcho = clean.includes('बचत') || clean.includes('दर्ज') || clean.includes('रुपये') || clean.length < 2;
          if (clean && !isFeedbackEcho) {
            const notUnderstood = {
              hi: `'${clean}' नहीं समझा। नाम व राशि बोलें जैसे 'सीता 100'`,
              sat: `'${clean}' ᱵᱟᱝ ᱵᱩᱡᱷᱟᱹᱣ ᱞᱮᱱᱟ ᱾ 'ᱥᱤᱛᱟ 100' ᱞᱮᱠᱟ ᱢᱮᱱ ᱢᱮ ᱾`,
              ho: `'${clean}' का बुझावेना। 'सीता 100' लेखा कजी मे।`,
              mun: `'${clean}' का बुझाव जाना। 'सीता 100' लेखा कजी मे।`,
              en: `Could not understand '${clean}'. Say name and amount like 'Sita 100'.`
            };
            const msg = notUnderstood[lang] || notUnderstood.hi;
            setVoiceFeedback(msg);
            triggerHaptic('error');
            playChime('error');
            setTrackedTimeout(() => {
              speak(msg, { lang });
            }, 250);
          } else {
            setVoiceFeedback('');
          }
        }
      },
      onError: () => {
        setIsListening(false);
        setVoiceFeedback(i18n.language === 'en' ? 'Microphone error, please use keypad' : 'माइक शुरू नहीं हुआ, बटन से दर्ज करें');
      },
      onEnd: () => {
        setIsListening(false);
      }
    });
  };

  const handleConfirmSaving = (amt) => {
    const member = keypadConfig.member;
    setSavingsMap(prev => ({ ...prev, [member.id]: amt }));
    setKeypadConfig(null);

    const lang = i18n.language || 'hi';
    const spokenMap = {
      hi: `${member.name}, बचत ${amt} रुपये जमा हुए`,
      sat: `${member.name}, ᱵᱟᱪᱟᱣ ${amt} ᱴᱟᱠᱟ ᱡᱚᱢᱟ ᱮᱱᱟ`,
      ho: `${member.name}, बचत ${amt} टका जमा हुबाएना`,
      mun: `${member.name}, बचत ${amt} टका जमा जाना`,
      en: `${member.name}, savings ${amt} rupees recorded`
    };
    const spoken = spokenMap[lang] || spokenMap.hi;

    // Direct synchronous execution on button click
    playChime('cash');
    triggerHaptic('success');
    speak(spoken, { lang });

    setTripleModal({
      isOpen: true,
      type: 'success',
      title: `${member.name}`,
      spokenMessage: spoken,
      details: `${t('meeting.step_savings')}: ₹${amt}`,
      amount: amt
    });
  };

  // Step 3: Open keypad for loan repayment
  const handleOpenRepayKeypad = (loan, member) => {
    playChime('tap');
    const monthlyInt = calculateMonthlyInterest(loan.principal, loan.interestRate || 2);
    const suggestedEmi = Math.round(loan.principal / (loan.tenureMonths || 4)) + monthlyInt;

    setKeypadConfig({
      type: 'repay',
      loan,
      member,
      suggestedEmi,
      currentAmount: String(suggestedEmi)
    });
    setKeypadAmount(String(suggestedEmi));
  };

  const handleConfirmRepayment = (amt) => {
    const { loan, member } = keypadConfig;
    const monthlyInt = calculateMonthlyInterest(loan.principal, loan.interestRate || 2);
    const split = splitRepayment(amt, loan.principal, monthlyInt, loan.status === 'overdue' ? 20 : 0);

    setRepaymentsMap(prev => ({
      ...prev,
      [loan.id]: {
        amount: amt,
        memberId: member.id,
        principalPaid: split.principalPaid,
        interestPaid: split.interestPaid,
        finePaid: split.finePaid,
        remainingPrincipal: split.remainingPrincipal
      }
    }));
    setKeypadConfig(null);

    const lang = i18n.language || 'hi';
    const spokenMap = {
      hi: `${member.name}, किस्त ${amt} रुपये जमा हुई`,
      sat: `${member.name}, ᱠᱤᱥᱛᱤ ${amt} ᱴᱟᱠᱟ ᱡᱚᱢᱟ ᱮᱱᱟ`,
      ho: `${member.name}, किस्ती ${amt} टका जमा हुबाएना`,
      mun: `${member.name}, किस्ती ${amt} टका जमा जाना`,
      en: `${member.name}, loan repayment ${amt} rupees recorded`
    };
    const spoken = spokenMap[lang] || spokenMap.hi;

    // Direct synchronous execution on button click
    playChime('cash');
    triggerHaptic('success');
    speak(spoken, { lang });

    setTripleModal({
      isOpen: true,
      type: 'success',
      title: `${member.name}`,
      spokenMessage: spoken,
      details: `${t('loans.balance_principal')}: ₹${split.principalPaid} • ${t('loans.monthly_interest')}: ₹${split.interestPaid}`,
      amount: amt
    });
  };

  // Final Action: End & Lock Meeting
  const handleLockMeeting = async () => {
    setShowLockDialog(false);
    triggerHaptic('success');
    playChime('success');

    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const existingMeetings = await db.meetings.toArray();
      const meetingNumber = existingMeetings.length + 1;

      // 1. Create meeting entry
      const meetingId = await db.meetings.add({
        groupId: group?.id || 1,
        meetingNumber,
        meetingDate: todayStr,
        isLocked: true,
        lockedAt: new Date().toISOString(),
        synced: false
      });

      // 2. Save Attendance
      const attPromises = Object.entries(attendanceMap).map(([mId, status]) =>
        db.attendance.add({
          meetingId,
          memberId: Number(mId),
          status,
          date: todayStr,
          synced: false
        })
      );
      await Promise.all(attPromises);

      // 3. Save Savings
      const savPromises = Object.entries(savingsMap)
        .filter(([mId]) => attendanceMap[mId] === 'present')
        .map(([mId, amt]) =>
          db.savings.add({
            meetingId,
            memberId: Number(mId),
            amount: Number(amt),
            date: todayStr,
            reversed: false,
            synced: false
          })
        );
      await Promise.all(savPromises);

      // 4. Save Repayments & update active loans
      for (const [loanId, repayData] of Object.entries(repaymentsMap)) {
        await db.repayments.add({
          loanId: Number(loanId),
          memberId: repayData.memberId,
          meetingId,
          amount: repayData.amount,
          principalPaid: repayData.principalPaid,
          interestPaid: repayData.interestPaid,
          finePaid: repayData.finePaid || 0,
          date: todayStr,
          reversed: false,
          synced: false
        });

        if (repayData.remainingPrincipal <= 0) {
          await db.loans.update(Number(loanId), { status: 'paid' });
        }
      }

      await logAudit(group?.id || 1, 'LOCK_MEETING', 'meetings', meetingId, {
        meetingNumber,
        totalSavingsToday: Object.values(savingsMap).reduce((a, b) => a + Number(b), 0),
        totalRepaymentsToday: Object.values(repaymentsMap).reduce((a, b) => a + Number(b.amount), 0)
      });

      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      showToast(t('meeting.meeting_completed'), 'success');

      setTrackedTimeout(() => {
        if (onFinish) onFinish();
      }, 1200);
    } catch (err) {
      console.error(err);
      showToast('Error saving meeting', 'error');
    }
  };

  const presentCount = Object.values(attendanceMap).filter(s => s === 'present').length;
  const totalSavingsToday = Object.entries(savingsMap)
    .filter(([mId]) => attendanceMap[mId] === 'present')
    .reduce((sum, [, amt]) => sum + (Number(amt) || 0), 0);

  const totalRepaymentsToday = Object.values(repaymentsMap)
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
      stopVoiceRecognition();
      stopSpeaking();
    };
  }, []);

  const goToStep = (step) => {
    stopVoiceRecognition();
    setIsListening(false);
    setVoiceFeedback('');
    playChime('tap');
    triggerHaptic('tap');
    setCurrentStep(step);
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Step Indicator Bar */}
      <StepBar
        currentStep={currentStep}
        onStepClick={(stepId) => goToStep(stepId)}
      />

      {/* STEP 1: ATTENDANCE */}
      {currentStep === 1 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }} className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-xl sm:text-2xl text-slate-800">
                1. {t('meeting.step_attendance')}
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                {t('meeting.attendance_hint')}
              </p>
            </div>
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={handleMarkAllPresent}
              className="text-xs font-bold text-[#165A3E] bg-[#165A3E]/10 hover:bg-[#165A3E]/20 px-4 py-2 rounded-2xl transition-all flex-shrink-0 border border-emerald-300/50 shadow-2xs"
            >
              {t('meeting.mark_all_present')}
            </motion.button>
          </div>

          <div className="aquamorphic-glass-glow rounded-[24px] p-4 flex items-center justify-between">
            <span className="font-bold text-emerald-900 text-xs sm:text-sm">{t('meeting.total_attendance')}:</span>
            <span className="font-black text-emerald-800 text-base sm:text-lg">
              {presentCount} / {members.length} {t('meeting.members_count')}
            </span>
          </div>

          {/* Member Avatars Grid - Optimized Responsive Media Queries */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {members.map((m) => (
              <div key={m.id} className="w-full flex">
                <MemberAvatar
                  name={m.name}
                  role={m.role}
                  avatarColor={m.avatarColor}
                  status={attendanceMap[m.id]}
                  onClick={() => toggleAttendance(m.id)}
                />
              </div>
            ))}
          </div>

          <div className="pt-2">
            <BigButton onClick={() => goToStep(2)} icon={ArrowRight}>
              {t('meeting.next_savings')}
            </BigButton>
          </div>
        </motion.div>
      )}

      {/* STEP 2: MEMBER SAVINGS */}
      {currentStep === 2 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-xl sm:text-2xl text-slate-800">
                2. {t('meeting.step_savings')}
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                {t('meeting.savings_hint')}
              </p>
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-3 aquamorphic-glass p-3 rounded-[22px] border border-slate-200/80 shadow-2xs">
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={handleSetAllDefaultSavings}
                className="text-xs font-bold text-[#165A3E] bg-[#165A3E]/10 hover:bg-[#165A3E]/20 px-3.5 py-2 rounded-xl border border-emerald-300/40 transition-all"
              >
                {t('meeting.set_all_default', { amount: group?.weeklySaving || 100 })}
              </motion.button>
              <div className="text-right flex-shrink-0 pl-2 border-l border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase">{t('meeting.total_saved')}</span>
                <div className="text-lg sm:text-xl font-black text-emerald-800 leading-none">₹{totalSavingsToday}</div>
              </div>
            </div>
          </div>

          {/* Prominent "बोलकर बताएं" Quick Action Banner in Step 2 */}
          <div className="p-3.5 bg-gradient-to-r from-[#165A3E] via-[#114b33] to-[#0E3D2A] rounded-[24px] text-white shadow-md flex items-center justify-between gap-2.5 border border-emerald-600/40">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={handleStartVoiceCommand}
                className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black shadow-xs flex-shrink-0 transition-all ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse ring-4 ring-rose-200'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-900'
                }`}
                title={t('meeting.voice_action', 'बोलकर बताएं')}
              >
                {isListening ? <MicOff className="w-5 h-5 text-white animate-bounce" /> : <Mic className="w-5 h-5 text-slate-900" />}
              </motion.button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-black text-xs sm:text-sm text-white truncate">
                    {isListening ? t('meeting.listening', 'सुन रहे हैं... बोलिए') : t('meeting.voice_action', 'बोलकर बताएं')}
                  </span>
                  <span className="text-[8px] font-black bg-amber-400 text-slate-900 px-1.5 py-0.5 rounded-full uppercase flex-shrink-0">
                    बोलकर
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] text-emerald-200 font-semibold truncate mt-0.5">
                  {voiceFeedback || t('meeting.voice_hint_savings', 'बोलें: "सीता 100" या "पार्वती 50"')}
                </div>
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={handleStartVoiceCommand}
              className={`px-3.5 py-2 rounded-xl font-black text-xs transition-all flex-shrink-0 shadow-xs ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-white text-[#165A3E] hover:bg-emerald-50'
              }`}
            >
              {isListening ? t('meeting.speak_amount_stop', 'रुकें') : t('meeting.speak_amount_mic', 'बोलकर बताएं')}
            </motion.button>
          </div>

          {/* Member Savings Cards Grid - Optimized Media Queries */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {members.map((m) => {
              const isPresent = attendanceMap[m.id] === 'present';
              const amt = isPresent ? savingsMap[m.id] : 0;
              return (
                <div key={m.id} className={`w-full flex ${!isPresent ? 'opacity-40 pointer-events-none' : ''}`}>
                  <MemberAvatar
                    name={m.name}
                    role={m.role}
                    avatarColor={m.avatarColor}
                    status={isPresent ? 'present' : 'absent'}
                    amountDisplay={isPresent ? amt : null}
                    onClick={() => isPresent && handleOpenSavingKeypad(m)}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex gap-2.5 pt-2">
            <BigButton onClick={() => goToStep(1)} variant="secondary" fullWidth={false} className="w-1/3" icon={ArrowLeft}>
              {t('common.back')}
            </BigButton>
            <BigButton onClick={() => goToStep(3)} icon={ArrowRight} className="flex-1">
              {t('meeting.next_repayments')}
            </BigButton>
          </div>
        </motion.div>
      )}

      {/* STEP 3: LOAN REPAYMENTS */}
      {currentStep === 3 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }} className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-xl sm:text-2xl text-slate-800">
                3. {t('meeting.step_repayments')}
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                {t('meeting.repayments_hint')}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="text-xs font-bold text-slate-500">{t('loans.loan_repayment')}</span>
              <div className="text-xl font-black text-[#165A3E]">₹{totalRepaymentsToday}</div>
            </div>
          </div>

          {activeLoans.length === 0 ? (
            <div className="p-8 text-center aquamorphic-glass rounded-[28px] border border-slate-200">
              <p className="font-bold text-slate-500 text-sm">{t('meeting.no_active_loans')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeLoans.map((loan) => {
                const borrower = members.find(m => m.id === loan.memberId) || { name: 'सदस्य' };
                const monthlyInt = calculateMonthlyInterest(loan.principal, loan.interestRate || 2);
                const suggestedEmi = Math.round(loan.principal / (loan.tenureMonths || 4)) + monthlyInt;
                const repaymentDone = Boolean(repaymentsMap[loan.id]);

                return (
                  <motion.div
                    whileHover={{ y: -2 }}
                    key={loan.id}
                    className={`p-4 sm:p-4.5 rounded-[24px] border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                      repaymentDone
                        ? 'bg-emerald-50/90 border-emerald-300'
                        : loan.status === 'overdue'
                        ? 'bg-rose-50/90 border-rose-200'
                        : 'aquamorphic-glass border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-white text-sm shadow-xs flex-shrink-0"
                        style={{ backgroundColor: borrower.avatarColor || '#165A3E' }}
                      >
                        {borrower.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-black text-base text-slate-800">{borrower.name}</div>
                        <div className="text-xs font-semibold text-slate-600">
                          {t('loans.balance_principal')}: ₹{loan.principal} • {t('loans.monthly_interest')}: ₹{monthlyInt}
                        </div>
                        {loan.status === 'overdue' && (
                          <span className="text-[10px] font-extrabold text-red-700 bg-red-100 px-2.5 py-0.5 rounded-full inline-block mt-1">
                            {t('loans.overdue_badge')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                      {repaymentDone ? (
                        <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
                          <Check className="w-4 h-4 text-emerald-600 stroke-[3]" />
                          <span>₹{repaymentsMap[loan.id].amount} {t('common.done')}</span>
                        </div>
                      ) : (
                        <motion.button
                          whileTap={{ scale: 0.94 }}
                          type="button"
                          onClick={() => handleOpenRepayKeypad(loan, borrower)}
                          className="min-h-[42px] px-4 rounded-xl bg-[#165A3E] hover:bg-[#124933] text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
                        >
                          <span>{t('meeting.take_emi')} (₹{suggestedEmi})</span>
                        </motion.button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <BigButton onClick={() => goToStep(2)} variant="secondary" fullWidth={false} className="w-1/3" icon={ArrowLeft}>
              {t('common.back')}
            </BigButton>
            <BigButton onClick={() => goToStep(4)} icon={ArrowRight} className="flex-1">
              {t('meeting.next_summary')}
            </BigButton>
          </div>
        </motion.div>
      )}

      {/* STEP 4: MEETING SUMMARY & LOCK */}
      {currentStep === 4 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 25 }} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xl sm:text-2xl text-slate-800">
              4. {t('meeting.step_summary')}
            </h3>
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => {
                const lang = i18n.language || 'hi';
                const summaryTexts = {
                  hi: `बैठक सारांश: आज ${presentCount} सदस्य उपस्थित हैं। कुल बचत ${totalSavingsToday} रुपये और ऋण वापसी ${totalRepaymentsToday} रुपये जमा हुई।`,
                  sat: `ᱫᱩᱯᱲᱩᱵ ᱥᱟᱨᱟᱝᱥ: ᱛᱮᱦᱮᱧ ${presentCount} ᱥᱚᱦᱮᱫ ᱦᱟᱡᱤᱨ ᱢᱮᱱᱟᱜ ᱠᱚᱣᱟ ᱾ ᱢᱩᱴᱷ ᱵᱟᱪᱟᱣ ${totalSavingsToday} ᱴᱟᱠᱟ ᱟᱨ ᱨᱤᱬ ᱨᱩᱣᱟᱹᱲ ${totalRepaymentsToday} ᱴᱟᱠᱟ ᱾`,
                  ho: `मितिंग सारांश: तिशिंग ${presentCount} सदस्य हाजिर मेनाःकोवा। कुल बचत ${totalSavingsToday} टका आर लोन वापसी ${totalRepaymentsToday} टका।`,
                  mun: `मीटिंग सारांश: तिशिंग ${presentCount} सदस्य हाजिर मेनाःकोवा। कुल बचत ${totalSavingsToday} टका आर ऋण वापसी ${totalRepaymentsToday} टका।`,
                  en: `Meeting summary: ${presentCount} members present. Total savings ${totalSavingsToday} rupees, loan repayment ${totalRepaymentsToday} rupees.`
                };
                const text = summaryTexts[lang] || summaryTexts.hi;
                speak(text, { lang });
              }}
              className="flex items-center gap-1.5 text-xs font-bold text-[#165A3E] bg-[#165A3E]/10 px-3.5 py-2 rounded-full border border-emerald-200/50"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('common.speak')}</span>
            </motion.button>
          </div>

          {/* Grand Summary Card */}
          <div className="aquamorphic-glass-glow rounded-[28px] p-5 sm:p-6 border border-[#165A3E]/30 shadow-lg space-y-4">
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-100">
              <div className="bg-emerald-50/80 rounded-[20px] p-3.5 border border-emerald-100/60">
                <span className="text-xs font-bold text-emerald-800 uppercase">{t('meeting.step_attendance')}</span>
                <div className="text-xl sm:text-2xl font-black text-emerald-900 mt-1">
                  {presentCount} / {members.length}
                </div>
              </div>

              <div className="bg-amber-50/80 rounded-[20px] p-3.5 border border-amber-100/60">
                <span className="text-xs font-bold text-amber-800 uppercase">{t('meeting.step_savings')}</span>
                <div className="text-xl sm:text-2xl font-black text-amber-900 mt-1">
                  ₹{totalSavingsToday}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between py-1 text-sm sm:text-base">
              <span className="font-bold text-slate-600">{t('meeting.step_repayments')}:</span>
              <span className="font-extrabold text-slate-800 text-lg">₹{totalRepaymentsToday}</span>
            </div>

            <div className="flex items-center justify-between py-2 pt-3 border-t border-dashed border-slate-200">
              <span className="text-base sm:text-lg font-black text-[#165A3E]">{t('home.total_savings')}:</span>
              <span className="text-2xl sm:text-3xl font-black text-[#165A3E]">
                ₹{totalSavingsToday + totalRepaymentsToday}
              </span>
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <BigButton onClick={() => goToStep(3)} variant="secondary" fullWidth={false} className="w-1/3" icon={ArrowLeft}>
              {t('common.back')}
            </BigButton>
            <BigButton
              onClick={() => { playChime('tap'); setShowLockDialog(true); }}
              variant="turmeric"
              icon={Lock}
              className="flex-1"
            >
              {t('meeting.end_and_lock')}
            </BigButton>
          </div>
        </motion.div>
      )}

      {/* Keypad Modal */}
      {keypadConfig && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
          <motion.div
            initial={{ y: 200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 200, opacity: 0 }}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-8 safe-bottom-inset shadow-2xl border-t sm:border-2 border-slate-200"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs shadow-xs"
                  style={{ backgroundColor: keypadConfig.member?.avatarColor || '#165A3E' }}
                >
                  {keypadConfig.member?.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-black text-lg text-slate-800">{keypadConfig.member?.name}</h4>
                  <p className="text-xs font-bold text-slate-500">
                    {keypadConfig.type === 'saving' ? t('meeting.saving_amount') : t('loans.loan_repayment')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setKeypadConfig(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-700 p-1.5"
              >
                {t('common.cancel')}
              </button>
            </div>

            <AmountKeypad
              value={keypadAmount}
              onChange={setKeypadAmount}
              onConfirm={(amt) => {
                if (keypadConfig.type === 'saving') {
                  handleConfirmSaving(amt);
                } else {
                  handleConfirmRepayment(amt);
                }
              }}
              confirmLabel={t('common.confirm')}
            />
          </motion.div>
        </div>
      )}

      {/* Triple Confirmation Modal */}
      <TripleConfirmationModal
        isOpen={tripleModal.isOpen}
        type={tripleModal.type}
        title={tripleModal.title}
        spokenMessage={tripleModal.spokenMessage}
        details={tripleModal.details}
        amount={tripleModal.amount}
        onClose={() => setTripleModal(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Confirm Lock Dialog */}
      <ConfirmDialog
        isOpen={showLockDialog}
        title={t('meeting.confirm_lock_title')}
        description={t('meeting.confirm_lock_desc')}
        voicePrompt={
          {
            hi: 'क्या आप बैठक समाप्त करके सभी हिसाब लॉक करना चाहती हैं?',
            sat: 'ᱪᱮᱫ ᱟᱢ ᱫᱩᱯᱲᱩᱵ ᱢᱩᱪᱟᱹᱫ ᱠᱟᱛᱮ ᱦᱤᱥᱟᱹᱵᱽ ᱞᱚᱠ ᱥᱟᱱᱟᱭᱮᱫ ᱢᱮᱭᱟ?',
            ho: 'चिमता आम मीटिंग मुचाद केते हिसाब लॉक सनम तना?',
            mun: 'चिमता आम मीटिंग मुचाद केते हिसाब लॉक सनम तना?',
            en: 'Do you want to end the meeting and lock all accounts?'
          }[i18n.language || 'hi'] || 'क्या आप बैठक समाप्त करके सभी हिसाब लॉक करना चाहती हैं?'
        }
        confirmText={t('meeting.end_and_lock')}
        cancelText={t('common.cancel')}
        onConfirm={handleLockMeeting}
        onCancel={() => setShowLockDialog(false)}
      />
    </div>
  );
}
