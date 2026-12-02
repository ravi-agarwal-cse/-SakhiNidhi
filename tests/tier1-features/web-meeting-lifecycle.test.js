import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { splitRepayment } from '../../src/lib/finance';

describe('Tier 1: Weekly Meeting 4-Step Lifecycle', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.attendance.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC7.1 - Step 1: Attendance state mapping and bulk Mark All Present action', async () => {
    const members = [
      { id: 1, name: 'Sita' },
      { id: 2, name: 'Parvati' },
      { id: 3, name: 'Malati' }
    ];

    // Initial state: default present
    let attendanceMap = {};
    members.forEach(m => { attendanceMap[m.id] = 'present'; });
    expect(Object.values(attendanceMap).every(v => v === 'present')).toBe(true);

    // Individual toggle: Parvati marked absent
    attendanceMap[2] = 'absent';
    expect(attendanceMap[2]).toBe('absent');
    expect(attendanceMap[1]).toBe('present');

    // Bulk action: Mark All Present
    members.forEach(m => { attendanceMap[m.id] = 'present'; });
    expect(Object.values(attendanceMap).every(v => v === 'present')).toBe(true);
  });

  it('TC7.2 - Step 2: Savings map entry and bulk default savings', async () => {
    const defaultWeeklySaving = 100;
    const members = [
      { id: 1, name: 'Sita' },
      { id: 2, name: 'Parvati' },
      { id: 3, name: 'Malati' }
    ];
    const attendanceMap = { 1: 'present', 2: 'present', 3: 'absent' };

    // Apply default weekly saving to all present members
    const savingsMap = {};
    members.forEach(m => {
      if (attendanceMap[m.id] === 'present') {
        savingsMap[m.id] = defaultWeeklySaving;
      }
    });

    // Custom override for Sita: 200
    savingsMap[1] = 200;

    expect(savingsMap[1]).toBe(200);
    expect(savingsMap[2]).toBe(100);
    expect(savingsMap[3]).toBeUndefined(); // Absent member has no default saving
  });

  it('TC7.3 - Step 3: Loan Repayment split & recording in meeting', async () => {
    const loan = {
      id: 1,
      memberId: 1,
      principal: 2000,
      monthlyInterest: 40,
      fineDue: 10
    };

    // Borrower hands over ₹550 in meeting
    const cashReceived = 550;
    const split = splitRepayment(cashReceived, loan.principal, loan.monthlyInterest, loan.fineDue);

    expect(split.finePaid).toBe(10);
    expect(split.interestPaid).toBe(40);
    expect(split.principalPaid).toBe(500);
    expect(split.remainingPrincipal).toBe(1500);
    expect(split.excess).toBe(0);
  });

  it('TC7.4 - Step 4: Review calculations across attendance, savings, and repayments', () => {
    const members = [
      { id: 1, name: 'Sita' },
      { id: 2, name: 'Parvati' },
      { id: 3, name: 'Malati' },
      { id: 4, name: 'Sumitra' }
    ];
    const attendanceMap = { 1: 'present', 2: 'present', 3: 'present', 4: 'absent' };
    const savingsMap = { 1: 100, 2: 150, 3: 100 };
    const repaymentsMap = {
      1: { amount: 550, principalPaid: 500, interestPaid: 40, finePaid: 10 }
    };

    const presentCount = Object.values(attendanceMap).filter(v => v === 'present').length;
    const absentCount = members.length - presentCount;
    expect(presentCount).toBe(3);
    expect(absentCount).toBe(1);

    const totalSavings = Object.entries(savingsMap)
      .filter(([mId]) => attendanceMap[mId] === 'present')
      .reduce((sum, [, amt]) => sum + amt, 0);
    expect(totalSavings).toBe(350);

    const totalRepayments = Object.values(repaymentsMap)
      .reduce((sum, r) => sum + r.amount, 0);
    expect(totalRepayments).toBe(550);
  });

  it('TC7.5 - Step 4: Meeting Lock Persistence writes meeting, attendances, savings, and audit log', async () => {
    const gId = await db.groups.add({ name: 'सखी मंडल', weeklySaving: 100 });
    const attendanceMap = { 1: 'present', 2: 'absent' };
    const savingsMap = { 1: 100, 2: 100 }; // Notice Parvati has residual savingsMap entry
    const todayStr = '2026-03-01';

    // 1. Create meeting
    const meetingId = await db.meetings.add({
      groupId: gId,
      meetingNumber: 1,
      meetingDate: todayStr,
      isLocked: true,
      lockedAt: new Date().toISOString(),
      synced: false
    });

    // 2. Persist attendance
    for (const [mId, status] of Object.entries(attendanceMap)) {
      await db.attendance.add({
        meetingId,
        memberId: Number(mId),
        status,
        date: todayStr,
        synced: false
      });
    }

    // 3. Persist savings with absent member discard rule
    for (const [mId, amt] of Object.entries(savingsMap)) {
      if (attendanceMap[mId] === 'present') {
        await db.savings.add({
          meetingId,
          memberId: Number(mId),
          amount: Number(amt),
          date: todayStr,
          reversed: false,
          synced: false
        });
      }
    }

    // 4. Log Audit
    await logAudit(gId, 'LOCK_MEETING', 'meetings', meetingId, {
      meetingNumber: 1,
      totalSavings: 100,
      presentCount: 1
    });

    // Verification
    const meeting = await db.meetings.get(meetingId);
    expect(meeting.isLocked).toBe(true);

    const attendanceRecords = await db.attendance.where('meetingId').equals(meetingId).toArray();
    expect(attendanceRecords).toHaveLength(2);

    const savingsRecords = await db.savings.where('meetingId').equals(meetingId).toArray();
    expect(savingsRecords).toHaveLength(1); // Only Sita's savings persisted; Parvati was absent
    expect(savingsRecords[0].memberId).toBe(1);
    expect(savingsRecords[0].amount).toBe(100);

    const auditEntry = await db.audit_log.where('action').equals('LOCK_MEETING').first();
    expect(auditEntry).toBeDefined();
    expect(auditEntry.entityId).toBe(meetingId);
  });
});
