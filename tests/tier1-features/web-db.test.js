import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit, reverseSaving } from '../../src/lib/db';

describe('Tier 1: Web Dexie Database & Audit Trail Engine', () => {
  beforeEach(async () => {
    // Clean all 10 tables before each test to guarantee isolation
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.attendance.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear(),
      db.fines.clear(),
      db.audit_log.clear(),
      db.sync_queue.clear()
    ]);
  });

  it('TC3.1 - Database Schema & Object Store Verification for all 10 tables', async () => {
    expect(db.name).toBe('SakhiNidhiDB');
    const tableNames = db.tables.map(t => t.name);

    const requiredTables = [
      'groups',
      'members',
      'meetings',
      'attendance',
      'savings',
      'loans',
      'repayments',
      'fines',
      'audit_log',
      'sync_queue'
    ];

    for (const table of requiredTables) {
      expect(tableNames).toContain(table);
    }
    expect(tableNames.length).toBe(10);
  });

  it('TC3.2 - CRUD Persistence across core entities', async () => {
    // 1. Create Group
    const groupId = await db.groups.add({
      name: 'सखी मंडल सुंदरनगर',
      village: 'Sundarnagar',
      pin: '1234',
      synced: false
    });
    expect(groupId).toBeDefined();

    // 2. Read Group
    const group = await db.groups.get(groupId);
    expect(group.name).toBe('सखी मंडल सुंदरनगर');
    expect(group.village).toBe('Sundarnagar');

    // 3. Create Member
    const memberId = await db.members.add({
      groupId,
      name: 'Sita Hansda',
      phone: '9835123401',
      role: 'President',
      active: true,
      synced: false
    });
    expect(memberId).toBeDefined();

    // 4. Update Member
    await db.members.update(memberId, { role: 'Sachiv' });
    const updatedMember = await db.members.get(memberId);
    expect(updatedMember.role).toBe('Sachiv');

    // 5. Query Member by Indexed Field
    const groupMembers = await db.members.where('groupId').equals(groupId).toArray();
    expect(groupMembers).toHaveLength(1);
    expect(groupMembers[0].name).toBe('Sita Hansda');
  });

  it('TC3.3 - Non-Destructive Saving Reversal preserves audit trail without deleting row', async () => {
    const savingId = await db.savings.add({
      groupId: 1,
      meetingId: 1,
      memberId: 1,
      amount: 500,
      date: '2026-03-01',
      reversed: false,
      synced: false
    });

    const success = await reverseSaving(savingId, 'Typo in amount', 'Treasurer');
    expect(success).toBe(true);

    // Row still exists in database, but marked reversed
    const savingRecord = await db.savings.get(savingId);
    expect(savingRecord).toBeDefined();
    expect(savingRecord.reversed).toBe(true);
    expect(savingRecord.reversalReason).toBe('Typo in amount');
    expect(savingRecord.reversedAt).toBeDefined();

    // Audit log contains REVERSE_SAVING entry
    const auditLogs = await db.audit_log.where('action').equals('REVERSE_SAVING').toArray();
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].entity).toBe('savings');
    expect(auditLogs[0].entityId).toBe(savingId);
    expect(auditLogs[0].actor).toBe('Treasurer');
  });

  it('TC3.4 - Immutable Audit Logging writes structured audit entries', async () => {
    const logId = await logAudit(1, 'LOCK_MEETING', 'meetings', 5, { totalSavings: 2000, present: 10 }, 'Sachiv');
    expect(logId).toBeDefined();

    const auditEntry = await db.audit_log.get(logId);
    expect(auditEntry.groupId).toBe(1);
    expect(auditEntry.action).toBe('LOCK_MEETING');
    expect(auditEntry.entity).toBe('meetings');
    expect(auditEntry.entityId).toBe(5);
    expect(auditEntry.actor).toBe('Sachiv');
    expect(auditEntry.timestamp).toBeDefined();

    const parsedDetails = JSON.parse(auditEntry.details);
    expect(parsedDetails.totalSavings).toBe(2000);
    expect(parsedDetails.present).toBe(10);
  });

  it('TC3.5 - Multi-Group Query Isolation strictly separates group records', async () => {
    const g1 = await db.groups.add({ name: 'Group 1', village: 'V1' });
    const g2 = await db.groups.add({ name: 'Group 2', village: 'V2' });

    // Add 3 members to Group 1
    await db.members.bulkAdd([
      { groupId: g1, name: 'G1 Member A', active: true },
      { groupId: g1, name: 'G1 Member B', active: true },
      { groupId: g1, name: 'G1 Member C', active: true }
    ]);

    // Add 2 members to Group 2
    await db.members.bulkAdd([
      { groupId: g2, name: 'G2 Member X', active: true },
      { groupId: g2, name: 'G2 Member Y', active: true }
    ]);

    const g1Members = await db.members.where('groupId').equals(g1).toArray();
    const g2Members = await db.members.where('groupId').equals(g2).toArray();

    expect(g1Members).toHaveLength(3);
    expect(g2Members).toHaveLength(2);
    expect(g1Members.every(m => m.groupId === g1)).toBe(true);
    expect(g2Members.every(m => m.groupId === g2)).toBe(true);
  });
});
