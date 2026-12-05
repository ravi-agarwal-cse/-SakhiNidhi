import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

const translations = {
  hi: {
    // Navigation & Header
    appTitle: 'सखीनिधि (SakhiNidhi)',
    tabHome: 'होम',
    tabMeeting: 'बैठक',
    tabLoans: 'ऋण',
    tabCkyc: 'CKYC',
    tabReports: 'रिपोर्ट',
    headerMeeting: 'साप्ताहिक बैठक',
    headerLoans: 'ऋण व किस्त',
    headerCkyc: 'सचिव CKYC केंद्र',
    headerReports: 'बैंक व रिपोर्ट',
    langButtonLabel: 'EN',

    // HomeScreen
    shgName: 'लक्ष्मी महिला स्वयं सहायता समूह',
    shgSubtitle: 'रामपुर ग्राम संगठन • ऑफलाइन सिंक चालू',
    totalFund: 'समूह का कुल कोष (Total Fund)',
    totalSavings: 'कुल बचत',
    activeLoans: 'सक्रिय ऋण',
    cashInBox: 'बक्से में नकदी',
    voiceSummaryBtn: 'समूह की जानकारी सुनें (Voice Summary)',
    voiceSummarySpeech:
      'नमस्ते दीदी। लक्ष्मी महिला स्वयं सहायता समूह में आपका स्वागत है। समूह का कुल कोष {totalFund} रुपये है। बक्से में {cashInBox} रुपये नकद हैं।',
    quickActions: 'मुख्य कार्य (Quick Actions)',
    actionMeeting: 'बैठक शुरू करें',
    actionLoans: 'ऋण व किस्त',
    actionCkyc: 'CKYC केंद्र',
    actionReports: 'बैंक रिपोर्ट',
    recentTransactions: 'हाल के लेन-देन',
    noTransactions: 'अभी कोई लेन-देन दर्ज नहीं है।',
    syncStatusOnline: 'ऑनलाइन सिंक तैयार',
    syncStatusOffline: 'ऑफलाइन मोड (स्थानीय डेटा सुरक्षित)',

    // MeetingScreen
    meetingTitle: 'साप्ताहिक बचत और हाजिरी',
    meetingSubtitle: 'प्रत्येक सदस्य की उपस्थिति और ₹100 बचत दर्ज करें',
    present: 'उपस्थित',
    absent: 'अनुपस्थित',
    savingsCollected: 'बचत राशि',
    totalCollection: 'कुल संग्रह',
    saveMeetingBtn: 'बैठक सुरक्षित करें (Save Meeting)',
    meetingSavedTitle: 'बैठक सुरक्षित!',
    meetingSavedMsg: 'सभी सदस्यों की उपस्थिति और बचत स्थानीय डेटाबेस में दर्ज हो गई है।',
    meetingSavedSpeech: 'साप्ताहिक बैठक सफलतापूर्वक दर्ज हो गई है।',
    ok: 'ठीक है',

    // LoansScreen
    loansTitle: 'सक्रिय ऋण और किस्त',
    loansSubtitle: 'सदस्यों के चल रहे ऋण और मासिक किस्त की स्थिति',
    loanAmount: 'ऋण राशि',
    remainingBalance: 'शेष राशि',
    monthlyEmi: 'मासिक किस्त',
    interestRate: 'ब्याज दर',
    payEmiBtn: 'किस्त जमा करें',
    emiPaidTitle: 'किस्त जमा!',
    emiPaidMsg: 'ऋण की किस्त सफलतापूर्वक दर्ज कर ली गई है।',
    noActiveLoans: 'कोई सक्रिय ऋण नहीं है।',
    newLoanBtn: 'नया ऋण दर्ज करें',

    // CkycScreen
    ckycTitle: 'सचिव CKYC और दस्तावेज़ केंद्र',
    ckycSubtitle: 'सदस्यों के आधार, पैन और बैंक पासबुक का सत्यापन',
    kycVerified: 'सत्यापित',
    kycPending: 'लंबित',
    uploadDocBtn: 'दस्तावेज़ अपलोड करें',
    docUploadedTitle: 'दस्तावेज़ सुरक्षित',
    docUploadedMsg: 'सदस्य का CKYC दस्तावेज़ ऑफलाइन सुरक्षित कर लिया गया है।',

    // ReportsScreen
    reportsTitle: 'मासिक वित्तीय रिपोर्ट',
    reportsSubtitle: 'बैंक लिंकेज और ऑडिट के लिए PDF रिपोर्ट तैयार करें',
    exportPdfBtn: 'PDF रिपोर्ट डाउनलोड / शेयर करें',
    generatingPdf: 'रिपोर्ट तैयार हो रही है...',
    pdfErrorTitle: 'त्रुटि',
    pdfErrorMsg: 'PDF रिपोर्ट बनाने में समस्या आई।',
    summaryCardTitle: 'वित्तीय सारांश',
  },
  en: {
    // Navigation & Header
    appTitle: 'SakhiNidhi',
    tabHome: 'Home',
    tabMeeting: 'Meeting',
    tabLoans: 'Loans',
    tabCkyc: 'CKYC',
    tabReports: 'Reports',
    headerMeeting: 'Weekly Meeting',
    headerLoans: 'Loans & EMI',
    headerCkyc: 'Secretary CKYC Hub',
    headerReports: 'Bank & Reports',
    langButtonLabel: 'हिंदी',

    // HomeScreen
    shgName: 'Lakshmi Mahila Self Help Group',
    shgSubtitle: 'Rampur Village Org • Offline Sync Active',
    totalFund: 'Total Group Fund',
    totalSavings: 'Total Savings',
    activeLoans: 'Active Loans',
    cashInBox: 'Cash in Box',
    voiceSummaryBtn: 'Listen to Group Summary (Voice)',
    voiceSummarySpeech:
      'Namaste Didi. Welcome to Lakshmi Mahila Self Help Group. Total group fund is {totalFund} rupees. Cash in box is {cashInBox} rupees.',
    quickActions: 'Quick Actions',
    actionMeeting: 'Start Meeting',
    actionLoans: 'Loans & EMI',
    actionCkyc: 'CKYC Hub',
    actionReports: 'Bank Reports',
    recentTransactions: 'Recent Transactions',
    noTransactions: 'No transactions recorded yet.',
    syncStatusOnline: 'Online Sync Ready',
    syncStatusOffline: 'Offline Mode (Local Data Safe)',

    // MeetingScreen
    meetingTitle: 'Weekly Savings & Attendance',
    meetingSubtitle: 'Record each member’s attendance and ₹100 savings',
    present: 'Present',
    absent: 'Absent',
    savingsCollected: 'Savings Amount',
    totalCollection: 'Total Collection',
    saveMeetingBtn: 'Save Meeting',
    meetingSavedTitle: 'Meeting Saved!',
    meetingSavedMsg: 'All members’ attendance and savings have been saved locally.',
    meetingSavedSpeech: 'Weekly meeting has been recorded successfully.',
    ok: 'OK',

    // LoansScreen
    loansTitle: 'Active Loans & EMI',
    loansSubtitle: 'Ongoing member loans and monthly installment status',
    loanAmount: 'Loan Amount',
    remainingBalance: 'Remaining Balance',
    monthlyEmi: 'Monthly EMI',
    interestRate: 'Interest Rate',
    payEmiBtn: 'Pay EMI',
    emiPaidTitle: 'EMI Recorded!',
    emiPaidMsg: 'Loan installment has been recorded successfully.',
    noActiveLoans: 'No active loans.',
    newLoanBtn: 'Add New Loan',

    // CkycScreen
    ckycTitle: 'Secretary CKYC & Document Hub',
    ckycSubtitle: 'Verify members’ Aadhaar, PAN, and Bank Passbook',
    kycVerified: 'Verified',
    kycPending: 'Pending',
    uploadDocBtn: 'Upload Document',
    docUploadedTitle: 'Document Saved',
    docUploadedMsg: 'Member CKYC document has been saved offline.',

    // ReportsScreen
    reportsTitle: 'Monthly Financial Report',
    reportsSubtitle: 'Generate PDF report for bank linkage and audit',
    exportPdfBtn: 'Download / Share PDF Report',
    generatingPdf: 'Generating report...',
    pdfErrorTitle: 'Error',
    pdfErrorMsg: 'Failed to generate PDF report.',
    summaryCardTitle: 'Financial Summary',
  },
};

const LanguageContext = createContext({
  language: 'hi',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key) => key,
});

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('hi');

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => (prev === 'hi' ? 'en' : 'hi'));
  }, []);

  const t = useCallback(
    (key, params) => {
      const dict = translations[language] || translations.hi;
      let text = dict[key] ?? translations.hi[key] ?? key;
      if (params) {
        Object.keys(params).forEach((paramKey) => {
          text = text.replace(`{${paramKey}}`, String(params[paramKey]));
        });
      }
      return text;
    },
    [language]
  );

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t }),
    [language, toggleLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
