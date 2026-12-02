import { describe, it, expect, beforeEach } from 'vitest';
import { db, reverseSaving, logAudit } from '../../src/lib/db';

describe('Tier 2: Web Storage & Database Boundary Cases', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.savings.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC2.B12 - Reversal on already reversed saving returns false and prevents duplicate reversal', async () => {
    const savingId = await db.savings.add({
      groupId: 1,
      memberId: 1,
      amount: 500,
      reversed: false
    });

    // First reversal succeeds
    const firstAttempt = await reverseSaving(savingId, 'Wrong entry', 'Treasurer');
    expect(firstAttempt).toBe(true);

    // Second reversal on same saving returns false
    const secondAttempt = await reverseSaving(savingId, 'Double click attempt', 'Treasurer');
    expect(secondAttempt).toBe(false);

    // Audit log should only contain 1 REVERSE_SAVING entry
    const auditEntries = await db.audit_log.where('action').equals('REVERSE_SAVING').toArray();
    expect(auditEntries).toHaveLength(1);
  });

  it('TC2.B13 - Reversal on non-existent ID returns false cleanly without throwing exception', async () => {
    const nonExistentId = 9999999;
    const result = await reverseSaving(nonExistentId, 'Unknown record', 'Treasurer');
    expect(result).toBe(false);
  });

  it('TC2.B14 - Concurrent Database Writes via Promise.all assign unique IDs without collisions', async () => {
    const totalWrites = 25;
    const writePromises = Array.from({ length: totalWrites }).map((_, idx) =>
      db.savings.add({
        groupId: 1,
        meetingId: 1,
        memberId: (idx % 5) + 1,
        amount: 100 + idx,
        reversed: false,
        synced: false
      })
    );

    const insertedIds = await Promise.all(writePromises);
    expect(insertedIds).toHaveLength(totalWrites);

    // Verify all IDs are unique
    const uniqueIds = new Set(insertedIds);
    expect(uniqueIds.size).toBe(totalWrites);

    const totalInDb = await db.savings.count();
    expect(totalInDb).toBe(totalWrites);
  });

  it('TC2.B15 - Audit log details handles cyclic or non-standard objects without throwing', async () => {
    const circularObj = { name: 'Meeting #1' };
    circularObj.self = circularObj;

    // Should handle cyclic serialization gracefully without crashing the application
    let threw = false;
    try {
      await logAudit(1, 'TEST_CIRCULAR', 'meetings', 1, circularObj);
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);

    // Standard complex objects serialize into valid string
    const complexObj = { meeting: 1, attendance: [1, 2, 3], nested: { valid: true } };
    const validLogId = await logAudit(1, 'TEST_COMPLEX', 'meetings', 1, complexObj);
    expect(validLogId).toBeDefined();

    const auditEntry = await db.audit_log.get(validLogId);
    expect(auditEntry).toBeDefined();
    expect(auditEntry.action).toBe('TEST_COMPLEX');
  });

  it('TC2.B16 - Atomic Database Clearing on reset leaves database fully operational', async () => {
    // Seed records
    await db.groups.add({ name: 'Group 1' });
    await db.members.add({ groupId: 1, name: 'Member 1' });
    await db.savings.add({ groupId: 1, amount: 200 });

    // Clear all tables
    await Promise.all(db.tables.map(table => table.clear()));

    for (const table of db.tables) {
      const count = await table.count();
      expect(count).toBe(0);
    }

    // Immediate write after reset succeeds
    const newGroupId = await db.groups.add({ name: 'Fresh Group' });
    expect(newGroupId).toBeDefined();
    const groupCount = await db.groups.count();
    expect(groupCount).toBe(1);
  });
});
