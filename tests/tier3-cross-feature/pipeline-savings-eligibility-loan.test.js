import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { calculateLoanEligibility, calculateFundBalance } from '../../src/lib/finance';

describe('Tier 3 Pipeline: Savings Accumulation -> Loan Eligibility -> Loan Disbursement', () => {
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

  it('TC3.X2 - Pipeline: Savings accumulation across meetings increases borrowing power leading to loan disbursal', async () => {
    const groupId = await db.groups.add({
      name: 'Sakhi Mandal',
      weeklySaving: 100,
      maxLoanMultiple: 3
    });

    const sitaId = await db.members.add({
      groupId,
      name: 'Sita Hansda',
      role: 'member',
      active: true
    });

    // 1. Accumulate savings across 3 weekly meetings: 100 + 100 + 100 = ₹300
    for (let m = 1; m <= 3; m++) {
      await db.savings.add({
        groupId,
        meetingId: m,
        memberId: sitaId,
        amount: 100,
        date: `2026-03-0${m}`,
        reversed: false
      });
    }

    const sitaSavings = await db.savings.where('memberId').equals(sitaId).toArray();
    const totalSavings = sitaSavings
      .filter(s => !s.reversed)
      .reduce((sum, s) => sum + s.amount, 0);
    expect(totalSavings).toBe(300);

    // 2. Assess Loan Eligibility: 3x multiple rule
    const maxMultiple = 3;
    const eligibility = calculateLoanEligibility(totalSavings, maxMultiple, false);

    expect(eligibility.isEligible).toBe(true);
    expect(eligibility.maxAmount).toBe(900); // 300 * 3 = ₹900
    expect(eligibility.reason).toBe('eligible');

    // 3. Ineligible loan request (₹1,200 exceeds ₹900 max limit)
    const excessRequest = 1200;
    const isExcessAllowed = excessRequest <= eligibility.maxAmount;
    expect(isExcessAllowed).toBe(false);

    // 4. Eligible loan disbursal: ₹800 principal, 4 months tenure, 2% monthly interest
    const principal = 800;
    const tenureMonths = 4;
    const interestRate = 2;
    const disbursedDate = '2026-03-22';
    const dueDate = '2026-07-22';

    const loanId = await db.loans.add({
      groupId,
      memberId: sitaId,
      principal,
      purpose: 'सिलाई मशीन (Sewing machine)',
      interestRate,
      tenureMonths,
      status: 'active',
      disbursedDate,
      dueDate,
      synced: false
    });

    await logAudit(groupId, 'DISBURSE_LOAN', 'loans', loanId, {
      memberId: sitaId,
      principal,
      tenureMonths
    });

    // 5. Verify database state
    const loanRecord = await db.loans.get(loanId);
    expect(loanRecord).toBeDefined();
    expect(loanRecord.status).toBe('active');
    expect(loanRecord.principal).toBe(800);

    const auditEntry = await db.audit_log.where('action').equals('DISBURSE_LOAN').first();
    expect(auditEntry).toBeDefined();
    expect(auditEntry.entityId).toBe(loanId);

    // 6. Fund balance check: total savings pool ₹3,000 (from 10 members) minus ₹800 disbursed loan
    const groupSavings = [
      ...sitaSavings,
      ...Array.from({ length: 9 }).map(() => ({ amount: 300, reversed: false }))
    ];
    const balance = calculateFundBalance({
      savings: groupSavings,
      repayments: [],
      loans: [loanRecord],
      fines: [],
      expenses: 0
    });

    // Total savings = 300 + 2700 = 3000
    // Loans outstanding = 800
    // Fund balance = 3000 - 800 = 2200
    expect(balance.totalSavings).toBe(3000);
    expect(balance.loansOutstanding).toBe(800);
    expect(balance.fundBalance).toBe(2200);
  });
});
