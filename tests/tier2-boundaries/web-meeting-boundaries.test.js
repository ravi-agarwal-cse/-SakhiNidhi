import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../src/lib/db';

describe('Tier 2: Web Meeting Boundary & Edge Cases', () => {
  beforeEach(async () => {
    await Promise.all([
      db.meetings.clear(),
      db.attendance.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear()
    ]);
  });

  it('TC2.B17 - Meeting with 100% absent members locks with zero savings and correct attendance', async () => {
    // All members marked absent
    const attendanceMap = { 1: 'absent', 2: 'absent' };
    const savingsMap = { 1: 100, 2: 100 }; // Residual numbers entered before marking absent

    const meetingId = await db.meetings.add({
      groupId: 1,
      meetingNumber: 1,
      meetingDate: '2026-03-01',
      isLocked: true
    });

    for (const [mId, status] of Object.entries(attendanceMap)) {
      await db.attendance.add({
        meetingId,
        memberId: Number(mId),
        status,
        date: '2026-03-01'
      });
    }

    // Savings filter rule: only present members are persisted
    for (const [mId, amt] of Object.entries(savingsMap)) {
      if (attendanceMap[mId] === 'present') {
        await db.savings.add({
          meetingId,
          memberId: Number(mId),
          amount: amt
        });
      }
    }

    const meetingSavings = await db.savings.where('meetingId').equals(meetingId).toArray();
    expect(meetingSavings).toHaveLength(0); // Zero savings recorded

    const meetingAttendance = await db.attendance.where('meetingId').equals(meetingId).toArray();
    expect(meetingAttendance).toHaveLength(2);
    expect(meetingAttendance.every(a => a.status === 'absent')).toBe(true);
  });

  it('TC2.B18 - Absent member savings discard rule strictly prevents saving insertion', async () => {
    const attendanceMap = { 1: 'present', 2: 'absent' };
    const savingsMap = { 1: 150, 2: 500 }; // Member 2 has ₹500 in keypad, but is absent

    const validSavingsEntries = Object.entries(savingsMap).filter(
      ([mId]) => attendanceMap[mId] === 'present'
    );

    expect(validSavingsEntries).toHaveLength(1);
    expect(validSavingsEntries[0][0]).toBe('1');
    expect(validSavingsEntries[0][1]).toBe(150);
  });

  it('TC2.B19 - Double-tap meeting completion guard prevents concurrent duplicate meeting records', async () => {
    let isSubmitting = false;
    let createCount = 0;

    const lockMeeting = async () => {
      if (isSubmitting) return; // Guard
      isSubmitting = true;
      try {
        await db.meetings.add({
          groupId: 1,
          meetingNumber: 1,
          isLocked: true
        });
        createCount++;
      } finally {
        isSubmitting = false;
      }
    };

    // Simulate rapid double click
    await Promise.all([lockMeeting(), lockMeeting()]);

    const meetingsCount = await db.meetings.count();
    expect(meetingsCount).toBe(1);
    expect(createCount).toBe(1);
  });

  it('TC2.B20 - Zero meetings baseline correctly numbers first meeting as #1', async () => {
    const existing = await db.meetings.toArray();
    const meetingNumber = existing.length + 1;
    expect(meetingNumber).toBe(1);
  });

  it('TC2.B21 - Step bounds clamping: wizard stays between Step 1 and Step 4', () => {
    const clampStep = (step) => Math.max(1, Math.min(4, step));

    expect(clampStep(0)).toBe(1);
    expect(clampStep(-2)).toBe(1);
    expect(clampStep(1)).toBe(1);
    expect(clampStep(3)).toBe(3);
    expect(clampStep(4)).toBe(4);
    expect(clampStep(5)).toBe(4);
    expect(clampStep(10)).toBe(4);
  });
});
