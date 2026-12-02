import { describe, it, expect } from 'vitest';
import {
  calculateMonthlyInterest,
  splitRepayment,
  calculateLoanEligibility,
  calculateFundBalance
} from '../../mobile/src/services/finance.js';

describe('Tier 2: Mobile Financial Engine Boundary & Corner Cases', () => {
  it('T2.FM.01 - Negative loan principal is clamped to 0 (never negative interest)', () => {
    const interest = calculateMonthlyInterest(-5000, 2);
    expect(interest).toBe(0);
  });

  it('T2.FM.02 - Zero loan principal returns 0 interest', () => {
    const interest = calculateMonthlyInterest(0, 2);
    expect(interest).toBe(0);
  });

  it('T2.FM.03 - Negative repayment amount is handled safely with zero principal reduction', () => {
    const result = splitRepayment(-200, 5000, 2);
    expect(result.interestPaid).toBe(0);
    expect(result.principalPaid).toBe(0);
    expect(result.remainingPrincipal).toBe(5000);
    expect(result.excess).toBe(0);
  });

  it('T2.FM.04 - Exact interest repayment leaves principal balance fully unchanged', () => {
    // Interest due on ₹5,000 at 2% is exactly ₹100
    const result = splitRepayment(100, 5000, 2);
    expect(result).toEqual({
      interestPaid: 100,
      principalPaid: 0,
      remainingPrincipal: 5000,
      excess: 0
    });
  });

  it('T2.FM.05 - Zero member savings results in 0 loan eligibility', () => {
    const eligibility = calculateLoanEligibility(0, 3);
    expect(eligibility).toBe(0);
    expect(calculateLoanEligibility(null, 3)).toBe(0);
  });

  it('T2.FM.06 - High-value financial figures (crores) execute without floating-point drift or overflow', () => {
    // ₹5 Crore (50,000,000) at 2.5% monthly = 1,250,000
    const interest = calculateMonthlyInterest(50000000, 2.5);
    expect(interest).toBe(1250000);
  });

  it('T2.FM.07 - Fund balance is clamped at 0 and never returns negative cash box', () => {
    // Total inflow ₹3,000, but disbursed loans ₹10,000
    const balance = calculateFundBalance(2000, 1000, 10000);
    expect(balance).toBe(0);
  });

  it('T2.FM.08 - Overpayment exceeding debt caps principalPaid and returns excess cash', () => {
    const result = splitRepayment(10000, 5000, 2);
    expect(result.interestPaid).toBe(100);
    expect(result.principalPaid).toBe(5000);
    expect(result.remainingPrincipal).toBe(0);
    expect(result.excess).toBe(4900);
  });
});
