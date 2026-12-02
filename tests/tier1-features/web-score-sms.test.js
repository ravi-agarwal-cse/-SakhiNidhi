import { describe, it, expect } from 'vitest';
import { calculateGroupCreditScore } from '../../src/lib/score';
import { formatSmsMessage, getSmsDeepLink } from '../../src/lib/sms';

describe('Tier 1: Group Credit Score & SMS Notification Engine', () => {
  it('TC12.1 - Group Credit Score scale, breakdown, and band evaluation', () => {
    const scoreResult = calculateGroupCreditScore({
      members: [{ id: 1 }, { id: 2 }],
      meetings: [{ id: 1, locked: true }, { id: 2, locked: true }],
      attendance: [
        { meetingId: 1, memberId: 1, status: 'present' },
        { meetingId: 1, memberId: 2, status: 'present' },
        { meetingId: 2, memberId: 1, status: 'present' },
        { meetingId: 2, memberId: 2, status: 'present' }
      ],
      savings: [
        { amount: 100, reversed: false },
        { amount: 100, reversed: false },
        { amount: 100, reversed: false },
        { amount: 100, reversed: false }
      ],
      loans: [
        { id: 1, status: 'paid' },
        { id: 2, status: 'active' }
      ],
      repayments: []
    });

    expect(scoreResult.totalScore).toBeGreaterThanOrEqual(80);
    expect(scoreResult.band).toBe('Excellent');
    expect(scoreResult.breakdown.savingsRegularity.score).toBe(25);
    expect(scoreResult.breakdown.repaymentDiscipline.score).toBe(30);
  });

  it('TC12.2 - Overdue loan penalties significantly decrease credit score', () => {
    const regularScore = calculateGroupCreditScore({
      members: [{ id: 1 }],
      meetings: [{ id: 1, locked: true }],
      attendance: [{ status: 'present' }],
      savings: [{ amount: 5000 }],
      loans: [{ id: 1, status: 'active' }]
    });

    const overdueScore = calculateGroupCreditScore({
      members: [{ id: 1 }],
      meetings: [{ id: 1, locked: true }],
      attendance: [{ status: 'present' }],
      savings: [{ amount: 5000 }],
      loans: [
        { id: 1, status: 'overdue' },
        { id: 2, status: 'overdue' }
      ]
    });

    expect(overdueScore.breakdown.repaymentDiscipline.score).toBeLessThan(
      regularScore.breakdown.repaymentDiscipline.score
    );
    expect(overdueScore.totalScore).toBeLessThan(regularScore.totalScore);
  });

  it('TC12.3 - Zero meeting baseline fallback avoids division by zero', () => {
    const freshGroupScore = calculateGroupCreditScore({
      members: [{ id: 1 }, { id: 2 }],
      meetings: [],
      attendance: [],
      savings: [],
      loans: [],
      repayments: []
    });

    expect(freshGroupScore.totalScore).toBeGreaterThanOrEqual(50);
    expect(freshGroupScore.totalScore).toBeLessThanOrEqual(100);
    expect(isNaN(freshGroupScore.totalScore)).toBe(false);
  });

  it('TC12.4 - Multilingual SMS message formatting across Hindi, Santhali, Ho, and Mundari', () => {
    const params = {
      type: 'overdue_alert',
      memberName: 'Sita',
      groupName: 'Sakhi Mandal',
      amount: 500
    };

    const hindiSms = formatSmsMessage({ ...params, language: 'hi' });
    expect(hindiSms).toContain('नमस्ते Sita');
    expect(hindiSms).toContain('₹500');

    const satSms = formatSmsMessage({ ...params, language: 'sat' });
    expect(satSms).toContain('ᱡᱚᱦᱟᱨ Sita');
    expect(satSms).toContain('₹500');

    const hoSms = formatSmsMessage({ ...params, language: 'ho' });
    expect(hoSms).toContain('जोहार Sita');
    expect(hoSms).toContain('₹500');

    const munSms = formatSmsMessage({ ...params, language: 'mun' });
    expect(munSms).toContain('जोहार Sita');
    expect(munSms).toContain('₹500');
  });

  it('TC12.5 - SMS Deep Link URL encoding preserves parameters and escapes characters', () => {
    const link = getSmsDeepLink('+919835123401', 'Alert: Payment Due & Important');
    expect(link).toContain('sms:+919835123401');
    expect(link).toContain('body=Alert%3A%20Payment%20Due%20%26%20Important');
  });
});
