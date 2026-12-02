import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { splitRepayment, calculateFundBalance, calculateMonthlyInterest } from '../../src/lib/finance';

describe('Tier 3 Pipeline: Active Loan -> Meeting Repayments -> Full Settlement & Closure', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC3.X3 - Multi-meeting repayment cycle completes with full loan settlement and fund recovery', async () => {
    const groupId = 1;
    const sitaId = 1;

    // 1. Seed active loan of ₹800 (tenure 4 months, 2% monthly interest)
    const loanId = await db.loans.add({
      groupId,
      memberId: sitaId,
      principal: 800,
      interestRate: 2,
      tenureMonths: 4,
      status: 'active',
      disbursedDate: '2026-01-01',
      dueDate: '2026-05-01'
    });

    // 2. Meeting #1 Repayment: Sita pays 1st installment (₹200 principal + ₹16 monthly interest = ₹216)
    const monthlyInt1 = calculateMonthlyInterest(800, 2); // 16
    expect(monthlyInt1).toBe(16);

    const split1 = splitRepayment(216, 800, monthlyInt1, 0);
    expect(split1.principalPaid).toBe(200);
    expect(split1.interestPaid).toBe(16);
    expect(split1.remainingPrincipal).toBe(600);

    // Record repayment in DB
    await db.repayments.add({
      loanId,
      memberId: sitaId,
      meetingId: 1,
      amount: 216,
      principalPaid: split1.principalPaid,
      interestPaid: split1.interestPaid,
      finePaid: split1.finePaid,
      date: '2026-02-01',
      reversed: false
    });

    // Update loan record
    await db.loans.update(loanId, {
      principal: split1.remainingPrincipal
    });

    let currentLoan = await db.loans.get(loanId);
    expect(currentLoan.principal).toBe(600);
    expect(currentLoan.status).toBe('active');

    // 3. Meeting #2 Repayment: Sita pays remaining full debt of ₹600 + ₹12 interest = ₹612
    const monthlyInt2 = calculateMonthlyInterest(600, 2); // 12
    expect(monthlyInt2).toBe(12);

    const split2 = splitRepayment(612, 600, monthlyInt2, 0);
    expect(split2.principalPaid).toBe(600);
    expect(split2.interestPaid).toBe(12);
    expect(split2.remainingPrincipal).toBe(0);

    // Record 2nd repayment in DB
    await db.repayments.add({
      loanId,
      memberId: sitaId,
      meetingId: 2,
      amount: 612,
      principalPaid: split2.principalPaid,
      interestPaid: split2.interestPaid,
      finePaid: split2.finePaid,
      date: '2026-03-01',
      reversed: false
    });

    // Update loan to paid
    await db.loans.update(loanId, {
      principal: split2.remainingPrincipal,
      status: split2.remainingPrincipal === 0 ? 'paid' : 'active'
    });

    await logAudit(groupId, 'CLOSE_LOAN', 'loans', loanId, {
      finalPrincipalPaid: 600,
      totalRepaymentsCount: 2
    });

    // 4. Verify Loan Closure
    const closedLoan = await db.loans.get(loanId);
    expect(closedLoan.status).toBe('paid');
    expect(closedLoan.principal).toBe(0);

    // 5. Verify Fund Balance reflects full principal recovery + ₹28 total interest earned
    const allRepayments = await db.repayments.where('loanId').equals(loanId).toArray();
    expect(allRepayments).toHaveLength(2);

    const fund = calculateFundBalance({
      savings: [{ amount: 1000, reversed: false }], // Base savings
      repayments: allRepayments,
      loans: [{ principal: 800, status: 'paid' }],
      fines: [],
      expenses: 0
    });

    // Total savings: 1000
    // Total interest earned: 16 + 12 = 28
    // Total principal repaid: 200 + 600 = 800
    // Loans outstanding: 800 - 800 = 0
    // Fund balance: 1000 + 28 - 0 = 1028
    expect(fund.totalInterest).toBe(28);
    expect(fund.loansOutstanding).toBe(0);
    expect(fund.fundBalance).toBe(1028);
  });
});
