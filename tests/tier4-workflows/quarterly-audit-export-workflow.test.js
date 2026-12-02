import { describe, it, expect, beforeEach } from 'vitest';
import QRCode from 'qrcode';
import { db } from '../../src/lib/db';
import {
  generateMemberPassbookPdf,
  generateCashBookPdf,
  generateLoanRegisterPdf,
  generateAttendanceRegisterPdf
} from '../../src/lib/pdf';
import { calculateFundBalance } from '../../src/lib/finance';

describe('Tier 4 Workflow: End-of-Quarter Financial Audit, PDF & JSON Export', () => {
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

  it('TC4.W3 - Full quarterly audit: 12 meetings, 120 savings, 4 loans, 10 repayments -> PDF registers, QR code, and JSON backup', async () => {
    // 1. Seed 1 group & 10 members
    const groupId = await db.groups.add({
      name: 'सखी मंडल सुंदरनगर',
      village: 'Sundarnagar',
      weeklySaving: 100
    });

    const members = [];
    for (let i = 1; i <= 10; i++) {
      const id = await db.members.add({
        groupId,
        name: `Member ${i}`,
        role: i === 1 ? 'President' : 'member',
        active: true
      });
      members.push({ id, name: `Member ${i}` });
    }

    // 2. Seed 12 meetings & 120 savings (12 meetings x 10 members x ₹100 = ₹12,000 savings)
    const savings = [];
    const meetings = [];
    const attendance = [];

    for (let m = 1; m <= 12; m++) {
      const mDate = `2026-0${Math.floor((m - 1) / 4) + 1}-0${((m - 1) % 4) * 7 + 1}`;
      const mId = await db.meetings.add({
        groupId,
        meetingNumber: m,
        meetingDate: mDate,
        isLocked: true
      });
      meetings.push({ id: mId, meetingNumber: m, meetingDate: mDate });

      for (const member of members) {
        await db.attendance.add({
          meetingId: mId,
          memberId: member.id,
          status: 'present',
          date: mDate
        });
        attendance.push({ meetingId: mId, memberId: member.id, status: 'present' });

        const sId = await db.savings.add({
          groupId,
          meetingId: mId,
          memberId: member.id,
          amount: 100,
          date: mDate,
          reversed: false
        });
        savings.push({ id: sId, memberId: member.id, amount: 100, date: mDate });
      }
    }
    expect(meetings).toHaveLength(12);
    expect(savings).toHaveLength(120);

    // 3. Seed 4 Loans (disbursed in meetings 3, 5, 7, 9)
    const loans = [];
    const loanBorrowers = [members[0], members[1], members[2], members[3]];
    for (let l = 0; l < 4; l++) {
      const lId = await db.loans.add({
        groupId,
        memberId: loanBorrowers[l].id,
        principal: 2000,
        purpose: 'व्यवसाय (Business)',
        status: l === 0 ? 'paid' : 'active'
      });
      loans.push({ id: lId, memberId: loanBorrowers[l].id, principal: 2000, status: l === 0 ? 'paid' : 'active' });
    }
    expect(loans).toHaveLength(4);

    // 4. Seed 10 Repayments
    const repayments = [];
    for (let r = 1; r <= 10; r++) {
      const repId = await db.repayments.add({
        loanId: loans[0].id,
        memberId: loanBorrowers[0].id,
        meetingId: r + 2,
        amount: 220,
        principalPaid: 200,
        interestPaid: 20,
        finePaid: 0,
        date: '2026-03-01',
        reversed: false
      });
      repayments.push({ id: repId, principalPaid: 200, interestPaid: 20, finePaid: 0 });
    }
    expect(repayments).toHaveLength(10);

    // 5. Generate Quarterly Reports & Registers
    const group = await db.groups.get(groupId);

    // 5a. Member Passbook PDF
    expect(() => {
      generateMemberPassbookPdf({
        group,
        member: members[0],
        savings: savings.filter(s => s.memberId === members[0].id),
        repayments
      });
    }).not.toThrow();

    // 5b. Group Cash Book PDF
    const fund = calculateFundBalance({
      savings,
      repayments,
      loans,
      fines: [],
      expenses: 200
    });
    expect(() => {
      generateCashBookPdf({
        group,
        savings,
        repayments,
        loans,
        summary: fund
      });
    }).not.toThrow();

    // 5c. Loan Register PDF
    expect(() => {
      generateLoanRegisterPdf({
        group,
        loans,
        members
      });
    }).not.toThrow();

    // 5d. Attendance Register PDF
    expect(() => {
      generateAttendanceRegisterPdf({
        group,
        members,
        meetings,
        attendance
      });
    }).not.toThrow();

    // 6. Generate Bank Officer QR Code
    const qrDataUrl = await QRCode.toDataURL(`http://localhost:5173/bank/${groupId}`, { width: 150 });
    expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);

    // 7. Full JSON Backup Export
    const backup = {
      exportedAt: new Date().toISOString(),
      groups: await db.groups.toArray(),
      members: await db.members.toArray(),
      meetings: await db.meetings.toArray(),
      attendance: await db.attendance.toArray(),
      savings: await db.savings.toArray(),
      loans: await db.loans.toArray(),
      repayments: await db.repayments.toArray()
    };

    expect(backup.groups).toHaveLength(1);
    expect(backup.members).toHaveLength(10);
    expect(backup.meetings).toHaveLength(12);
    expect(backup.attendance).toHaveLength(120);
    expect(backup.savings).toHaveLength(120);
    expect(backup.loans).toHaveLength(4);
    expect(backup.repayments).toHaveLength(10);

    // 8. Database Reset & Clean Re-initialization
    await Promise.all(db.tables.map(t => t.clear()));
    for (const t of db.tables) {
      const c = await t.count();
      expect(c).toBe(0);
    }
  });
});
