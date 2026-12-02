import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../../src/lib/db';
import { syncNow, isSyncConfigured, subscribeSyncStatus, fetchCloudGroups } from '../../src/lib/sync';

describe('Tier 1: Cloud Sync Engine & Schema Mappers', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.meetings.clear(),
      db.savings.clear(),
      db.loans.clear()
    ]);
    vi.restoreAllMocks();
    navigator.onLine = true;
  });

  it('TC4.1 - Sync API Configuration and Endpoint Readiness', () => {
    expect(isSyncConfigured()).toBe(true);
  });

  it('TC4.2 - Offline Guard prevents sync when network is disconnected', async () => {
    navigator.onLine = false;

    let receivedState = null;
    const unsubscribe = subscribeSyncStatus(state => {
      receivedState = state;
    });

    const result = await syncNow();
    expect(result.success).toBe(false);
    expect(result.reason).toBe('Device is offline');
    expect(receivedState.status).toBe('offline');

    unsubscribe();
  });

  it('TC4.3 - Push Synchronization pushes unsynced rows and marks them synced', async () => {
    navigator.onLine = true;

    // Seed unsynced group & member
    const gId = await db.groups.add({
      name: 'सखी मंडल',
      village: 'चतरा',
      weeklySaving: 100,
      pin: '1234',
      synced: false
    });

    const mId = await db.members.add({
      groupId: gId,
      name: 'Anita Devi',
      role: 'member',
      active: true,
      synced: false
    });

    // Mock backend fetch
    let pushedData = [];
    globalThis.fetch = vi.fn().mockImplementation((url, opts) => {
      if (opts && opts.body) {
        try {
          const body = JSON.parse(opts.body);
          if (body.action === 'push') {
            pushedData.push(body);
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true })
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

    const result = await syncNow();
    expect(result.success).toBe(true);
    expect(result.syncedCount).toBeGreaterThan(0);

    // Verify local records are now marked synced
    const syncedGroup = await db.groups.get(gId);
    const syncedMember = await db.members.get(mId);
    expect(syncedGroup.synced).toBe(true);
    expect(syncedMember.synced).toBe(true);
    expect(syncedGroup.syncedAt).toBeDefined();

    // Verify snake_case remote payload
    const pushGroupCall = pushedData.find(d => d.table === 'groups');
    expect(pushGroupCall).toBeDefined();
    expect(pushGroupCall.payload[0].weekly_saving).toBe(100);
  });

  it('TC4.4 - Pull Synchronization imports remote cloud records into Dexie', async () => {
    navigator.onLine = true;

    const remoteGroups = [
      {
        id: 10,
        name: 'रिमझिम महिला समूह',
        village: 'खूंटी',
        meeting_day: 'Friday',
        weekly_saving: 200,
        pin: '9999',
        created_at: new Date().toISOString()
      }
    ];

    globalThis.fetch = vi.fn().mockImplementation((url, opts) => {
      if (opts && opts.body) {
        const body = JSON.parse(opts.body);
        if (body.action === 'pull' && body.table === 'groups') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ rows: remoteGroups })
          });
        }
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ rows: [] })
      });
    });

    const result = await syncNow();
    expect(result.success).toBe(true);

    // Verify pulled group exists in Dexie with camelCase properties
    const localGroup = await db.groups.get(10);
    expect(localGroup).toBeDefined();
    expect(localGroup.name).toBe('रिमझिम महिला समूह');
    expect(localGroup.village).toBe('खूंटी');
    expect(localGroup.meetingDay).toBe('Friday');
    expect(localGroup.weeklySaving).toBe(200);
    expect(localGroup.synced).toBe(true);
  });

  it('TC4.5 - Fetch Cloud Groups queries backend proxy for discovery', async () => {
    const mockGroups = [
      { id: 1, name: 'Group A', village: 'Ranchi', weekly_saving: 100 },
      { id: 2, name: 'Group B', village: 'Dumka', weekly_saving: 150 }
    ];

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(mockGroups)
    });

    const groups = await fetchCloudGroups();
    expect(groups).toHaveLength(2);
    expect(groups[0].name).toBe('Group A');
    expect(groups[0].weeklySaving).toBe(100);
  });
});
