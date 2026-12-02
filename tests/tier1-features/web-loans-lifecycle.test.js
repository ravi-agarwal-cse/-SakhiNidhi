import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { calculateLoanEligibility, splitRepayment } from '../../src/lib/finance';
import { formatSmsMessage, getSmsDeepLink } from '../../src/lib/sms';

describe('Tier 1: Loans Lifecycle & Microfinance Operations', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC8.1 - Active, overdue, and paid loan listing and status tracking', async () => {
    const l1 = await db.loans.add({
      groupId: 1,
      memberId: 1,
      principal: 3000,
      status: 'active',
      dueDate: '2026-06-01'
    });
    const l2 = await db.loans.add({
      groupId: 1,
      memberId: 2,
      principal: 2000,
      status: 'overdue',
      dueDate: '2026-01-01'
    });
    await db.loans.add({
      groupId: 1,
      memberId: 3,
      principal: 0,
      status: 'paid',
      dueDate: '2026-02-01'
    });

    const activeLoans = await db.loans.where('status').equals('active').toArray();
    const overdueLoans = await db.loans.where('status').equals('overdue').toArray();

    expect(activeLoans).toHaveLength(1);
    expect(activeLoans[0].id).toBe(l1);
    expect(overdueLoans).toHaveLength(1);
    expect(overdueLoans[0].id).toBe(l2);
  });

  it('TC8.2 - Loan eligibility enforcement with 3x savings limit', async () => {
    // Seed Sita with ₹1,000 savings
    await db.savings.bulkAdd([
      { memberId: 1, amount: 500, reversed: false },
      { memberId: 1, amount: 500, reversed: false },
      { memberId: 1, amount: 200, reversed: true } // should not count
    ]);

    const sitaSavings = await db.savings.where('memberId').equals(1).toArray();
    const totalSitaSavings = sitaSavings
      .filter(s => !s.reversed)
      .reduce((sum, s) => sum + s.amount, 0);

    expect(totalSitaSavings).toBe(1000);

    const eligibility = calculateLoanEligibility(totalSitaSavings, 3, false);
    expect(eligibility.isEligible).toBe(true);
    expect(eligibility.maxAmount).toBe(3000); // 3x of 1000

    // Attempting to borrow > 3000 exceeds maximum permitted multiple
    const requestedAmount = 3500;
    const isPermitted = requestedAmount <= eligibility.maxAmount;
    expect(isPermitted).toBe(false);
  });

  it('TC8.3 - Loan Disbursal adds active loan and logs audit entry', async () => {
    const gId = 1;
    const memberId = 1;
    const principal = 2500;
    const tenureMonths = 5;
    const interestRate = 2;
    const purpose = 'बकरी पालन (Goat rearing)';

    const dueDate = new Date();
    dueDate.setMonth(dueDate.getMonth() + tenureMonths);

    const loanId = await db.loans.add({
      groupId: gId,
      memberId,
      principal,
      purpose,
      interestRate,
      tenureMonths,
      status: 'active',
      disbursedDate: new Date().toISOString().split('T')[0],
      dueDate: dueDate.toISOString().split('T')[0],
      synced: false
    });

    await logAudit(gId, 'DISBURSE_LOAN', 'loans', loanId, {
      memberId,
      principal,
      tenureMonths,
      purpose
    });

    const disbursed = await db.loans.get(loanId);
    expect(disbursed.status).toBe('active');
    expect(disbursed.principal).toBe(2500);
    expect(disbursed.purpose).toBe(purpose);

    const audit = await db.audit_log.where('action').equals('DISBURSE_LOAN').first();
    expect(audit).toBeDefined();
    expect(audit.entityId).toBe(loanId);
  });

  it('TC8.4 - Direct Loan Repayment execution with loan closure upon full settlement', async () => {
    const loanId = await db.loans.add({
      groupId: 1,
      memberId: 1,
      principal: 1000,
      status: 'active'
    });

    const repaymentAmount = 1020; // 1000 principal + 20 interest
    const split = splitRepayment(repaymentAmount, 1000, 20, 0);

    expect(split.principalPaid).toBe(1000);
    expect(split.remainingPrincipal).toBe(0);

    // Persist repayment record
    await db.repayments.add({
      loanId,
      memberId: 1,
      meetingId: null,
      amount: repaymentAmount,
      principalPaid: split.principalPaid,
      interestPaid: split.interestPaid,
      finePaid: split.finePaid,
      date: '2026-03-01',
      reversed: false,
      synced: false
    });

    // Update loan
    await db.loans.update(loanId, {
      principal: split.remainingPrincipal,
      status: split.remainingPrincipal === 0 ? 'paid' : 'active'
    });

    const updatedLoan = await db.loans.get(loanId);
    expect(updatedLoan.status).toBe('paid');
    expect(updatedLoan.principal).toBe(0);
  });

  it('TC8.5 - SMS Overdue Alert Generation for overdue borrowers', () => {
    const message = formatSmsMessage({
      type: 'overdue_alert',
      memberName: 'Parvati Soren',
      groupName: 'सखी मंडल',
      amount: 1200,
      language: 'hi'
    });

    expect(message).toContain('Parvati Soren');
    expect(message).toContain('₹1200');
    expect(message).toContain('overdue');

    const deepLink = getSmsDeepLink('+919835123402', message);
    expect(deepLink).toMatch(/^sms:\+919835123402[?&]body=/);
  });
});
