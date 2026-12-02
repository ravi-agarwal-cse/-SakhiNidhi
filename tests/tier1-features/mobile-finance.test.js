import { describe, it, expect } from 'vitest';
import {
  calculateMonthlyInterest,
  splitRepayment,
  calculateLoanEligibility,
  calculateFundBalance
} from '../../mobile/src/services/finance.js';

describe('Tier 1: Mobile Financial Accounting Engine', () => {
  it('T1.FM.01 - Standard 2% monthly interest calculation on active loan principal', () => {
    // Standard rural SHG 2% monthly rate on ₹5,000 principal
    const interest = calculateMonthlyInterest(5000, 2);
    expect(interest).toBe(100);
  });

  it('T1.FM.02 - Fractional interest rate calculation with integer rounding', () => {
    // 1.5% monthly on ₹3,500 = 52.5 -> Math.round -> 53
    const interest = calculateMonthlyInterest(3500, 1.5);
    expect(interest).toBe(53);
  });

  it('T1.FM.03 - Repayment waterfall split with principal reduction when payment exceeds interest', () => {
    // Payment ₹1,500 against ₹5,000 principal at 2% monthly interest (interest due: ₹100)
    const result = splitRepayment(1500, 5000, 2);
    expect(result).toEqual({
      interestPaid: 100,
      principalPaid: 1400,
      remainingPrincipal: 3600,
      excess: 0
    });
  });

  it('T1.FM.04 - Repayment waterfall split with partial interest coverage (zero principal reduction)', () => {
    // Payment ₹60 against ₹5,000 principal at 2% monthly (interest due: ₹100)
    // Partial payment covers only interest, 0 principal reduction
    const result = splitRepayment(60, 5000, 2);
    expect(result).toEqual({
      interestPaid: 60,
      principalPaid: 0,
      remainingPrincipal: 5000,
      excess: 0
    });
  });

  it('T1.FM.05 - Loan eligibility calculation using 3x member total savings multiplier', () => {
    // Member has saved ₹4,000; 3x multiplier permits up to ₹12,000 borrowing
    const eligibility = calculateLoanEligibility(4000, 3);
    expect(eligibility).toBe(12000);
  });

  it('T1.FM.06 - Fund balance calculation across positive cash flow components', () => {
    // Savings: ₹10,000, Repayments collected: ₹3,000, Loans disbursed: ₹5,000
    // Net fund balance = (10000 + 3000) - 5000 = ₹8,000
    const balance = calculateFundBalance(10000, 3000, 5000);
    expect(balance).toBe(8000);
  });
});
