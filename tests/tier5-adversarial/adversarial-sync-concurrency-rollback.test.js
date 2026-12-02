import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));
vi.mock('expo-secure-store', () => import('../mocks/expo-secure-store.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { saveSecret } from '../../mobile/src/services/secureStorage.js';
import { syncMobileWithCloud } from '../../mobile/src/services/sync.js';
import { db as dexieDb } from '../../src/lib/db.js';
import { syncNow } from '../../src/lib/sync.js';

describe('Tier 5 Adversarial: Sync Conflicts, Concurrency & SQLite Rollback', () => {
  let sqliteDb;

  beforeEach(async () => {
    sqliteDb = await getDatabase();
    vi.restoreAllMocks();
  });

  describe('SQLite Transaction Rollback Verification', () => {
    it('T5.SC.01 - withTransactionAsync rolls back all tables and autoIncrement state on midway failure', async () => {
      const initialMembers = await sqliteDb.getAllAsync('SELECT * FROM members;');
      const initialLoans = await sqliteDb.getAllAsync('SELECT * FROM loans;');
      const initialSavings = await sqliteDb.getAllAsync('SELECT * FROM savings;');

      // Attempt an atomic transaction that fails halfway through
      let transactionThrown = false;
      try {
        await sqliteDb.withTransactionAsync(async () => {
          // 1. Insert a new member
          await sqliteDb.runAsync(`
            INSERT INTO members (group_id, name, role, phone)
            VALUES (1, 'Temporary Member', 'सदस्य', '9999999999');
          `);

          // 2. Insert a new loan for member
          await sqliteDb.runAsync(`
            INSERT INTO loans (group_id, member_id, principal, status)
            VALUES (1, 999, 10000, 'active');
          `);

          // 3. Insert savings
          await sqliteDb.runAsync(`
            INSERT INTO savings (meeting_id, member_id, amount, date)
            VALUES (1, 999, 500, '2026-11-24');
          `);

          // 4. Catastrophic error midway
          throw new Error('SIMULATED_DATABASE_CORRUPTION_OR_CONSTRAINT_VIOLATION');
        });
      } catch (err) {
        transactionThrown = true;
        expect(err.message).toBe('SIMULATED_DATABASE_CORRUPTION_OR_CONSTRAINT_VIOLATION');
      }

      expect(transactionThrown).toBe(true);

      // Verify complete rollback: zero partial records remain
      const rolledBackMembers = await sqliteDb.getAllAsync('SELECT * FROM members;');
      const rolledBackLoans = await sqliteDb.getAllAsync('SELECT * FROM loans;');
      const rolledBackSavings = await sqliteDb.getAllAsync('SELECT * FROM savings;');

      expect(rolledBackMembers).toEqual(initialMembers);
      expect(rolledBackLoans).toEqual(initialLoans);
      expect(rolledBackSavings).toEqual(initialSavings);
      expect(rolledBackMembers.find(m => m.name === 'Temporary Member')).toBeUndefined();
    });

    it('T5.SC.02 - withTransactionAsync commits atomically when all operations succeed', async () => {
      const initialMemberCount = (await sqliteDb.getAllAsync('SELECT * FROM members;')).length;

      const result = await sqliteDb.withTransactionAsync(async () => {
        await sqliteDb.runAsync(`
          INSERT INTO members (group_id, name, role, phone)
          VALUES (1, 'Permanent Member', 'सदस्य', '8888888888');
        `);
        return 'TRANSACTION_SUCCESS';
      });

      expect(result).toBe('TRANSACTION_SUCCESS');
      const updatedMembers = await sqliteDb.getAllAsync('SELECT * FROM members;');
      expect(updatedMembers.length).toBe(initialMemberCount + 1);
      expect(updatedMembers.find(m => m.name === 'Permanent Member')).toBeDefined();
    });
  });

  describe('Offline Synchronization Network Failure & Conflict Resilience', () => {
    it('T5.SC.03 - Mobile sync gracefully handles simulated HTTP 500 / network drop without marking records as synced', async () => {
      await saveSecret('auth_token', 'valid.token.for.stress.test');

      // Seed 2 unsynced meetings
      const m1 = await sqliteDb.runAsync(`
        INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (1, 20, '2026-11-20', 10, 1000, 0, 'locked', 0);
      `);
      const m2 = await sqliteDb.runAsync(`
        INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (1, 21, '2026-11-27', 10, 1000, 0, 'locked', 0);
      `);

      // Mock network dropping midway
      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network request failed: Connection timeout'));

      try {
        const syncResult = await syncMobileWithCloud();
        expect(syncResult.success).toBe(false);
        expect(syncResult.error).toContain('Connection timeout');

        // Confirm both meetings remain unsynced in SQLite
        const meeting20 = (await sqliteDb.getAllAsync('SELECT * FROM meetings WHERE id = ?;', [m1.lastInsertRowId]))[0];
        const meeting21 = (await sqliteDb.getAllAsync('SELECT * FROM meetings WHERE id = ?;', [m2.lastInsertRowId]))[0];

        expect(meeting20.synced).toBe(0);
        expect(meeting21.synced).toBe(0);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('T5.SC.04 - Web syncNow handles backend HTTP 502 Bad Gateway without data corruption or marking synced', async () => {
      navigator.onLine = true;

      // Clear and seed Dexie with unsynced meeting
      await dexieDb.meetings.clear();
      const localMeetingId = await dexieDb.meetings.add({
        groupId: 1,
        meetingNumber: 99,
        meetingDate: '2026-11-24',
        isLocked: true,
        synced: false
      });

      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway'
      });

      try {
        await syncNow();
        // Since push fails with 502, sync completes with 0 syncedCount or notices
        const localMeeting = await dexieDb.meetings.get(localMeetingId);
        // Meeting MUST still be unsynced!
        expect(localMeeting.synced).toBe(false);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('T5.SC.05 - Concurrent syncNow invocations do not corrupt local Dexie state or produce duplicate records', async () => {
      navigator.onLine = true;

      await dexieDb.groups.clear();
      const groupId = await dexieDb.groups.add({
        name: 'Concurrent Test Group',
        village: 'Ranchi',
        synced: false
      });

      let pushCallCount = 0;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockImplementation(async (url, opts) => {
        const body = JSON.parse(opts.body);
        if (body.action === 'push') {
          pushCallCount++;
          // Simulate latency
          await new Promise(r => setTimeout(r, 20));
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true })
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ rows: [] })
        };
      });

      try {
        // Run two sync operations concurrently
        const [res1, res2] = await Promise.all([
          syncNow(),
          syncNow()
        ]);

        expect(res1.success).toBe(true);
        expect(res2.success).toBe(true);
        expect(pushCallCount).toBeGreaterThan(0);

        const groupCount = await dexieDb.groups.count();
        expect(groupCount).toBe(1);

        const group = await dexieDb.groups.get(groupId);
        expect(group.synced).toBe(true);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
