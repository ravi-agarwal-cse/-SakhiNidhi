import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { HandCoins, AlertTriangle, Send, CheckCircle2, Sprout, Store, Scissors, GraduationCap, HelpCircle, Beef } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MemberAvatar from '../components/MemberAvatar';
import AmountKeypad from '../components/AmountKeypad';
import BigButton from '../components/BigButton';
import TripleConfirmationModal from '../components/TripleConfirmationModal';
import { db, logAudit } from '../lib/db';
import { calculateLoanEligibility, calculateMonthlyInterest, splitRepayment } from '../lib/finance';
import { sendSmsNotification, formatSmsMessage } from '../lib/sms';
import { showToast } from '../lib/toast';
import { triggerHaptic, playChime } from '../lib/voice';

const PURPOSE_OPTIONS = [
  { id: 'farming', labelKey: 'loans.farming', icon: Sprout, color: 'text-emerald-700 bg-emerald-50' },
  { id: 'livestock', labelKey: 'loans.livestock', icon: Beef, color: 'text-amber-700 bg-amber-50' },
  { id: 'shop', labelKey: 'loans.shop', icon: Store, color: 'text-blue-700 bg-blue-50' },
  { id: 'tools', labelKey: 'loans.tools', icon: Scissors, color: 'text-purple-700 bg-purple-50' },
  { id: 'school', labelKey: 'loans.school', icon: GraduationCap, color: 'text-rose-700 bg-rose-50' },
  { id: 'other', labelKey: 'loans.other', icon: HelpCircle, color: 'text-slate-700 bg-slate-50' },
];

