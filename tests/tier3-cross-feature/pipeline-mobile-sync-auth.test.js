import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));
vi.mock('expo-secure-store', () => import('../mocks/expo-secure-store.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { saveSecret, deleteSecret } from '../../mobile/src/services/secureStorage.js';
import { syncMobileWithCloud } from '../../mobile/src/services/sync.js';

describe('Tier 3: Mobile Pipeline — Secure Storage + Cloud Sync + Race Guard', () => {
  let db;

  beforeEach(async () => {
    db = await getDatabase();
  });

  it('T3.MS.01 - Auth token query prior to cloud sync includes Bearer authorization header', async () => {
    const testJwt = 'mock.jwt.token.sakhi_sachiv_123';
    await saveSecret('auth_token', testJwt);

    // Create an unsynced meeting
    await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 2, '2026-11-24', 10, 1000, 0, 'locked', 0);
    `);

    let capturedHeaders = null;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockImplementation(async (url, options) => {
      capturedHeaders = options.headers;
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true })
      };
    });

    try {
      const result = await syncMobileWithCloud();
      expect(result.success).toBe(true);
      expect(capturedHeaders).toBeDefined();
      expect(capturedHeaders['Authorization']).toBe(`Bearer ${testJwt}`);
      expect(capturedHeaders['X-Client-Platform']).toBe('react-native');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('T3.MS.02 - Missing token halts cloud synchronization and preserves local records as unsynced', async () => {
    await deleteSecret('auth_token');

    await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 3, '2026-11-24', 10, 1000, 0, 'locked', 0);
    `);

    const result = await syncMobileWithCloud();
    expect(result.success).toBe(false);
    expect(result.error).toContain('Unauthorized');

    // Meeting must remain unsynced
    const unsynced = await db.getAllAsync('SELECT * FROM meetings WHERE synced = 0;');
    expect(unsynced.some(m => m.meeting_number === 3)).toBe(true);
  });

  it('T3.MS.03 - Selective sync ID tracking prevents in-flight race condition from marking untransmitted records', async () => {
    await saveSecret('auth_token', 'mock.jwt.token.race_guard');

    // 1. Initial unsynced meeting #10
    const m1Res = await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 10, '2026-11-10', 8, 800, 0, 'locked', 0);
    `);
    const transmittedId = m1Res.lastInsertRowId;

    let newOfflineId = null;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockImplementation(async () => {
      // Concurrently insert meeting #11 while sync request is in flight
      const m2Res = await db.runAsync(`
        INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (1, 11, '2026-11-17', 9, 900, 0, 'locked', 0);
      `);
      newOfflineId = m2Res.lastInsertRowId;
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true })
      };
    });

    try {
      const result = await syncMobileWithCloud();
      expect(result.success).toBe(true);

      const m10 = (await db.getAllAsync('SELECT * FROM meetings WHERE id = ?;', [transmittedId]))[0];
      const m11 = (await db.getAllAsync('SELECT * FROM meetings WHERE id = ?;', [newOfflineId]))[0];

      expect(m10.synced).toBe(1); // Transmitted meeting marked synced
      expect(m11.synced).toBe(0); // Concurrent offline meeting remains unsynced
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
