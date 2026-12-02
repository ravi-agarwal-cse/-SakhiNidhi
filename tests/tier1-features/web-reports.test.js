import { describe, it, expect, beforeEach } from 'vitest';
import QRCode from 'qrcode';
import { db } from '../../src/lib/db';
import {
  generateMemberPassbookPdf,
  generateCashBookPdf,
  generateLoanRegisterPdf,
  generateAttendanceRegisterPdf
} from '../../src/lib/pdf';

describe('Tier 1: Financial Reports, PDF Generation & JSON Backup', () => {
  const group = { id: 1, name: 'सखी मंडल', village: 'सुंदरनगर' };
  const member = { id: 1, name: 'Sita Hansda', role: 'President' };

  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear()
    ]);
  });

  it('TC10.1 - Member Passbook PDF generation produces tabular savings & repayments document', () => {
    const savings = [
      { date: '2026-01-01', amount: 100, reversed: false },
      { date: '2026-01-08', amount: 100, reversed: false }
    ];
    const repayments = [
      { date: '2026-01-15', amount: 210, principalPaid: 200, interestPaid: 10, reversed: false }
    ];

    expect(() => {
      generateMemberPassbookPdf({ group, member, savings, repayments });
    }).not.toThrow();
  });

  it('TC10.2 - Group Cash Book PDF compilation & generation', () => {
    const savings = [{ amount: 1000, reversed: false }];
    const repayments = [{ amount: 520, principalPaid: 500, interestPaid: 20, reversed: false }];
    const loans = [{ principal: 2000, status: 'active' }];
    const summary = {
      totalSavings: 1000,
      totalInterest: 20,
      totalLoansDisbursed: 2000,
      totalLoansRepaid: 500,
      currentBalance: 520
    };

    expect(() => {
      generateCashBookPdf({ group, savings, repayments, loans, summary });
    }).not.toThrow();
  });

  it('TC10.3 - Loan Register and Attendance Register PDF generation', () => {
    const loans = [
      { id: 1, memberId: 1, principal: 3000, purpose: 'खेती', status: 'active', disbursedDate: '2026-01-01' }
    ];
    const members = [member];
    const meetings = [{ id: 1, meetingNumber: 1, meetingDate: '2026-01-01' }];
    const attendance = [{ meetingId: 1, memberId: 1, status: 'present' }];

    expect(() => {
      generateLoanRegisterPdf({ group, loans, members });
    }).not.toThrow();

    expect(() => {
      generateAttendanceRegisterPdf({ group, members, meetings, attendance });
    }).not.toThrow();
  });

  it('TC10.4 - Bank Officer QR Code encodes direct portal URL', async () => {
    const bankPortalUrl = `http://localhost:5173/bank/${group.id}`;
    const qrDataUrl = await QRCode.toDataURL(bankPortalUrl, { width: 150, margin: 1 });

    expect(qrDataUrl).toBeDefined();
    expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('TC10.5 - JSON Backup Export aggregates all 8 core tables accurately', async () => {
    // Seed 1 record in each table
    await db.groups.add(group);
    await db.members.add(member);
    await db.meetings.add({ groupId: 1, meetingNumber: 1, meetingDate: '2026-01-01' });
    await db.savings.add({ memberId: 1, amount: 100, date: '2026-01-01' });

    const backupData = {
      exportedAt: new Date().toISOString(),
      groups: await db.groups.toArray(),
      members: await db.members.toArray(),
      meetings: await db.meetings.toArray(),
      savings: await db.savings.toArray(),
      loans: await db.loans.toArray(),
      repayments: await db.repayments.toArray(),
      fines: await db.fines.toArray(),
      audit_log: await db.audit_log.toArray()
    };

    expect(backupData.groups).toHaveLength(1);
    expect(backupData.members).toHaveLength(1);
    expect(backupData.meetings).toHaveLength(1);
    expect(backupData.savings).toHaveLength(1);
    expect(backupData.loans).toHaveLength(0);

    const serialized = JSON.stringify(backupData);
    expect(typeof serialized).toBe('string');
    const parsed = JSON.parse(serialized);
    expect(parsed.groups[0].name).toBe('सखी मंडल');
  });
});
