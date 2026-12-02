import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../../src/lib/db';
import { syncNow } from '../../src/lib/sync';

describe('Tier 4 Workflow: 100% Offline Mode to Cloud Sync Reconciliation', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.attendance.clear(),
      db.savings.clear(),
      db.loans.clear(),
      db.repayments.clear(),
      db.audit_log.clear()
    ]);
    vi.restoreAllMocks();
  });

  it('TC4.W2 - Complete meeting conducted in network blindspot syncs cleanly when connectivity returns', async () => {
    // 1. Simulate Rural Network Blindspot (Airplane mode / zero connectivity)
    navigator.onLine = false;

    const groupId = await db.groups.add({
      name: 'सखी मंडल',
      weeklySaving: 100,
      synced: false
    });

    const sitaId = await db.members.add({
      groupId,
      name: 'Sita',
      synced: false
    });

    const parvatiId = await db.members.add({
      groupId,
      name: 'Parvati',
      synced: false
    });

    // Conduct offline meeting
    const meetingId = await db.meetings.add({
      groupId,
      meetingNumber: 1,
      meetingDate: '2026-03-01',
      isLocked: true,
      synced: false
    });

    await db.attendance.add({ meetingId, memberId: sitaId, status: 'present', synced: false });
    await db.attendance.add({ meetingId, memberId: parvatiId, status: 'present', synced: false });

    await db.savings.add({ groupId, meetingId, memberId: sitaId, amount: 100, synced: false });
    await db.savings.add({ groupId, meetingId, memberId: parvatiId, amount: 100, synced: false });

    // 2. Verify all records exist locally with synced: false
    const unsyncedMeetings = await db.meetings.filter(m => !m.synced).toArray();
    const unsyncedSavings = await db.savings.filter(s => !s.synced).toArray();
    expect(unsyncedMeetings).toHaveLength(1);
    expect(unsyncedSavings).toHaveLength(2);

    // 3. Attempt sync while offline -> blocked by offline guard
    const offlineSyncResult = await syncNow();
    expect(offlineSyncResult.success).toBe(false);
    expect(offlineSyncResult.reason).toBe('Device is offline');

    // 4. Treasurer returns to village center where 4G cellular network connects
    navigator.onLine = true;

    // Mock backend cloud proxy responding successfully to push and pull
    let totalPushedRecords = 0;
    globalThis.fetch = vi.fn().mockImplementation((url, opts) => {
      if (opts && opts.body) {
        try {
          const body = JSON.parse(opts.body);
          if (body.action === 'push') {
            totalPushedRecords += body.payload.length;
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true, count: body.payload.length })
            });
          }
          if (body.action === 'pull') {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ rows: [] })
            });
          }
        } catch {}
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ rows: [] })
      });
    });

    // 5. Trigger Cloud Synchronization
    const onlineSyncResult = await syncNow();
    expect(onlineSyncResult.success).toBe(true);
    expect(onlineSyncResult.syncedCount).toBeGreaterThan(0);
    expect(totalPushedRecords).toBeGreaterThan(0);

    // 6. Verify all local records are reconciled and marked synced: true
    const remainingUnsyncedMeetings = await db.meetings.filter(m => !m.synced).toArray();
    const remainingUnsyncedSavings = await db.savings.filter(s => !s.synced).toArray();
    expect(remainingUnsyncedMeetings).toHaveLength(0);
    expect(remainingUnsyncedSavings).toHaveLength(0);

    const syncedMeeting = await db.meetings.get(meetingId);
    expect(syncedMeeting.synced).toBe(true);
    expect(syncedMeeting.syncedAt).toBeDefined();
  });
});