export default function Loans({ group }) {
  const { t, i18n } = useTranslation();
  const [loans, setLoans] = useState([]);
  const [members, setMembers] = useState([]);
  const [savings, setSavings] = useState([]);
  const [membersMap, setMembersMap] = useState({});

  const [activeView, setActiveView] = useState('list');
  const [selectedBorrower, setSelectedBorrower] = useState(null);
  const [selectedPurpose, setSelectedPurpose] = useState('farming');
  const [loanAmount, setLoanAmount] = useState('3000');
  const [tenureMonths, setTenureMonths] = useState(5);

  const [repayModal, setRepayModal] = useState(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [tripleModal, setTripleModal] = useState({ isOpen: false, type: 'success', title: '', spokenMessage: '', amount: null, details: '' });

  const targetGroupId = group?.id;

  const loadAllLoanData = useCallback(async () => {
    try {
      let allLoans = [];
      let allMembers = [];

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

        [allLoans, allMembers] = await Promise.all([
          getByGroupId(db.loans),
          getByGroupId(db.members)
        ]);
      } else {
        [allLoans, allMembers] = await Promise.all([
          db.loans.toArray(),
          db.members.toArray()
        ]);
      }

      const memberIds = new Set(allMembers.map(m => m.id));
      const rawSavings = await db.savings.toArray();
      const allSavings = rawSavings.filter(s => (targetGroupId && (s.groupId === targetGroupId || s.groupId === Number(targetGroupId))) || memberIds.has(s.memberId));

      const mMap = {};
      allMembers.forEach(m => { mMap[m.id] = m; });

      setLoans(allLoans);
      setMembers(allMembers);
      setSavings(allSavings);
      setMembersMap(mMap);
    } catch (err) {
      console.error(err);
    }
  }, [targetGroupId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAllLoanData();
    });
    return () => {
      active = false;
    };
  }, [loadAllLoanData]);

  const getMemberTotalSavings = (memberId) => {
    return savings
      .filter(s => s.memberId === memberId && !s.reversed)
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  };

  const hasMemberOverdueLoan = (memberId) => {
    return loans.some(l => l.memberId === memberId && l.status === 'overdue');
  };

  const eligibility = selectedBorrower
    ? calculateLoanEligibility(
        getMemberTotalSavings(selectedBorrower.id),
        group?.maxLoanMultiple || 3,
        hasMemberOverdueLoan(selectedBorrower.id)
      )
    : null;

  const handleDisburseLoan = async () => {
    if (!selectedBorrower || !eligibility?.isEligible) {
      playChime('error');
      triggerHaptic('error');
      setTripleModal({
        isOpen: true,
        type: 'error',
        title: t('loans.eligibility_error'),
        spokenMessage: 'यह सदस्य ऋण के लिए पात्र नहीं हैं।',
        details: 'पुरानी किस्त बाकी है अथवा बचत पर्याप्त नहीं है।'
      });
      return;
    }

    const principal = Number(loanAmount) || 0;
    if (principal > eligibility.maxAmount) {
      playChime('error');
      triggerHaptic('error');
      showToast(`अधिकतम ऋण सीमा ₹${eligibility.maxAmount} है`, 'error');
      return;
    }

    try {
      playChime('cash');
      triggerHaptic('success');
      const now = new Date();
      const dueDate = new Date(now);
      dueDate.setMonth(dueDate.getMonth() + tenureMonths);

      const loanId = await db.loans.add({
        groupId: group?.id || 1,
        memberId: selectedBorrower.id,
        principal,
        interestRate: group?.interestRate || 2,
        tenureMonths,
        purpose: selectedPurpose,
        status: 'active',
        issuedDate: now.toISOString().split('T')[0],
        dueDate: dueDate.toISOString().split('T')[0],
        synced: false
      });

      await logAudit(group?.id || 1, 'DISBURSE_LOAN', 'loans', loanId, {
        memberId: selectedBorrower.id,
        borrowerName: selectedBorrower.name,
        principal,
        tenureMonths,
        purpose: selectedPurpose
      });

      const lang = i18n.language || 'hi';
      const spoken = lang === 'en'
        ? `${selectedBorrower.name}, loan of ${principal} rupees approved`
        : `${selectedBorrower.name} को ₹${principal} रुपये का ऋण स्वीकृत हुआ`;

      setTripleModal({
        isOpen: true,
        type: 'success',
        title: `${selectedBorrower.name}`,
        spokenMessage: spoken,
        details: `${tenureMonths} ${t('loans.months')}`,
        amount: principal
      });

      await loadAllLoanData();
      setActiveView('list');
      setSelectedBorrower(null);
    } catch (err) {
      console.error(err);
      showToast('Error issuing loan', 'error');
    }
  };

  const handleConfirmRepayment = async (amountPaid) => {
    if (!repayModal) return;
    const { loan, borrower } = repayModal;

    const monthlyInt = calculateMonthlyInterest(loan.principal, loan.interestRate || 2);
    const split = splitRepayment(amountPaid, loan.principal, monthlyInt, loan.status === 'overdue' ? 20 : 0);

    try {
      playChime('cash');
      triggerHaptic('success');
      await db.repayments.add({
        loanId: loan.id,
        memberId: borrower.id,
        amount: amountPaid,
        principalPaid: split.principalPaid,
        interestPaid: split.interestPaid,
        finePaid: split.finePaid,
        date: new Date().toISOString().split('T')[0],
        reversed: false,
        synced: false
      });

      const newPrincipal = split.remainingPrincipal;
      if (newPrincipal <= 0) {
        await db.loans.update(loan.id, { status: 'paid', principal: 0 });
      } else {
        await db.loans.update(loan.id, { principal: newPrincipal });
      }

      await logAudit(group?.id || 1, 'LOAN_REPAYMENT', 'repayments', loan.id, {
        borrowerName: borrower.name,
        amount: amountPaid,
        principalPaid: split.principalPaid,
        interestPaid: split.interestPaid
      });

      const lang = i18n.language || 'hi';
      const spokenMap = {
        hi: `${borrower.name}, किस्त ₹${amountPaid} रुपये जमा`,
        sat: `${borrower.name}, ᱠᱤᱥᱛᱤ ${amountPaid} ᱴᱟᱠᱟ ᱡᱚᱢᱟ ᱮᱱᱟ`,
        ho: `${borrower.name}, किस्ती ${amountPaid} टका जमा हुबाएना`,
        mun: `${borrower.name}, किस्ती ${amountPaid} टका जमा जाना`,
        en: `${borrower.name}, installment ${amountPaid} rupees deposited`
      };
      const spoken = spokenMap[lang] || spokenMap.hi;

      setTripleModal({
        isOpen: true,
        type: 'success',
        title: `${borrower.name}`,
        spokenMessage: spoken,
        details: `${t('loans.balance_principal')}: ₹${split.principalPaid} • ${t('loans.monthly_interest')}: ₹${split.interestPaid}`,
        amount: amountPaid
      });

      setRepayModal(null);
      await loadAllLoanData();
    } catch (err) {
      console.error(err);
      showToast('Error recording repayment', 'error');
    }
  };

  const handleSendSms = (loan) => {
    playChime('tap');
    triggerHaptic('tap');
    const borrower = membersMap[loan.memberId];
    if (!borrower) return;

    const msg = formatSmsMessage({
      type: loan.status === 'overdue' ? 'overdue_alert' : 'due_reminder',
      memberName: borrower.name,
      groupName: group?.name,
      amount: loan.principal,
      dueDate: loan.dueDate,
      language: i18n.language || 'hi'
    });

    sendSmsNotification(borrower.phone, msg);
    showToast(`${t('home.sms_link_ready')}: ${borrower.name}`, 'info');
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Top Toggle Bar with ColorOS Spring Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex bg-slate-200/60 backdrop-blur-md p-1.5 rounded-2xl border border-white/60">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => { playChime('tap'); setActiveView('list'); }}
            className={`relative min-h-[40px] px-4 rounded-xl font-black text-xs transition-colors ${
              activeView === 'list' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {activeView === 'list' && (
              <motion.div
                layoutId="activeLoanView"
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className="absolute inset-0 bg-gradient-to-r from-[#165A3E] to-[#1a6646] rounded-xl shadow-xs -z-10"
              />
            )}
            <span>{t('loans.active_loans')} ({loans.filter(l => l.status !== 'paid').length})</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => { playChime('tap'); setActiveView('new_loan'); }}
            className={`relative min-h-[40px] px-4 rounded-xl font-black text-xs transition-colors ${
              activeView === 'new_loan' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {activeView === 'new_loan' && (
              <motion.div
                layoutId="activeLoanView"
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className="absolute inset-0 bg-gradient-to-r from-[#165A3E] to-[#1a6646] rounded-xl shadow-xs -z-10"
              />
            )}
            <span>{t('loans.give_new_loan')}</span>
          </motion.button>
        </div>
      </div>

      {/* VIEW 1: ACTIVE LOANS LIST */}
      {activeView === 'list' && (
        <div className="space-y-3">
          {loans.filter(l => l.status !== 'paid').length === 0 ? (
            <div className="p-8 text-center aquamorphic-glass-glow rounded-[28px] border border-slate-200/70">
              <p className="font-bold text-slate-500 text-sm">{t('meeting.no_active_loans')}</p>
            </div>
          ) : (
            loans.filter(l => l.status !== 'paid').map((loan) => {
              const borrower = membersMap[loan.memberId] || { name: 'सदस्य' };
              const isOverdue = loan.status === 'overdue';
              const monthlyInt = calculateMonthlyInterest(loan.principal, loan.interestRate || 2);
              const suggestedEmi = Math.round(loan.principal / (loan.tenureMonths || 4)) + monthlyInt;
              const purposeOpt = PURPOSE_OPTIONS.find(p => p.id === loan.purpose) || PURPOSE_OPTIONS[0];
              const PurposeIcon = purposeOpt.icon;

              return (
                <motion.div
                  key={loan.id}
                  whileHover={{ y: -3 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className={`aquamorphic-glass-glow rounded-[26px] p-4 sm:p-5 border transition-all ${
                    isOverdue ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-black text-white text-sm shadow-xs flex-shrink-0"
                        style={{ backgroundColor: borrower.avatarColor || '#165A3E' }}
                      >
                        {borrower.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm sm:text-base text-slate-800 leading-tight">
                          {borrower.name}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${purposeOpt.color}`}>
                            <PurposeIcon className="w-3 h-3" />
                            <span>{t(purposeOpt.labelKey)}</span>
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium">
                            {loan.tenureMonths} {t('loans.months')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full uppercase flex-shrink-0 ${
                        isOverdue ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {isOverdue ? t('loans.overdue_badge') : t('loans.active_badge')}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-slate-50/80 rounded-2xl p-2.5 my-2.5 text-center border border-slate-100">
                    <div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 block truncate">{t('loans.balance_principal')}</span>
                      <span className="text-xs sm:text-sm font-black text-slate-900">₹{loan.principal}</span>
                    </div>
                    <div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 block truncate">{t('loans.monthly_interest')}</span>
                      <span className="text-xs sm:text-sm font-black text-emerald-800">₹{monthlyInt}</span>
                    </div>
                    <div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 block truncate">{t('loans.due_date')}</span>
                      <span className="text-[10px] sm:text-xs font-bold text-slate-600 truncate block">{loan.dueDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        playChime('tap');
                        setRepayModal({ loan, borrower, emi: suggestedEmi });
                        setRepayAmount(String(suggestedEmi));
                      }}
                      className="flex-1 min-w-0 min-h-[42px] rounded-2xl bg-[#165A3E] hover:bg-[#124933] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-95 px-2"
                    >
                      <HandCoins className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{t('meeting.take_emi')} (₹{suggestedEmi})</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleSendSms(loan)}
                      className="min-h-[42px] px-3.5 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1 flex-shrink-0 shadow-2xs"
                      title="SMS"
                    >
                      <Send className="w-3.5 h-3.5 text-slate-600" />
                      <span>SMS</span>
                    </motion.button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: NEW LOAN */}
      {activeView === 'new_loan' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4">
          <div>
            <label className="block text-xs font-black text-slate-800 uppercase tracking-wider mb-2">
              1. {t('loans.select_borrower')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {members.map((m) => {
                const isSelected = selectedBorrower?.id === m.id;
                const hasOverdue = hasMemberOverdueLoan(m.id);
                return (
                  <MemberAvatar
                    key={m.id}
                    name={m.name}
                    role={m.role}
                    avatarColor={m.avatarColor}
                    selected={isSelected}
                    status={hasOverdue ? 'overdue' : null}
                    onClick={() => { playChime('tap'); setSelectedBorrower(m); }}
                  />
                );
              })}
            </div>
          </div>

          {selectedBorrower && eligibility && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                eligibility.isEligible
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              {eligibility.isEligible ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span>
                {eligibility.isEligible ? t('loans.eligibility_ok') : t('loans.eligibility_error')} (Max: ₹{eligibility.maxAmount})
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-slate-800 uppercase tracking-wider mb-2">
              2. {t('loans.purpose')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PURPOSE_OPTIONS.map((opt) => {
                const isSel = selectedPurpose === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => { playChime('tap'); setSelectedPurpose(opt.id); }}
                    className={`min-h-[46px] p-2.5 rounded-xl border flex items-center gap-2 transition-all text-left ${
                      isSel ? 'border-[#165A3E] bg-emerald-50 text-[#165A3E] font-bold' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="text-xs font-semibold truncate">{t(opt.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                3. {t('loans.tenure_months')}
              </label>
              <select
                value={tenureMonths}
                onChange={(e) => setTenureMonths(Number(e.target.value))}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-bold text-xs sm:text-sm bg-white"
              >
                {[3, 4, 5, 6, 12].map(m => (
                  <option key={m} value={m}>{m} {t('loans.months')}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                4. {t('loans.loan_amount')} (₹)
              </label>
              <input
                type="number"
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-black text-sm sm:text-base bg-white"
              />
            </div>
          </div>

          <div className="pt-2">
            <BigButton
              onClick={handleDisburseLoan}
              disabled={!selectedBorrower || !eligibility?.isEligible}
              icon={HandCoins}
            >
              {t('loans.new_loan')}
            </BigButton>
          </div>
        </div>
      )}

      {/* Repay Modal */}
      {repayModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl safe-bottom-inset">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="font-bold text-base text-slate-800">{repayModal.borrower?.name}</h4>
                <p className="text-xs text-slate-500 font-semibold">{t('loans.loan_repayment')}: ₹{repayModal.emi}</p>
              </div>
              <button
                type="button"
                onClick={() => setRepayModal(null)}
                className="text-xs font-bold text-slate-400 p-2"
              >
                {t('common.cancel')}
              </button>
            </div>

            <AmountKeypad
              value={repayAmount}
              onChange={setRepayAmount}
              onConfirm={handleConfirmRepayment}
              confirmLabel={t('loans.repay_modal_title')}
            />
          </div>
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
    </div>
  );
}
