import { describe, it, expect, beforeEach } from 'vitest';
import { db, reverseSaving } from '../../src/lib/db';
import { calculateFundBalance } from '../../src/lib/finance';
import { generateMemberPassbookPdf } from '../../src/lib/pdf';

describe('Tier 3 Pipeline: Typo in Saving -> Reversal -> Audit Log -> Passbook Reflection', () => {
  beforeEach(async () => {
    await Promise.all([
      db.groups.clear(),
      db.members.clear(),
      db.savings.clear(),
      db.audit_log.clear()
    ]);
  });

  it('TC3.X4 - End-to-end saving reversal maintains immutable audit trail and corrects passbook calculations', async () => {
    const groupId = 1;
    const malatiId = 1;
    const malati = { id: malatiId, name: 'Malati Murmu', role: 'member' };
    const group = { id: groupId, name: 'सखी मंडल', village: 'सुंदरनगर' };

    // 1. Valid saving in Meeting #1: ₹100
    await db.savings.add({
      groupId,
      meetingId: 1,
      memberId: malatiId,
      amount: 100,
      date: '2026-03-01',
      reversed: false
    });

    // 2. Typo entry in Meeting #2: Treasurer accidentally enters ₹500 instead of ₹100
    const typoSavingId = await db.savings.add({
      groupId,
      meetingId: 2,
      memberId: malatiId,
      amount: 500,
      date: '2026-03-08',
      reversed: false
    });

    // Before reversal, fund balance reflects inflated ₹600
    let balanceBefore = calculateFundBalance({
      savings: await db.savings.toArray(),
      repayments: [],
      loans: [],
      fines: [],
      expenses: 0
    });
    expect(balanceBefore.totalSavings).toBe(600);
    expect(balanceBefore.fundBalance).toBe(600);

    // 3. Treasurer discovers error and performs non-destructive reversal
    const reversalSuccess = await reverseSaving(
      typoSavingId,
      'गलत राशि दर्ज हो गई थी (Wrong amount recorded)',
      'Treasurer'
    );
    expect(reversalSuccess).toBe(true);

    // 4. Correct entry of ₹100 recorded for Meeting #2
    await db.savings.add({
      groupId,
      meetingId: 2,
      memberId: malatiId,
      amount: 100,
      date: '2026-03-08',
      reversed: false
    });

    // 5. Verify database audit record and row status
    const reversedRecord = await db.savings.get(typoSavingId);
    expect(reversedRecord.reversed).toBe(true);
    expect(reversedRecord.reversalReason).toContain('गलत राशि');
    expect(reversedRecord.reversedAt).toBeDefined();

    const auditLog = await db.audit_log.where('action').equals('REVERSE_SAVING').first();
    expect(auditLog).toBeDefined();
    expect(auditLog.entityId).toBe(typoSavingId);
    expect(auditLog.actor).toBe('Treasurer');

    // 6. Verify fund balance ignores reversed entry and reflects true ₹200 (100 + 100)
    const allSavings = await db.savings.toArray();
    expect(allSavings).toHaveLength(3); // 100, 500 (reversed), 100

    const balanceAfter = calculateFundBalance({
      savings: allSavings,
      repayments: [],
      loans: [],
      fines: [],
      expenses: 0
    });
    expect(balanceAfter.totalSavings).toBe(200); // 100 + 100
    expect(balanceAfter.fundBalance).toBe(200);

    // 7. Verify Member Passbook PDF generates without error
    const passbookSavings = allSavings.filter(s => s.memberId === malatiId && !s.reversed);
    expect(passbookSavings).toHaveLength(2);

    expect(() => {
      generateMemberPassbookPdf({
        group,
        member: malati,
        savings: passbookSavings,
        repayments: []
      });
    }).not.toThrow();
  });
});
