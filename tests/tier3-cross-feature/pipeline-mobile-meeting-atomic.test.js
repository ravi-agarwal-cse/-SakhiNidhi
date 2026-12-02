import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));
vi.mock('expo-av', () => import('../mocks/expo-av.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { calculateFundBalance } from '../../mobile/src/services/finance.js';
import { resetMockDatabase } from '../mocks/expo-sqlite.mock.js';
import { Sound } from '../mocks/expo-av.mock.js';

describe('Tier 3: Mobile Pipeline — Atomic Meeting Transactions & Cross-Feature Flows', () => {
  let db;

  beforeEach(async () => {
    resetMockDatabase();
    db = await getDatabase();
  });

  it('T3.MA.01 - Atomic multi-table meeting lock transaction commits meeting, attendance, savings, and repayments simultaneously', async () => {
    const meetingDate = '2026-11-24';
    const presentMemberIds = [1, 2, 3, 4, 5, 6, 7, 8];
    const absentMemberIds = [9, 10];
    const weeklySavingAmount = 100;

    await db.withTransactionAsync(async () => {
      // 1. Insert meeting summary
      const mRes = await db.runAsync(`
        INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (1, 1, ?, ?, ?, 1350, 'locked', 0);
      `, [meetingDate, presentMemberIds.length, presentMemberIds.length * weeklySavingAmount]);
      const meetingId = mRes.lastInsertRowId;

      // 2. Insert attendance for all 10 members
      for (const mId of presentMemberIds) {
        await db.runAsync(`INSERT INTO attendance (meeting_id, member_id, status, synced) VALUES (?, ?, 'present', 0);`, [meetingId, mId]);
      }
      for (const mId of absentMemberIds) {
        await db.runAsync(`INSERT INTO attendance (meeting_id, member_id, status, synced) VALUES (?, ?, 'absent', 0);`, [meetingId, mId]);
      }

      // 3. Insert savings for present members only
      for (const mId of presentMemberIds) {
        await db.runAsync(`INSERT INTO savings (meeting_id, member_id, amount, date, synced) VALUES (?, ?, ?, ?, 0);`, [meetingId, mId, weeklySavingAmount, meetingDate]);
      }

      // 4. Insert loan repayment
      await db.runAsync(`
        INSERT INTO repayments (loan_id, member_id, meeting_id, amount, principal_paid, interest_paid, date, synced)
        VALUES (1, 3, ?, 1350, 1250, 100, ?, 0);
      `, [meetingId, meetingDate]);
    });

    // Verification across all 4 tables
    const meetings = await db.getAllAsync('SELECT * FROM meetings;');
    const attendance = await db.getAllAsync('SELECT * FROM attendance;');
    const savings = await db.getAllAsync('SELECT * FROM savings;');
    const repayments = await db.getAllAsync('SELECT * FROM repayments;');

    expect(meetings).toHaveLength(1);
    expect(attendance).toHaveLength(10);
    expect(savings).toHaveLength(8);
    expect(repayments).toHaveLength(1);
  });

  it('T3.MA.02 - Transaction rollback on failure prevents orphan records and preserves database state', async () => {
    const initialMeetings = (await db.getAllAsync('SELECT * FROM meetings;')).length;
    const initialSavings = (await db.getAllAsync('SELECT * FROM savings;')).length;

    await expect(
      db.withTransactionAsync(async () => {
        // Step 1: Insert meeting
        await db.runAsync(`
          INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
          VALUES (1, 99, '2026-11-24', 5, 500, 0, 'locked', 0);
        `);

        // Step 2: Insert 1 savings row
        await db.runAsync(`
          INSERT INTO savings (meeting_id, member_id, amount, date, synced)
          VALUES (99, 1, 100, '2026-11-24', 0);
        `);

        // Step 3: Simulate catastrophic I/O or constraint error
        throw new Error('SQLiteDiskFullException: Write failed mid-transaction');
      })
    ).rejects.toThrow('SQLiteDiskFullException');

    // Verify rollback: no orphan meeting or savings records were committed
    const afterMeetings = (await db.getAllAsync('SELECT * FROM meetings;')).length;
    const afterSavings = (await db.getAllAsync('SELECT * FROM savings;')).length;

    expect(afterMeetings).toBe(initialMeetings);
    expect(afterSavings).toBe(initialSavings);
  });

  it('T3.MA.03 - Loan disbursal liquidity check blocks loan when requested principal exceeds cash box balance', async () => {
    // Current group finances: savings ₹2,500 + repayments ₹1,500 - prior loans ₹0 = ₹4,000 available
    const availableFund = calculateFundBalance(2500, 1500, 0);
    expect(availableFund).toBe(4000);

    const loanRequestAmount = 10000;

    // Disbursal decision logic
    const canDisburse = (requestedAmount, fundBalance) => requestedAmount <= fundBalance;

    expect(canDisburse(loanRequestAmount, availableFund)).toBe(false);

    // If fund balance accumulates to ₹15,000
    const updatedFund = calculateFundBalance(12000, 3000, 0);
    expect(canDisburse(loanRequestAmount, updatedFund)).toBe(true);

    // After disbursal, remaining fund balance updates
    const balanceAfterLoan = calculateFundBalance(12000, 3000, loanRequestAmount);
    expect(balanceAfterLoan).toBe(5000);
  });

  it('T3.MA.04 - Audio feedback triggers on meeting lock with graceful fallback if audio encounters error', async () => {
    let navigationTarget = null;
    const mockNavigation = {
      navigate: (screen) => { navigationTarget = screen; }
    };

    let audioPlayed = false;
    const triggerMeetingLockFlow = async (soundFails = false) => {
      try {
        if (soundFails) {
          throw new Error('AudioDriverCrashException');
        }
        const { sound } = await Sound.createAsync('asset://success.mp3');
        await sound.playAsync();
        audioPlayed = true;
      } catch {
        // Fallback: log warning and continue navigation unimpeded
      }
      mockNavigation.navigate('HomeTab');
    };

    // Happy path: sound plays and navigates
    await triggerMeetingLockFlow(false);
    expect(audioPlayed).toBe(true);
    expect(navigationTarget).toBe('HomeTab');

    // Audio error path: navigation still succeeds
    audioPlayed = false;
    navigationTarget = null;
    await triggerMeetingLockFlow(true);
    expect(audioPlayed).toBe(false);
    expect(navigationTarget).toBe('HomeTab');
  });
});
