import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-sqlite', () => import('../mocks/expo-sqlite.mock.js'));

import { getDatabase } from '../../mobile/src/services/db.js';
import { resetMockDatabase } from '../mocks/expo-sqlite.mock.js';

describe('Tier 1: Mobile SQLite Database Engine & Relational Schema', () => {
  beforeEach(() => {
    resetMockDatabase();
  });

  it('T1.DB.01 - Database initialization executes DDL creating all 8 required relational tables', async () => {
    const db = await getDatabase();
    expect(db).toBeDefined();

    const expectedTables = [
      'groups',
      'members',
      'meetings',
      'attendance',
      'savings',
      'loans',
      'repayments',
      'audit_log'
    ];

    for (const table of expectedTables) {
      expect(db.schema.has(table)).toBe(true);
      expect(Array.isArray(db.tables[table])).toBe(true);
    }
  });

  it('T1.DB.02 - Auto-seeding inserts default group and 10 founding tribal members when database is empty', async () => {
    const db = await getDatabase();
    
    // Group verification
    const group = await db.getFirstAsync('SELECT * FROM groups LIMIT 1;');
    expect(group).toBeDefined();
    expect(group.name).toBe('सखी मंडल, जमशेदपुर');
    expect(group.weekly_saving).toBe(100);
    expect(group.interest_rate).toBe(2.0);

    // 10 Tribal members verification
    const members = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
    expect(members).toHaveLength(10);
    expect(members[0].name).toBe('सीता सोरेन');
    expect(members[0].role).toBe('लीडर (अध्यक्ष)');
    expect(members[1].name).toBe('पार्वती मुर्मू');
    expect(members[1].role).toBe('सचिव');
    expect(members[2].name).toBe('सुनीता हांसदा');
    expect(members[2].role).toBe('कोषाध्यक्ष');

    // Initial seeded loan
    const loans = await db.getAllAsync('SELECT * FROM loans;');
    expect(loans).toHaveLength(1);
    expect(loans[0].principal).toBe(5000);
    expect(loans[0].status).toBe('active');
  });

  it('T1.DB.03 - Query members list ordered by ID with CKYC status defaults', async () => {
    const db = await getDatabase();
    const members = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
    expect(members.length).toBeGreaterThanOrEqual(10);
    
    for (const member of members) {
      expect(member.id).toBeDefined();
      expect(typeof member.name).toBe('string');
      expect(member.ckyc_status).toBe('verified');
      expect(member.synced).toBe(0);
    }
  });

  it('T1.DB.04 - Meeting summary insertion persists meeting record with status locked and synced 0', async () => {
    const db = await getDatabase();
    const meetingDate = '2026-11-24';
    
    const insertRes = await db.runAsync(`
      INSERT INTO meetings (group_id, meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
      VALUES (1, 1, ?, 9, 900, 1350, 'locked', 0);
    `, [meetingDate]);

    expect(insertRes.changes).toBe(1);
    expect(insertRes.lastInsertRowId).toBeGreaterThan(0);

    const meetings = await db.getAllAsync('SELECT * FROM meetings;');
    expect(meetings.some(m => m.date === meetingDate && m.total_savings === 900)).toBe(true);
  });

  it('T1.DB.05 - Active loans query joins members table to retrieve borrower details and avatar', async () => {
    const db = await getDatabase();
    const loansWithBorrower = await db.getAllAsync(`
      SELECT l.*, m.name as borrower_name, m.avatar_color
      FROM loans l
      JOIN members m ON l.member_id = m.id
      WHERE l.group_id = 1;
    `);

    expect(loansWithBorrower.length).toBeGreaterThan(0);
    const activeLoan = loansWithBorrower[0];
    expect(activeLoan.principal).toBe(5000);
    expect(activeLoan.borrower_name).toBeDefined();
    expect(activeLoan.avatar_color).toBeDefined();
  });

  it('T1.DB.06 - Recording loan repayment persists principal and interest breakdown in repayments table', async () => {
    const db = await getDatabase();
    const today = '2026-11-24';
    
    const repRes = await db.runAsync(`
      INSERT INTO repayments (loan_id, member_id, meeting_id, amount, principal_paid, interest_paid, date, synced)
      VALUES (1, 3, 1, 1350, 1250, 100, ?, 0);
    `, [today]);

    expect(repRes.changes).toBe(1);
    expect(repRes.lastInsertRowId).toBeGreaterThan(0);

    const repList = await db.getAllAsync('SELECT * FROM repayments;');
    expect(repList.some(r => r.amount === 1350 && r.principal_paid === 1250 && r.interest_paid === 100)).toBe(true);
  });

  it('T1.DB.07 - SQLite groups table excludes plaintext pin credentials', async () => {
    const db = await getDatabase();
    const group = await db.getFirstAsync('SELECT * FROM groups LIMIT 1;');
    expect(group).toBeDefined();
    expect(group.pin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(group, 'pin')).toBe(false);
  });
});
