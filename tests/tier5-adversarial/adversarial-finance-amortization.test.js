import { describe, it, expect } from 'vitest';
import {
  calculateFundBalance as webCalculateFundBalance,
  calculateMonthlyInterest as webCalculateMonthlyInterest,
  splitRepayment as webSplitRepayment,
  calculateLoanEligibility as webCalculateLoanEligibility,
  calculateLateFine as webCalculateLateFine,
  generateRepaymentSchedule
} from '../../src/lib/finance.js';
import {
  calculateMonthlyInterest as mobileCalculateMonthlyInterest,
  splitRepayment as mobileSplitRepayment
} from '../../mobile/src/services/finance.js';

describe('Tier 5 Adversarial: Loan Amortization, Interest & Financial Precision', () => {
  describe('Zero-Interest Loans & Grants', () => {
    it('T5.FN.01 - 0% interest rate produces zero interest across all tenure months and closes cleanly', () => {
      const principal = 6000;
      const rate = 0;
      const tenure = 6;
      const schedule = generateRepaymentSchedule(principal, rate, tenure, '2026-01-01');

      expect(schedule).toHaveLength(6);
      let totalPrincipalPaid = 0;
      let totalInterestPaid = 0;

      schedule.forEach((row, idx) => {
        expect(row.monthNumber).toBe(idx + 1);
        expect(row.interestDue).toBe(0);
        expect(row.principalDue).toBe(1000);
        expect(row.totalDue).toBe(1000);
        totalPrincipalPaid += row.principalDue;
        totalInterestPaid += row.interestDue;
      });

      expect(totalPrincipalPaid).toBe(principal);
      expect(totalInterestPaid).toBe(0);
      expect(schedule[tenure - 1].balanceAfter).toBe(0);
    });

    it('T5.FN.02 - splitRepayment with 0% interest allocates 100% of payment to principal', () => {
      // Web splitRepayment: (repaymentAmount, outstandingPrincipal, monthlyInterestDue, lateFineDue)
      const webResult = webSplitRepayment(1500, 5000, 0, 0);
      expect(webResult.finePaid).toBe(0);
      expect(webResult.interestPaid).toBe(0);
      expect(webResult.principalPaid).toBe(1500);
      expect(webResult.remainingPrincipal).toBe(3500);
      expect(webResult.excess).toBe(0);

      // Mobile splitRepayment: (repaymentAmount, currentPrincipal, monthlyRatePercent)
      const mobileResult = mobileSplitRepayment(1500, 5000, 0);
      expect(mobileResult.interestPaid).toBe(0);
      expect(mobileResult.principalPaid).toBe(1500);
      expect(mobileResult.remainingPrincipal).toBe(3500);
      expect(mobileResult.excess).toBe(0);
    });
  });

  describe('Fractional Interest Rates & Small Principal Amortization Rounding', () => {
    it('T5.FN.03 - Fractional interest rates (e.g., 1.75%, 2.33%) never accumulate decimal drift', () => {
      const principal = 5000;
      const rate = 1.75;
      const tenure = 4;
      const schedule = generateRepaymentSchedule(principal, rate, tenure, '2026-04-01');

      expect(schedule).toHaveLength(4);
      let cumulativePrincipal = 0;

      schedule.forEach((row) => {
        expect(Number.isInteger(row.interestDue)).toBe(true);
        expect(Number.isInteger(row.principalDue)).toBe(true);
        expect(Number.isInteger(row.totalDue)).toBe(true);
        expect(Number.isInteger(row.balanceAfter)).toBe(true);
        cumulativePrincipal += row.principalDue;
      });

      // Crucial: sum of monthly principal payments MUST exactly equal disbursed principal
      expect(cumulativePrincipal).toBe(principal);
      expect(schedule[schedule.length - 1].balanceAfter).toBe(0);
    });

    it('T5.FN.04 - Micro-principal smaller than tenure months terminates with zero balance and no negative EMI', () => {
      // ₹3 principal across 5 months: monthlyPrincipal is Math.round(3/5) = 1
      const schedule = generateRepaymentSchedule(3, 2, 5, '2026-05-01');

      expect(schedule).toHaveLength(5);
      const lastMonth = schedule[4];
      expect(lastMonth.balanceAfter).toBe(0);

      const totalPrincipalScheduled = schedule.reduce((sum, r) => sum + r.principalDue, 0);
      expect(totalPrincipalScheduled).toBe(3);

      schedule.forEach(r => {
        expect(r.principalDue).toBeGreaterThanOrEqual(0);
        expect(r.balanceAfter).toBeGreaterThanOrEqual(0);
      });
    });

    it('T5.FN.05 - Single rupee loan (₹1) across 3 months handles non-divisible residue gracefully', () => {
      const schedule = generateRepaymentSchedule(1, 2, 3, '2026-06-01');
      expect(schedule).toHaveLength(3);
      expect(schedule[2].balanceAfter).toBe(0);
      const totalPrincipal = schedule.reduce((sum, r) => sum + r.principalDue, 0);
      expect(totalPrincipal).toBe(1);
    });
  });

  describe('Adversarial & Corrupt Inputs', () => {
    it('T5.FN.06 - Negative and corrupt repayment amounts are completely clamped without altering balance', () => {
      const badInputs = [-500, -1, -0.01, NaN, null, undefined, 'malicious_string', -Infinity, Infinity];

      badInputs.forEach(badAmt => {
        const webRes = webSplitRepayment(badAmt, 2000, 40, 10);
        if (badAmt === Infinity) {
          // Infinity should pay off debt and excess
          expect(webRes.principalPaid).toBe(2000);
          expect(webRes.remainingPrincipal).toBe(0);
        } else {
          expect(webRes.finePaid).toBe(0);
          expect(webRes.interestPaid).toBe(0);
          expect(webRes.principalPaid).toBe(0);
          expect(webRes.remainingPrincipal).toBe(2000);
          expect(webRes.excess).toBe(0);
        }

        const mobRes = mobileSplitRepayment(badAmt, 2000, 2);
        if (badAmt === Infinity) {
          expect(mobRes.principalPaid).toBe(2000);
          expect(mobRes.remainingPrincipal).toBe(0);
        } else {
          expect(mobRes.interestPaid).toBe(0);
          expect(mobRes.principalPaid).toBe(0);
          expect(mobRes.remainingPrincipal).toBe(2000);
          expect(mobRes.excess).toBe(0);
        }
      });
    });

    it('T5.FN.07 - Negative principal and negative interest rates are clamped to 0 without throwing', () => {
      expect(webCalculateMonthlyInterest(-1000, 2)).toBe(0);
      expect(webCalculateMonthlyInterest(1000, -5)).toBe(0);
      expect(webCalculateMonthlyInterest(NaN, 2)).toBe(0);

      expect(mobileCalculateMonthlyInterest(-1000, 2)).toBe(0);
      expect(mobileCalculateMonthlyInterest(0, 2)).toBe(0);
    });
  });

  describe('Rapid Multi-Loan Cycles & State Transition Integrity', () => {
    it('T5.FN.08 - Rapid 3-loan sequence: disbursement -> micro-payments -> payoff -> new loan -> early closure', () => {
      let memberSavings = 2000;
      let totalRepaid = 0;
      let totalInterest = 0;

      // 1. Cycle 1: Loan of ₹4,000 (within 3x limit of 2,000 savings = 6,000)
      const elig1 = webCalculateLoanEligibility(memberSavings, 3, false);
      expect(elig1.isEligible).toBe(true);
      expect(elig1.maxAmount).toBe(6000);

      let loan1Principal = 4000;

      // Month 1 repayment: ₹1,080 (₹80 interest, ₹1,000 principal)
      const pay1 = webSplitRepayment(1080, loan1Principal, 80, 0);
      expect(pay1.interestPaid).toBe(80);
      expect(pay1.principalPaid).toBe(1000);
      loan1Principal = pay1.remainingPrincipal; // 3000
      totalRepaid += pay1.principalPaid;
      totalInterest += pay1.interestPaid;

      // Month 2 repayment: ₹1,060 (₹60 interest, ₹1,000 principal)
      const pay2 = webSplitRepayment(1060, loan1Principal, 60, 0);
      expect(pay2.principalPaid).toBe(1000);
      loan1Principal = pay2.remainingPrincipal; // 2000
      totalRepaid += pay2.principalPaid;
      totalInterest += pay2.interestPaid;

      // Month 3: Lump-sum closure with overpayment: hands over ₹2,500 (interest ₹40, principal ₹2,000, excess ₹460)
      const pay3 = webSplitRepayment(2500, loan1Principal, 40, 0);
      expect(pay3.principalPaid).toBe(2000);
      expect(pay3.remainingPrincipal).toBe(0);
      expect(pay3.excess).toBe(460);
      loan1Principal = pay3.remainingPrincipal;
      totalRepaid += pay3.principalPaid;
      totalInterest += pay3.interestPaid;

      expect(loan1Principal).toBe(0);

      // Verify Fund Balance after Cycle 1
      const fundAfterCycle1 = webCalculateFundBalance({
        savings: [{ amount: memberSavings, reversed: false }],
        repayments: [
          { principalPaid: pay1.principalPaid, interestPaid: pay1.interestPaid, reversed: false },
          { principalPaid: pay2.principalPaid, interestPaid: pay2.interestPaid, reversed: false },
          { principalPaid: pay3.principalPaid, interestPaid: pay3.interestPaid, reversed: false }
        ],
        loans: [{ principal: 4000, status: 'active' }],
        fines: [],
        expenses: 0
      });

      // Cash in box = Savings (2000) + Interest (80+60+40=180) + Fines (0) - LoansOutstanding (4000 - 4000 = 0) = 2180
      expect(fundAfterCycle1.loansOutstanding).toBe(0);
      expect(fundAfterCycle1.totalInterest).toBe(180);
      expect(fundAfterCycle1.fundBalance).toBe(2180);

      // 2. Cycle 2: Member takes another loan of ₹5,000
      const elig2 = webCalculateLoanEligibility(memberSavings, 3, false);
      expect(elig2.isEligible).toBe(true);

      const loan2Principal = 5000;

      // Immediate full settlement next meeting
      const payCycle2 = webSplitRepayment(5100, loan2Principal, 100, 0);
      expect(payCycle2.principalPaid).toBe(5000);
      expect(payCycle2.remainingPrincipal).toBe(0);
      totalRepaid += payCycle2.principalPaid;
      totalInterest += payCycle2.interestPaid;

      expect(totalRepaid).toBe(9000);
      expect(totalInterest).toBe(280);

      // 3. Cycle 3: Overdue restriction stops immediate 3rd loan if marked overdue
      const eligOverdue = webCalculateLoanEligibility(memberSavings, 3, true);
      expect(eligOverdue.isEligible).toBe(false);
      expect(eligOverdue.reason).toBe('overdue_loan_exists');
    });

    it('T5.FN.09 - calculateLateFine across boundary transitions: 0 days, 7 days, 8 days, and 30 days', () => {
      const finePerWeek = 15;

      // 0 days overdue
      const res0 = webCalculateLateFine('2026-03-01', '2026-03-01', finePerWeek);
      expect(res0.isOverdue).toBe(false);
      expect(res0.fineAmount).toBe(0);

      // 7 days overdue -> exactly 1 week
      const res7 = webCalculateLateFine('2026-03-01', '2026-03-08', finePerWeek);
      expect(res7.isOverdue).toBe(true);
      expect(res7.overdueWeeks).toBe(1);
      expect(res7.fineAmount).toBe(15);

      // 8 days overdue -> rounds up to 2 weeks
      const res8 = webCalculateLateFine('2026-03-01', '2026-03-09', finePerWeek);
      expect(res8.isOverdue).toBe(true);
      expect(res8.overdueWeeks).toBe(2);
      expect(res8.fineAmount).toBe(30);

      // 30 days overdue -> ceil(30/7) = 5 weeks
      const res30 = webCalculateLateFine('2026-03-01', '2026-03-31', finePerWeek);
      expect(res30.isOverdue).toBe(true);
      expect(res30.overdueWeeks).toBe(5);
      expect(res30.fineAmount).toBe(75);
    });
  });
});
