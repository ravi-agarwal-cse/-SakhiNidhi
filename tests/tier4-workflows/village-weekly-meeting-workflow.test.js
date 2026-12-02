import { describe, it, expect, beforeEach } from 'vitest';
import { db, logAudit } from '../../src/lib/db';
import { parseMeetingVoiceCommand, playChime } from '../../src/lib/voice';
import { splitRepayment, calculateFundBalance } from '../../src/lib/finance';

describe('Tier 4 Workflow: Realistic Village Weekly Meeting with Voice Recognition', () => {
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
  });

  it('TC4.W1 - Full 10-member village meeting in Sundarnagar with speech commands, savings, repayment, and lock', async () => {
    // 1. Group & Roster Setup
    const groupId = await db.groups.add({
      name: 'सखी मंडल सुंदरनगर',
      village: 'Sundarnagar',
      weeklySaving: 100,
      meetingDay: 'Thursday',
      pin: '1234'
    });

    const roster = [
      'Sita Hansda', 'Parvati Soren', 'Malati Murmu', 'Sumitra Kisku',
      'Birbaha Hembrom', 'Jasmani Tudu', 'Sukurmani Marandi', 'Salomi Baski',
      'Champa Besra', 'Mani Mandi'
    ];

    const members = [];
    for (const name of roster) {
      const id = await db.members.add({
        groupId,
        name,
        role: name === 'Sita Hansda' ? 'President' : 'member',
        active: true
      });
      members.push({ id, name });
    }

    // Active loan for Birbaha (Member #5)
    const birbaha = members.find(m => m.name.includes('Birbaha'));
    const loanId = await db.loans.add({
      groupId,
      memberId: birbaha.id,
      principal: 1500,
      interestRate: 2,
      tenureMonths: 3,
      status: 'active'
    });

    // 2. Step 1: Attendance with Voice Recognition
    // Treasurer clicks mic and says "सब उपस्थित" (All Present)
    const attendanceCommand = parseMeetingVoiceCommand('सब उपस्थित', members);
    expect(attendanceCommand.type).toBe('ALL_PRESENT');
    expect(attendanceCommand.spokenFeedback).toContain('सभी सदस्य उपस्थित');

    const attendanceMap = {};
    members.forEach(m => { attendanceMap[m.id] = 'present'; });
    expect(Object.keys(attendanceMap)).toHaveLength(10);

    // 3. Step 2: Member Savings with Voice Recognition
    // Sita saves ₹200 (spoken: "सीता 200")
    const sitaCommand = parseMeetingVoiceCommand('सीता 200', members);
    expect(sitaCommand.type).toBe('RECORD_SAVING');
    expect(sitaCommand.amount).toBe(200);

    const savingsMap = {};
    savingsMap[sitaCommand.member.id] = sitaCommand.amount;

    // Treasurer clicks "Set Default for All" -> remaining 9 members set to ₹100
    members.forEach(m => {
      if (!savingsMap[m.id] && attendanceMap[m.id] === 'present') {
        savingsMap[m.id] = 100;
      }
    });

    // Verify savings: Sita = 200, 9 others = 100 -> Total savings = ₹1,100
    const totalSavingsSum = Object.values(savingsMap).reduce((s, a) => s + a, 0);
    expect(totalSavingsSum).toBe(1100);

    // 4. Step 3: Loan Repayment Recording
    // Birbaha pays monthly installment of ₹530 (₹500 principal + ₹30 interest)
    const repaymentSplit = splitRepayment(530, 1500, 30, 0);
    expect(repaymentSplit.principalPaid).toBe(500);
    expect(repaymentSplit.interestPaid).toBe(30);
    expect(repaymentSplit.remainingPrincipal).toBe(1000);

    const repaymentEntry = {
      loanId,
      memberId: birbaha.id,
      amount: 530,
      principalPaid: repaymentSplit.principalPaid,
      interestPaid: repaymentSplit.interestPaid,
      finePaid: repaymentSplit.finePaid
    };

    // 5. Step 4: Review Totals
    const presentCount = Object.values(attendanceMap).filter(s => s === 'present').length;
    expect(presentCount).toBe(10);
    expect(totalSavingsSum).toBe(1100);
    expect(repaymentEntry.amount).toBe(530);

    // Total cash collected into group box = 1100 + 530 = ₹1,630
    const totalCashCollectedToday = totalSavingsSum + repaymentEntry.amount;
    expect(totalCashCollectedToday).toBe(1630);

    // 6. Lock Meeting & Commit Transaction
    const todayStr = '2026-03-05';
    const meetingId = await db.meetings.add({
      groupId,
      meetingNumber: 1,
      meetingDate: todayStr,
      isLocked: true,
      lockedAt: new Date().toISOString(),
      synced: false
    });

    // Commit attendances
    for (const [mId, status] of Object.entries(attendanceMap)) {
      await db.attendance.add({
        meetingId,
        memberId: Number(mId),
        status,
        date: todayStr,
        synced: false
      });
    }

    // Commit savings
    for (const [mId, amt] of Object.entries(savingsMap)) {
      await db.savings.add({
        groupId,
        meetingId,
        memberId: Number(mId),
        amount: Number(amt),
        date: todayStr,
        reversed: false,
        synced: false
      });
    }

    // Commit repayment
    await db.repayments.add({
      loanId: repaymentEntry.loanId,
      memberId: repaymentEntry.memberId,
      meetingId,
      amount: repaymentEntry.amount,
      principalPaid: repaymentEntry.principalPaid,
      interestPaid: repaymentEntry.interestPaid,
      finePaid: repaymentEntry.finePaid,
      date: todayStr,
      reversed: false,
      synced: false
    });

    // Update loan balance
    await db.loans.update(loanId, {
      principal: repaymentSplit.remainingPrincipal
    });

    // Log meeting lock
    await logAudit(groupId, 'LOCK_MEETING', 'meetings', meetingId, {
      meetingNumber: 1,
      totalCollected: totalCashCollectedToday,
      attendees: presentCount
    });

    expect(() => playChime('success')).not.toThrow();

    // 7. Verify Database State & Fund Balance
    const meetingRecord = await db.meetings.get(meetingId);
    expect(meetingRecord.isLocked).toBe(true);

    const attendancesInDb = await db.attendance.where('meetingId').equals(meetingId).toArray();
    expect(attendancesInDb).toHaveLength(10);

    const savingsInDb = await db.savings.where('meetingId').equals(meetingId).toArray();
    expect(savingsInDb).toHaveLength(10);

    const repaymentsInDb = await db.repayments.where('meetingId').equals(meetingId).toArray();
    expect(repaymentsInDb).toHaveLength(1);

    const updatedLoan = await db.loans.get(loanId);
    expect(updatedLoan.principal).toBe(1000);

    const fund = calculateFundBalance({
      savings: savingsInDb,
      repayments: repaymentsInDb,
      loans: [{ principal: 1500, status: 'active' }], // Original disbursed principal: 1500
      fines: [],
      expenses: 0
    });

    // Total savings: 1100
    // Total interest: 30
    // Loans outstanding: 1500 disbursed - 500 repaid = 1000
    // Fund balance: 1100 + 30 - 1000 = 130
    expect(fund.totalSavings).toBe(1100);
    expect(fund.totalInterest).toBe(30);
    expect(fund.loansOutstanding).toBe(1000);
    expect(fund.fundBalance).toBe(130);
  });
});
