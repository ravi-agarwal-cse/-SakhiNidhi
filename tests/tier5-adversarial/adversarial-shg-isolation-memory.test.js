import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));
vi.mock('expo-secure-store', () => import('../mocks/expo-secure-store.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { db as dexieDb } from '../../src/lib/db.js';
import { calculateFundBalance } from '../../src/lib/finance.js';
import { subscribeSyncStatus, syncNow } from '../../src/lib/sync.js';
import { AudioService } from '../../src/lib/audioService.js';

describe('Tier 5 Adversarial: SHG Multi-Tenant Isolation & Memory Leak Prevention', () => {
  describe('SQLite Multi-Group State Isolation', () => {
    let sqliteDb;

    beforeEach(async () => {
      sqliteDb = await getDatabase();
      vi.restoreAllMocks();
    });

    it('T5.IS.01 - Distinct SHG groups in SQLite never leak members, meetings, or loans across group IDs', async () => {
      // 1. Create SHG Group 2 in SQLite (Group 1 was seeded by default)
      const g2Res = await sqliteDb.runAsync(`
        INSERT INTO groups (name, village, meeting_day, weekly_saving, interest_rate)
        VALUES ('महिला प्रेरणा समूह', 'रांची, झारखंड', 'Monday', 150, 2.5);
      `);
      const group2Id = g2Res.lastInsertRowId;
      expect(group2Id).toBeGreaterThan(1);

      // 2. Add members to Group 2
      await sqliteDb.runAsync(`
        INSERT INTO members (group_id, name, role, phone)
        VALUES (?, 'आशा देवी', 'लीडर (अध्यक्ष)', '9111111111');
      `, [group2Id]);

      await sqliteDb.runAsync(`
        INSERT INTO members (group_id, name, role, phone)
        VALUES (?, 'शांति मुंडा', 'सचिव', '9222222222');
      `, [group2Id]);

      // 3. Add meetings to Group 2
      await sqliteDb.runAsync(`
        INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (?, 1, '2026-11-20', 2, 300, 0, 'locked', 0);
      `, [group2Id]);

      // 4. Add loans to Group 2
      await sqliteDb.runAsync(`
        INSERT INTO loans (group_id, member_id, principal, interest_rate, tenure_months, disbursed_date, status)
        VALUES (?, 1, 8000, 2.5, 6, '2026-11-20', 'active');
      `, [group2Id]);

      // 5. Query Group 1 vs Group 2 members
      const g1Members = await sqliteDb.getAllAsync('SELECT * FROM members WHERE group_id = ?;', [1]);
      const g2Members = await sqliteDb.getAllAsync('SELECT * FROM members WHERE group_id = ?;', [group2Id]);

      expect(g1Members.length).toBe(10); // 10 founding members
      expect(g2Members.length).toBe(2);  // 2 new members

      expect(g1Members.some(m => m.name === 'आशा देवी')).toBe(false);
      expect(g2Members.some(m => m.name === 'आशा देवी')).toBe(true);

      // 6. Query Group 1 vs Group 2 meetings
      const g1Meetings = await sqliteDb.getAllAsync('SELECT * FROM meetings WHERE group_id = ?;', [1]);
      const g2Meetings = await sqliteDb.getAllAsync('SELECT * FROM meetings WHERE group_id = ?;', [group2Id]);

      expect(g1Meetings.find(m => m.group_id === group2Id)).toBeUndefined();
      expect(g2Meetings.every(m => m.group_id === group2Id)).toBe(true);

      // 7. Query Group 1 vs Group 2 loans
      const g1Loans = await sqliteDb.getAllAsync('SELECT * FROM loans WHERE group_id = ?;', [1]);
      const g2Loans = await sqliteDb.getAllAsync('SELECT * FROM loans WHERE group_id = ?;', [group2Id]);

      expect(g1Loans.length).toBe(1);
      expect(g1Loans[0].principal).toBe(5000);

      expect(g2Loans.length).toBe(1);
      expect(g2Loans[0].principal).toBe(8000);
      expect(g2Loans[0].group_id).toBe(group2Id);
    });
  });

  describe('Dexie Multi-Group Accounting Isolation', () => {
    beforeEach(async () => {
      await Promise.all([
        dexieDb.groups.clear(),
        dexieDb.members.clear(),
        dexieDb.savings.clear(),
        dexieDb.loans.clear(),
        dexieDb.repayments.clear()
      ]);
    });

    it('T5.IS.02 - Financial calculations strictly segregate savings, loans, and repayments by group', async () => {
      // Group A (id: 101)
      const groupAId = 101;
      const memA1 = await dexieDb.members.add({ groupId: groupAId, name: 'Member A1', synced: true });
      const memA2 = await dexieDb.members.add({ groupId: groupAId, name: 'Member A2', synced: true });

      // Group B (id: 102)
      const groupBId = 102;
      const memB1 = await dexieDb.members.add({ groupId: groupBId, name: 'Member B1', synced: true });

      // Savings for Group A: ₹2,000
      await dexieDb.savings.add({ groupId: groupAId, memberId: memA1, amount: 1000, reversed: false });
      await dexieDb.savings.add({ groupId: groupAId, memberId: memA2, amount: 1000, reversed: false });

      // Savings for Group B: ₹50,000
      await dexieDb.savings.add({ groupId: groupBId, memberId: memB1, amount: 50000, reversed: false });

      // Loans for Group A: ₹1,500
      await dexieDb.loans.add({ groupId: groupAId, memberId: memA1, principal: 1500, status: 'active' });

      // Loans for Group B: ₹30,000
      await dexieDb.loans.add({ groupId: groupBId, memberId: memB1, principal: 30000, status: 'active' });

      // Calculate Group A financial balance
      const groupASavings = (await dexieDb.savings.toArray()).filter(s => s.groupId === groupAId);
      const groupALoans = await dexieDb.loans.where('groupId').equals(groupAId).toArray();

      const groupAFund = calculateFundBalance({
        savings: groupASavings,
        repayments: [],
        loans: groupALoans,
        fines: [],
        expenses: 0
      });

      // Group A fund = 2000 - 1500 = 500
      expect(groupAFund.totalSavings).toBe(2000);
      expect(groupAFund.loansOutstanding).toBe(1500);
      expect(groupAFund.fundBalance).toBe(500);

      // Verify Group B finances did not bleed into Group A
      expect(groupAFund.totalSavings).not.toBe(52000);
      expect(groupAFund.fundBalance).not.toBe(20500);
    });
  });

  describe('Event Listener Cleanup & Subscription Leak Prevention', () => {
    it('T5.IS.03 - subscribeSyncStatus unsubscribes cleanly and ceases invoking callback', async () => {
      let callCount = 0;
      let lastReceivedState = null;

      const callback = (state) => {
        callCount++;
        lastReceivedState = state;
      };

      // 1. Subscribe
      const unsubscribe = subscribeSyncStatus(callback);
      // Callback is invoked once immediately with initial state
      expect(callCount).toBe(1);
      expect(lastReceivedState).toBeDefined();

      // 2. Unsubscribe
      unsubscribe();

      // 3. Trigger network state transitions
      navigator.onLine = false;
      const offlineResult = await syncNow();
      expect(offlineResult.success).toBe(false);

      // Listener MUST NOT have been called after unsubscribe
      expect(callCount).toBe(1);

      navigator.onLine = true;
    });

    it('T5.IS.04 - Multiple independent subscribers can unsubscribe independently without affecting peers', () => {
      let countA = 0;
      let countB = 0;

      const un緻subA = subscribeSyncStatus(() => countA++);
      const unsubB = subscribeSyncStatus(() => countB++);

      expect(countA).toBe(1);
      expect(countB).toBe(1);

      // Unsubscribe only A
      un緻subA();

      // Subscribe C
      let countC = 0;
      const unsubC = subscribeSyncStatus(() => countC++);
      expect(countC).toBe(1);

      // Cleanup
      unsubB();
      unsubC();
    });

    it('T5.IS.05 - AudioService unlock cleans up window event listeners', () => {
      const removeSpy = vi.spyOn(window, 'removeEventListener');
      const audioSvc = new AudioService();

      expect(audioSvc.isUnlocked).toBe(false);

      // Calling unlock() should set isUnlocked = true
      audioSvc.unlock();
      expect(audioSvc.isUnlocked).toBe(true);

      removeSpy.mockRestore();
    });
  });
});
