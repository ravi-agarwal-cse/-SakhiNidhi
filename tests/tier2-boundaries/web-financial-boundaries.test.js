import { describe, it, expect } from 'vitest';
import {
  calculateFundBalance,
  splitRepayment,
  calculateLoanEligibility,
  calculateLateFine,
  generateRepaymentSchedule
} from '../../src/lib/finance';

describe('Tier 2: Web Financial Boundary & Corner Cases', () => {
  it('TC2.B1 - Negative, null, undefined, or NaN inputs are coerced safely to zero', () => {
    const corruptedInput = {
      savings: [
        { amount: NaN, reversed: false },
        { amount: undefined, reversed: false },
        { amount: 'abc', reversed: false },
        { amount: 500, reversed: false }
      ],
      repayments: [
        { principalPaid: -100, interestPaid: 'invalid', finePaid: null, reversed: false }
      ],
      loans: [
        { principal: 2000, status: 'active' }
      ],
      fines: [{ amount: 'corrupt' }],
      expenses: 100
    };

    const result = calculateFundBalance(corruptedInput);
    expect(result.fundBalance).toBeGreaterThanOrEqual(0);
    expect(isNaN(result.fundBalance)).toBe(false);
    expect(result.totalSavings).toBe(500); // Only valid positive number counted
  });

  it('TC2.B2 - Repayment exceeding total debt returns excess cash precisely', () => {
    // Total debt: 1000 principal, 50 interest, 20 fine = 1070
    // Borrower hands over ₹5,000
    const split = splitRepayment(5000, 1000, 50, 20);

    expect(split.finePaid).toBe(20);
    expect(split.interestPaid).toBe(50);
    expect(split.principalPaid).toBe(1000);
    expect(split.remainingPrincipal).toBe(0);
    expect(split.excess).toBe(3930); // 5000 - 1070
  });

  it('TC2.B3 - Micro-Repayment less than late fine leaves principal and interest unpaid', () => {
    // Borrower hands over only ₹5 cash when fine is ₹20, interest is ₹50, principal is ₹1,000
    const split = splitRepayment(5, 1000, 50, 20);

    expect(split.finePaid).toBe(5);
    expect(split.interestPaid).toBe(0);
    expect(split.principalPaid).toBe(0);
    expect(split.remainingPrincipal).toBe(1000);
    expect(split.excess).toBe(0);
  });

  it('TC2.B4 - Single Month Loan Tenure Amortization boundary', () => {
    // 1-month tenure loan of ₹1,000 at 2% monthly interest
    const schedule = generateRepaymentSchedule(1000, 2, 1, '2026-04-01');

    expect(schedule).toHaveLength(1);
    expect(schedule[0].monthNumber).toBe(1);
    expect(schedule[0].principalDue).toBe(1000);
    expect(schedule[0].interestDue).toBe(20);
    expect(schedule[0].totalDue).toBe(1020);
    expect(schedule[0].balanceAfter).toBe(0);
  });

  it('TC2.B5 - Boundary Loan Limits: exact boundary vs boundary + 1', () => {
    const memberSavings = 500;
    const maxMultiple = 3;
    const eligibility = calculateLoanEligibility(memberSavings, maxMultiple, false);

    expect(eligibility.isEligible).toBe(true);
    expect(eligibility.maxAmount).toBe(1500); // 500 * 3

    // Exact boundary
    const isExactEligible = 1500 <= eligibility.maxAmount;
    expect(isExactEligible).toBe(true);

    // One rupee above boundary
    const isAboveEligible = 1501 <= eligibility.maxAmount;
    expect(isAboveEligible).toBe(false);
  });

  it('TC2.B6 - Due date exactly equal to current date is not overdue', () => {
    const currentDate = '2026-03-15';
    const dueDate = '2026-03-15';

    const fineResult = calculateLateFine(dueDate, currentDate, 10);
    expect(fineResult.isOverdue).toBe(false);
    expect(fineResult.fineAmount).toBe(0);
    expect(fineResult.overdueWeeks).toBe(0);
  });
});
