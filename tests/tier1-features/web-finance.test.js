import { describe, it, expect } from 'vitest';
import {
  calculateFundBalance,
  calculateMonthlyInterest,
  splitRepayment,
  calculateLoanEligibility,
  calculateLateFine,
  generateRepaymentSchedule
} from '../../src/lib/finance';

describe('Tier 1: Web Pure Financial Accounting Engine', () => {
  it('TC1.1 - Fund Balance Calculation with savings, repayments, loans, and expenses', () => {
    const savings = [
      { amount: 500, reversed: false },
      { amount: 1000, reversed: false },
      { amount: 200, reversed: true } // should be ignored
    ];
    const repayments = [
      { principalPaid: 1000, interestPaid: 100, finePaid: 20, reversed: false },
      { principalPaid: 500, interestPaid: 50, finePaid: 0, reversed: true } // should be ignored
    ];
    const loans = [
      { principal: 3000, status: 'active' },
      { principal: 1000, status: 'cancelled' } // should be ignored
    ];
    const fines = [{ amount: 30 }];
    const expenses = 50;

    const result = calculateFundBalance({
      savings,
      repayments,
      loans,
      fines,
      expenses
    });

    // totalSavings: 500 + 1000 = 1500
    // totalInterest: 100
    // totalFines: 20 + 30 = 50
    // totalDisbursed: 3000
    // totalPrincipalRepaid: 1000
    // loansOutstanding: 3000 - 1000 = 2000
    // fundBalance: 1500 + 100 + 50 - 2000 - 50 = -400 -> clamped to 0
    expect(result.totalSavings).toBe(1500);
    expect(result.totalInterest).toBe(100);
    expect(result.totalFines).toBe(50);
    expect(result.loansOutstanding).toBe(2000);
    expect(result.fundBalance).toBe(0);

    // Positive cashbox balance case
    const positiveResult = calculateFundBalance({
      savings: [{ amount: 2500 }],
      repayments: [{ principalPaid: 1000, interestPaid: 150, finePaid: 50 }],
      loans: [{ principal: 2000, status: 'active' }],
      fines: [],
      expenses: 50
    });
    // totalSavings: 2500, totalInterest: 150, totalFines: 50
    // loansOutstanding: 2000 - 1000 = 1000
    // fundBalance: 2500 + 150 + 50 - 1000 - 50 = 1650
    expect(positiveResult.totalSavings).toBe(2500);
    expect(positiveResult.totalInterest).toBe(150);
    expect(positiveResult.loansOutstanding).toBe(1000);
    expect(positiveResult.fundBalance).toBe(1650);
  });

  it('TC1.2 - Monthly Interest Calculation across interest rates and principals', () => {
    // 5000 at 2% monthly = 100
    expect(calculateMonthlyInterest(5000, 2)).toBe(100);

    // 3500 at 1.5% monthly = 52.5 -> rounds to 53
    expect(calculateMonthlyInterest(3500, 1.5)).toBe(53);

    // 0 principal = 0
    expect(calculateMonthlyInterest(0, 2)).toBe(0);

    // Default rate (2%)
    expect(calculateMonthlyInterest(10000)).toBe(200);
  });

  it('TC1.3 - Waterfall Repayment Split priority: Late Fine -> Interest -> Principal -> Excess', () => {
    // Exact payment: fine (20) + interest (80) + principal (500) = 600
    const split1 = splitRepayment(600, 2000, 80, 20);
    expect(split1.finePaid).toBe(20);
    expect(split1.interestPaid).toBe(80);
    expect(split1.principalPaid).toBe(500);
    expect(split1.remainingPrincipal).toBe(1500);
    expect(split1.excess).toBe(0);

    // Partial payment covering fine and part of interest: 50 cash, fine 20, int 80
    const split2 = splitRepayment(50, 1000, 80, 20);
    expect(split2.finePaid).toBe(20);
    expect(split2.interestPaid).toBe(30);
    expect(split2.principalPaid).toBe(0);
    expect(split2.remainingPrincipal).toBe(1000);
    expect(split2.excess).toBe(0);

    // Overpayment returning excess: 1500 cash on debt of 1000 principal + 50 interest
    const split3 = splitRepayment(1500, 1000, 50, 0);
    expect(split3.finePaid).toBe(0);
    expect(split3.interestPaid).toBe(50);
    expect(split3.principalPaid).toBe(1000);
    expect(split3.remainingPrincipal).toBe(0);
    expect(split3.excess).toBe(450);
  });

  it('TC1.4 - Loan Eligibility Assessment with 3x savings rule and overdue lock', () => {
    // Eligible member with 1000 savings -> max loan 3000
    const res1 = calculateLoanEligibility(1000, 3, false);
    expect(res1.isEligible).toBe(true);
    expect(res1.maxAmount).toBe(3000);
    expect(res1.reason).toBe('eligible');

    // Member with overdue loan is barred
    const res2 = calculateLoanEligibility(2000, 3, true);
    expect(res2.isEligible).toBe(false);
    expect(res2.maxAmount).toBe(0);
    expect(res2.reason).toBe('overdue_loan_exists');

    // Member with 0 savings is barred
    const res3 = calculateLoanEligibility(0, 3, false);
    expect(res3.isEligible).toBe(false);
    expect(res3.maxAmount).toBe(0);
    expect(res3.reason).toBe('zero_savings');
  });

  it('TC1.5 - Late Fine Estimation based on overdue days and weeks', () => {
    const dueDate = '2026-01-01';
    const currentDate15DaysLater = '2026-01-16'; // 15 days diff -> ceil(15/7) = 3 overdue weeks
    const fineResult = calculateLateFine(dueDate, currentDate15DaysLater, 10);

    expect(fineResult.isOverdue).toBe(true);
    expect(fineResult.overdueDays).toBe(15);
    expect(fineResult.overdueWeeks).toBe(3);
    expect(fineResult.fineAmount).toBe(30); // 3 * 10

    // Not overdue when current date is before due date
    const futureResult = calculateLateFine('2026-05-01', '2026-04-01', 10);
    expect(futureResult.isOverdue).toBe(false);
    expect(futureResult.fineAmount).toBe(0);
  });

  it('TC1.6 - Amortized Repayment Schedule with monthly EMI breakdown', () => {
    const principal = 5000;
    const rate = 2; // 2% per month
    const tenure = 5; // 5 months
    const startDate = '2026-01-01';

    const schedule = generateRepaymentSchedule(principal, rate, tenure, startDate);

    expect(schedule).toHaveLength(5);
    expect(schedule[0].monthNumber).toBe(1);
    expect(schedule[0].principalDue).toBe(1000);
    expect(schedule[0].interestDue).toBe(100); // 5000 * 0.02
    expect(schedule[0].totalDue).toBe(1100);
    expect(schedule[0].balanceAfter).toBe(4000);

    // Final month balanceAfter must reach 0
    const lastMonth = schedule[4];
    expect(lastMonth.monthNumber).toBe(5);
    expect(lastMonth.balanceAfter).toBe(0);

    // Sum of principalDue must exactly equal original principal
    const totalPrincipal = schedule.reduce((sum, item) => sum + item.principalDue, 0);
    expect(totalPrincipal).toBe(5000);
  });
});
