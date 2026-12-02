import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { resetMockDatabase } from '../mocks/expo-sqlite.mock.js';

describe('Tier 2: Mobile SQLite Database Boundaries & Concurrency', () => {
  beforeEach(() => {
    resetMockDatabase();
  });

  it('T2.DB.01 - Schema idempotency on repeated initialization calls', async () => {
    const db = await getDatabase();
    
    // Simulate re-executing schema creation multiple times
    const ddl = `
      CREATE TABLE IF NOT EXISTS groups (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS meetings (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT);
    `;

    await expect(db.execAsync(ddl)).resolves.not.toThrow();
    await expect(db.execAsync(ddl)).resolves.not.toThrow();

    const groupCount = await db.getFirstAsync('SELECT COUNT(*) as count FROM groups;');
    expect(groupCount.count).toBe(1); // Group seed remains single, not duplicated
  });

  it('T2.DB.02 - Inserting members with missing optional attributes handles null values safely', async () => {
    const db = await getDatabase();
    
    const insertRes = await db.runAsync(`
      INSERT INTO members (group_id, name, guardian_name, phone, role, avatar_color, pan_number, bank_passbook_doc, ckyc_status)
      VALUES (1, ?, ?, ?, 'member', '#059669', ?, ?, 'pending');
    `, ['मालोती मुर्मू', null, null, null, null]);

    expect(insertRes.changes).toBe(1);
    const newMemberId = insertRes.lastInsertRowId;

    const members = await db.getAllAsync('SELECT * FROM members WHERE id = ?;', [newMemberId]);
    expect(members).toHaveLength(1);
    expect(members[0].name).toBe('मालोती मुर्मू');
    expect(members[0].guardian_name).toBeNull();
    expect(members[0].pan_number).toBeNull();
  });

  it('T2.DB.03 - Preserving Hindi Unicode characters and special punctuation without mojibake', async () => {
    const db = await getDatabase();
    const hindiName = 'फूलमनी उरांव';
    const hindiVillage = 'बड़ागोविंदपुर (खासमहल)';

    const res = await db.runAsync(`
      INSERT INTO groups (name, village, meeting_day, weekly_saving, interest_rate)
      VALUES (?, ?, 'Wednesday', 150, 2.0);
    `, [hindiName, hindiVillage]);

    const targetId = res.lastInsertRowId;
    const groups = await db.getAllAsync('SELECT * FROM groups WHERE id = ?;', [targetId]);
    expect(groups).toHaveLength(1);
    expect(groups[0].name).toBe(hindiName);
    expect(groups[0].village).toBe(hindiVillage);
  });

  it('T2.DB.04 - Parameterized SQL injection resistance preserves data integrity', async () => {
    const db = await getDatabase();
    const maliciousInput = "Robert'); DROP TABLE members;--";

    await db.runAsync(`
      INSERT INTO members (group_id, name, role, avatar_color, phone, ckyc_status)
      VALUES (1, ?, 'member', '#DB2777', '9998887776', 'pending');
    `, [maliciousInput]);

    // Members table must still exist and contain the literal string
    expect(db.schema.has('members')).toBe(true);
    const members = await db.getAllAsync('SELECT * FROM members ORDER BY id DESC LIMIT 1;');
    expect(members[0].name).toBe(maliciousInput);
  });

  it('T2.DB.05 - Concurrent WAL read and write execution resolves without database lock errors', async () => {
    const db = await getDatabase();

    const writeTasks = Array.from({ length: 10 }).map((_, i) =>
      db.runAsync(`
        INSERT INTO audit_log (group_id, action, table_name, record_id, details)
        VALUES (1, 'CONCURRENT_INSERT', 'members', ?, 'Concurrent WAL testing');
      `, [100 + i])
    );

    const readTasks = Array.from({ length: 10 }).map(() =>
      db.getAllAsync('SELECT * FROM members;')
    );

    const results = await Promise.all([...writeTasks, ...readTasks]);
    expect(results).toHaveLength(20);

    const auditRows = await db.getAllAsync('SELECT * FROM audit_log;');
    expect(auditRows.length).toBeGreaterThanOrEqual(10);
  });
});
