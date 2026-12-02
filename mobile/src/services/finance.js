/**
 * Financial Calculation Formulas for SakhiNidhi SHG
 * Identical logic shared between Web Dashboard and Mobile Application.
 */

export function calculateMonthlyInterest(principal, annualRatePercent = 2) {
  if (!principal || principal <= 0) return 0;
  // In rural SHG microfinance, rate is 2% monthly on reducing balance
  return Math.round((principal * annualRatePercent) / 100);
}

export function splitRepayment(repaymentAmount, currentPrincipal, monthlyRatePercent = 2) {
  const principal = Math.max(0, Number(currentPrincipal) || 0);
  const rem = Math.max(0, Number(repaymentAmount) || 0);
  const interestDue = calculateMonthlyInterest(principal, monthlyRatePercent);

  if (rem <= 0) {
    return {
      interestPaid: 0,
      principalPaid: 0,
      remainingPrincipal: principal,
      excess: 0
    };
  }

  const interestPaid = Math.min(rem, interestDue);
  const availableForPrincipal = rem - interestPaid;
  const principalPaid = Math.min(principal, availableForPrincipal);
  const remainingPrincipal = Math.max(0, principal - principalPaid);
  const excess = Math.max(0, availableForPrincipal - principalPaid);

  return {
    interestPaid,
    principalPaid,
    remainingPrincipal,
    excess
  };
}

export function calculateLoanEligibility(memberTotalSavings, maxMultiple = 3) {
  return Math.max(0, (memberTotalSavings || 0) * maxMultiple);
}

export function calculateFundBalance(savingsSum = 0, repaymentsSum = 0, loansDisbursedSum = 0) {
  return Math.max(0, (savingsSum + repaymentsSum) - loansDisbursedSum);
}

