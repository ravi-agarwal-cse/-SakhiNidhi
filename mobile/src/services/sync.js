import { getDatabase } from './db';
import { getSecret } from './secureStorage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'https://sakhinidhi-backend.onrender.com';

export async function syncMobileWithCloud() {
  const db = await getDatabase();

  try {
    // 1. Gather all unsynced local records
    const [unsyncedMeetings, unsyncedSavings, unsyncedLoans, unsyncedRepayments, unsyncedMembers] = await Promise.all([
      db.getAllAsync('SELECT * FROM meetings WHERE synced = 0;'),
      db.getAllAsync('SELECT * FROM savings WHERE synced = 0;'),
      db.getAllAsync('SELECT * FROM loans WHERE synced = 0;'),
      db.getAllAsync('SELECT * FROM repayments WHERE synced = 0;'),
      db.getAllAsync('SELECT * FROM members WHERE synced = 0;')
    ]);

    const totalUnsynced =
      unsyncedMeetings.length +
      unsyncedSavings.length +
      unsyncedLoans.length +
      unsyncedRepayments.length +
      unsyncedMembers.length;

    if (totalUnsynced === 0) {
      return { success: true, message: 'सब कुछ पहले से सिंक है (Already synced)' };
    }

    // Gate: Check for auth token in hardware keystore
    const authToken = await getSecret('auth_token');
    if (!authToken) {
      return { success: false, error: 'Unauthorized: Missing authentication token' };
    }

    // Capture exact transmitted record IDs to prevent in-flight race condition
    const meetingIds = unsyncedMeetings.map(r => r.id);
    const savingIds = unsyncedSavings.map(r => r.id);
    const loanIds = unsyncedLoans.map(r => r.id);
    const repaymentIds = unsyncedRepayments.map(r => r.id);
    const memberIds = unsyncedMembers.map(r => r.id);

    // 2. Transmit safely to backend endpoint with Bearer authorization
    const payload = {
      action: 'push',
      records: {
        meetings: unsyncedMeetings,
        savings: unsyncedSavings,
        loans: unsyncedLoans,
        repayments: unsyncedRepayments,
        members: unsyncedMembers
      }
    };

    const response = await fetch(`${BACKEND_URL}/api/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Platform': 'react-native',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Sync failed with HTTP ${response.status}`);
    }

    // 3. Mark ONLY transmitted IDs as synced
    const updatePromises = [];
    if (meetingIds.length > 0) {
      updatePromises.push(db.runAsync(`UPDATE meetings SET synced = 1 WHERE id IN (${meetingIds.join(',')});`));
    }
    if (savingIds.length > 0) {
      updatePromises.push(db.runAsync(`UPDATE savings SET synced = 1 WHERE id IN (${savingIds.join(',')});`));
    }
    if (loanIds.length > 0) {
      updatePromises.push(db.runAsync(`UPDATE loans SET synced = 1 WHERE id IN (${loanIds.join(',')});`));
    }
    if (repaymentIds.length > 0) {
      updatePromises.push(db.runAsync(`UPDATE repayments SET synced = 1 WHERE id IN (${repaymentIds.join(',')});`));
    }
    if (memberIds.length > 0) {
      updatePromises.push(db.runAsync(`UPDATE members SET synced = 1 WHERE id IN (${memberIds.join(',')});`));
    }
    await Promise.all(updatePromises);

    return { success: true, count: totalUnsynced };
  } catch (error) {
    console.warn('Mobile cloud sync deferred (offline safe):', error.message);
    return { success: false, error: error.message };
  }
}
