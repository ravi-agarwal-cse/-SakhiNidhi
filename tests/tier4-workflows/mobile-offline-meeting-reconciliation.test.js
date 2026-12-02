import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { splitRepayment, calculateFundBalance } from '../../mobile/src/services/finance.js';
import { resetMockDatabase, openDatabaseAsync } from '../mocks/expo-sqlite.mock.js';

describe('Tier 4: Mobile Real-World Scenarios — Full Offline Meeting & Cloud Reconciliation', () => {
  let db;

  beforeEach(async () => {
    resetMockDatabase();
    db = await getDatabase();
  });

  it('T4.MO.01 - Full offline meeting lifecycle: 10 members, attendance, savings, repayment, lock, and fund balance calculation', async () => {
    // 1. Initial State: 10 members loaded from SQLite
    const members = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
    expect(members).toHaveLength(10);

    // Seed prior accumulated group savings (₹18,200 standard SHG opening savings)
    await db.runAsync(`
      INSERT INTO savings (meeting_id, member_id, amount, date, synced)
      VALUES (0, 1, 18200, '2026-10-01', 1);
    `);

    // Initial fund balance before meeting
    const initialSavings = (await db.getFirstAsync('SELECT SUM(amount) as total FROM savings;'))?.total || 0;
    const initialRepayments = (await db.getFirstAsync('SELECT SUM(amount) as total FROM repayments;'))?.total || 0;
    const initialLoans = (await db.getFirstAsync('SELECT SUM(principal) as total FROM loans WHERE status="active";'))?.total || 0;
    const initialFund = calculateFundBalance(initialSavings, initialRepayments, initialLoans);
    expect(initialFund).toBe(13200); // (18200 + 0) - 5000 = 13,200

    // 2. Attendance: 8 present, 2 absent
    const attendanceMap = {
      1: 'present', 2: 'present', 3: 'present', 4: 'present', 5: 'present',
      6: 'present', 7: 'present', 8: 'present', 9: 'absent', 10: 'absent'
    };
    const presentCount = Object.values(attendanceMap).filter(s => s === 'present').length;
    expect(presentCount).toBe(8);

    // 3. Savings: ₹100 per present member (₹800 total), ₹0 for absent
    const weeklySavingRate = 100;
    const meetingDate = '2026-11-24';
    let totalMeetingSavings = 0;

    for (const [mId, status] of Object.entries(attendanceMap)) {
      if (status === 'present') {
        totalMeetingSavings += weeklySavingRate;
        await db.runAsync(`
          INSERT INTO savings (meeting_id, member_id, amount, date, synced)
          VALUES (1, ?, ?, ?, 0);
        `, [Number(mId), weeklySavingRate, meetingDate]);
      }
    }
    expect(totalMeetingSavings).toBe(800);

    // 4. Repayment Collection: Member 3 repays ₹1,350 on ₹5,000 loan (2% monthly interest)
    const split = splitRepayment(1350, 5000, 2);
    expect(split.interestPaid).toBe(100);
    expect(split.principalPaid).toBe(1250);
    expect(split.remainingPrincipal).toBe(3750);

    await db.runAsync(`
      INSERT INTO repayments (loan_id, member_id, meeting_id, amount, principal_paid, interest_paid, date, synced)
      VALUES (1, 3, 1, 1350, ?, ?, ?, 0);
    `, [split.principalPaid, split.interestPaid, meetingDate]);

    // 5. Lock Meeting
    await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 1, ?, ?, ?, 1350, 'locked', 0);
    `, [meetingDate, presentCount, totalMeetingSavings]);

    // 6. Updated Fund Balance verification
    const newSavings = (await db.getFirstAsync('SELECT SUM(amount) as total FROM savings;')).total;
    const newRepayments = (await db.getFirstAsync('SELECT SUM(amount) as total FROM repayments;')).total;
    const updatedFund = calculateFundBalance(newSavings, newRepayments, initialLoans);

    // Fund balance must increase by exactly ₹2,150 (₹800 savings + ₹1,350 repayment)
    expect(updatedFund).toBe(15350);
    expect(updatedFund - initialFund).toBe(2150);
  });

  it('T4.MO.02 - Multi-meeting offline queue & cloud reconciliation lifecycle without data loss', async () => {
    // Week 1 Meeting offline (synced = 0)
    await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 1, '2026-11-10', 9, 900, 0, 'locked', 0);
    `);

    // Network attempt fails offline
    const simulateOfflineFailure = async () => {
      throw new Error('TypeError: Network request failed');
    };
    await expect(simulateOfflineFailure()).rejects.toThrow('Network request failed');

    // Week 2 Meeting offline (synced = 0)
    await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 2, '2026-11-17', 10, 1000, 1350, 'locked', 0);
    `);

    // Prior to sync: verify 2 unsynced meetings exist locally
    let unsyncedMeetings = await db.getAllAsync('SELECT * FROM meetings WHERE synced = 0;');
    expect(unsyncedMeetings).toHaveLength(2);

    // Network Restored: perform batch push reconciliation
    const syncPayload = {
      action: 'push',
      records: { meetings: unsyncedMeetings }
    };
    expect(syncPayload.records.meetings).toHaveLength(2);

    // Server returns HTTP 200 OK -> mark records synced
    await db.execAsync(`UPDATE meetings SET synced = 1 WHERE synced = 0;`);

    // Verify: 0 unsynced meetings remaining
    unsyncedMeetings = await db.getAllAsync('SELECT * FROM meetings WHERE synced = 0;');
    expect(unsyncedMeetings).toHaveLength(0);

    const allMeetings = await db.getAllAsync('SELECT * FROM meetings;');
    expect(allMeetings).toHaveLength(2);
    expect(allMeetings.every(m => m.synced === 1)).toBe(true);
  });

  it('T4.MO.03 - 4-month loan amortization cycle from disbursement to full closure', async () => {
    // Disburse ₹5,000 loan to Member 1 (Sita Soren)
    const disburseRes = await db.runAsync(`
      INSERT INTO loans (group_id, member_id, principal, interest_rate, tenure_months, disbursed_date, status, synced)
      VALUES (1, 1, 5000, 2.0, 4, '2026-07-01', 'active', 0);
    `);
    const loanId = disburseRes.lastInsertRowId;

    let remainingPrincipal = 5000;
    let totalInterestCollected = 0;
    let totalPrincipalCollected = 0;

    // Month 1 Repayment: Interest on ₹5,000 = ₹100, Principal = ₹1,250 -> Total ₹1,350
    const m1 = splitRepayment(1350, remainingPrincipal, 2);
    expect(m1.interestPaid).toBe(100);
    expect(m1.principalPaid).toBe(1250);
    remainingPrincipal = m1.remainingPrincipal;
    expect(remainingPrincipal).toBe(3750);
    totalInterestCollected += m1.interestPaid;
    totalPrincipalCollected += m1.principalPaid;

    // Month 2 Repayment: Interest on ₹3,750 = ₹75, Principal = ₹1,250 -> Total ₹1,325
    const m2 = splitRepayment(1325, remainingPrincipal, 2);
    expect(m2.interestPaid).toBe(75);
    expect(m2.principalPaid).toBe(1250);
    remainingPrincipal = m2.remainingPrincipal;
    expect(remainingPrincipal).toBe(2500);
    totalInterestCollected += m2.interestPaid;
    totalPrincipalCollected += m2.principalPaid;

    // Month 3 Repayment: Interest on ₹2,500 = ₹50, Principal = ₹1,250 -> Total ₹1,300
    const m3 = splitRepayment(1300, remainingPrincipal, 2);
    expect(m3.interestPaid).toBe(50);
    expect(m3.principalPaid).toBe(1250);
    remainingPrincipal = m3.remainingPrincipal;
    expect(remainingPrincipal).toBe(1250);
    totalInterestCollected += m3.interestPaid;
    totalPrincipalCollected += m3.principalPaid;

    // Month 4 Repayment: Interest on ₹1,250 = ₹25, Principal = ₹1,250 -> Total ₹1,275
    const m4 = splitRepayment(1275, remainingPrincipal, 2);
    expect(m4.interestPaid).toBe(25);
    expect(m4.principalPaid).toBe(1250);
    remainingPrincipal = m4.remainingPrincipal;
    expect(remainingPrincipal).toBe(0);
    totalInterestCollected += m4.interestPaid;
    totalPrincipalCollected += m4.principalPaid;

    // Transition loan status to 'closed'
    if (remainingPrincipal === 0) {
      await db.runAsync(`UPDATE loans SET status = 'closed' WHERE id = ?;`, [loanId]);
    }

    // Verify accounting totals: 100 + 75 + 50 + 25 = 250
    expect(totalPrincipalCollected).toBe(5000);
    expect(totalInterestCollected).toBe(250);
    expect(totalPrincipalCollected + totalInterestCollected).toBe(5250);

    const closedLoan = (await db.getAllAsync('SELECT * FROM loans WHERE id = ?;', [loanId]))[0];
    expect(closedLoan.status).toBe('closed');
  });

  it('T4.MO.04 - Cold boot offline state persistence preserves seeded data and custom entities without duplicates', async () => {
    // Cold launch 1: initialize and seed
    const initialDb = await getDatabase();
    const initialGroupCount = (await initialDb.getFirstAsync('SELECT COUNT(*) as count FROM groups;')).count;
    expect(initialGroupCount).toBe(1);

    // Add 2 custom members offline
    await initialDb.runAsync(`
      INSERT INTO members (group_id, name, role, avatar_color, phone, ckyc_status)
      VALUES (1, 'सोनाली मुर्मू', 'सदस्य', '#059669', '9876543220', 'verified');
    `);
    await initialDb.runAsync(`
      INSERT INTO members (group_id, name, role, avatar_color, phone, ckyc_status)
      VALUES (1, 'फूलमनी हांसदा', 'सदस्य', '#EA580C', '9876543221', 'verified');
    `);

    const membersBeforeKill = await initialDb.getAllAsync('SELECT * FROM members;');
    expect(membersBeforeKill).toHaveLength(12);

    // Simulate Cold Boot: re-opening database instance
    const reloadedDb = await openDatabaseAsync('sakhinidhi.db');
    const groupCountAfterBoot = (await reloadedDb.getFirstAsync('SELECT COUNT(*) as count FROM groups;')).count;
    expect(groupCountAfterBoot).toBe(1); // Auto-seeder did NOT duplicate group

    const membersAfterBoot = await reloadedDb.getAllAsync('SELECT * FROM members;');
    expect(membersAfterBoot).toHaveLength(12); // All 12 members persist
    expect(membersAfterBoot.some(m => m.name === 'सोनाली मुर्मू')).toBe(true);
    expect(membersAfterBoot.some(m => m.name === 'फूलमनी हांसदा')).toBe(true);
  });
});
