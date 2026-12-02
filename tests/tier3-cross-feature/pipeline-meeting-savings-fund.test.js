import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { calculateFundBalance } from '../../src/lib/finance';

describe('Tier 3 Pipeline: Meeting -> Savings -> Fund Balance', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.attendance.clear(),
      db.savings.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC3.X1 - Multi-step pipeline: Group formation -> Meeting #1 -> Savings collection -> Fund Balance update', async () => {
    // 1. Group formation: "Sakhi Mandal Sundarnagar" with 10 members
    const groupId = await db.groups.add({
      name: 'Sakhi Mandal Sundarnagar',
      village: 'Sundarnagar',
      weeklySaving: 100,
      pin: '1234',
      synced: false
    });

    const memberNames = [
      'Sita Hansda', 'Parvati Soren', 'Malati Murmu', 'Sumitra Kisku',
      'Birbaha Hembrom', 'Jasmani Tudu', 'Sukurmani Marandi', 'Salomi Baski',
      'Champa Besra', 'Mani Mandi'
    ];

    const memberIds = [];
    for (const name of memberNames) {
      const id = await db.members.add({
        groupId,
        name,
        role: name === 'Sita Hansda' ? 'President' : 'member',
        active: true,
        synced: false
      });
      memberIds.push(id);
    }
    expect(memberIds).toHaveLength(10);

    // Initial fund balance should be exactly 0
    let balanceState = calculateFundBalance({
      savings: await db.savings.toArray(),
      repayments: [],
      loans: [],
      fines: [],
      expenses: 0
    });
    expect(balanceState.fundBalance).toBe(0);
    expect(balanceState.totalSavings).toBe(0);

    // 2. Convene Meeting #1
    const meetingDate = '2026-03-01';
    const meetingId = await db.meetings.add({
      groupId,
      meetingNumber: 1,
      meetingDate,
      isLocked: true,
      lockedAt: new Date().toISOString(),
      synced: false
    });

    // 3. Mark all 10 members present and record ₹100 weekly saving each
    for (const mId of memberIds) {
      await db.attendance.add({
        meetingId,
        memberId: mId,
        status: 'present',
        date: meetingDate,
        synced: false
      });

      await db.savings.add({
        groupId,
        meetingId,
        memberId: mId,
        amount: 100,
        date: meetingDate,
        reversed: false,
        synced: false
      });
    }

    // 4. Log meeting lock audit
    await logAudit(groupId, 'LOCK_MEETING', 'meetings', meetingId, {
      meetingNumber: 1,
      totalSavings: 1000,
      attendees: 10
    });

    // 5. Verification of state transitions
    const meetings = await db.meetings.where('groupId').equals(groupId).toArray();
    expect(meetings).toHaveLength(1);
    expect(meetings[0].isLocked).toBe(true);

    const savingsEntries = await db.savings.where('meetingId').equals(meetingId).toArray();
    expect(savingsEntries).toHaveLength(10);
    expect(savingsEntries.every(s => s.amount === 100)).toBe(true);

    // 6. Recompute Fund Balance from live database
    const allSavings = await db.savings.toArray();
    balanceState = calculateFundBalance({
      savings: allSavings,
      repayments: [],
      loans: [],
      fines: [],
      expenses: 0
    });

    expect(balanceState.totalSavings).toBe(1000);
    expect(balanceState.fundBalance).toBe(1000); // Box has exactly ₹1,000 cash
  });
});
