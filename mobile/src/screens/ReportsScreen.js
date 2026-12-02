import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FileText, Download } from 'lucide-react-native';
import { colors } from '../theme/colors';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const buildReportHtml = (reportType) => {
  const safeReportType = escapeHtml(reportType);
  const generatedDate = escapeHtml(new Date().toLocaleDateString('hi-IN'));
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 24px; color: #1E293B; }
          .header { text-align: center; border-bottom: 3px solid #165A3E; padding-bottom: 12px; margin-bottom: 20px; }
          h1 { color: #165A3E; margin: 0; font-size: 24px; }
          p { margin: 4px 0; font-size: 13px; color: #64748B; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th { background: #165A3E; color: #FFF; padding: 10px; text-align: left; }
          td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; }
          .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #94A3B8; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>सखीनिधि (SakhiNidhi)</h1>
          <p><strong>सखी मंडल, जमशेदपुर</strong> • सुंदरनगर, पूर्वी सिंहभूम</p>
          <p>${safeReportType} — आधिकारिक प्रति</p>
        </div>
        <table>
          <thead>
            <tr>
              <th>क्र.सं.</th>
              <th>सदस्य का नाम</th>
              <th>साप्ताहिक बचत</th>
              <th>चालू ऋण</th>
              <th>CKYC स्थिति</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1</td><td>सीता सोरेन</td><td>₹2,400</td><td>₹0</td><td>सत्यापित ✓</td></tr>
            <tr><td>2</td><td>पार्वती मुर्मू</td><td>₹2,400</td><td>₹0</td><td>सत्यापित ✓</td></tr>
            <tr><td>3</td><td>सुनीता हांसदा</td><td>₹2,200</td><td>₹5,000</td><td>सत्यापित ✓</td></tr>
            <tr><td>4</td><td>बहामुनी बास्के</td><td>₹2,400</td><td>₹0</td><td>सत्यापित ✓</td></tr>
            <tr><td>5</td><td>मालोती टुडू</td><td>₹2,400</td><td>₹0</td><td>सत्यापित ✓</td></tr>
          </tbody>
        </table>
        <div class="footer">
          <p>SakhiNidhi SHG Microfinance • Generated on ${generatedDate}</p>
        </div>
      </body>
    </html>
  `;
};

export default function ReportsScreen() {
  const generatePdf = async (reportType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const html = buildReportHtml(reportType);

    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('PDF तैयार है', `फ़ाइल सेव हुई: ${uri}`);
      }
    } catch (error) {
      console.warn('PDF error:', error);
      Alert.alert('त्रुटि', 'PDF बनाने में समस्या आई।');
    }
  };

  const reports = [
    {
      id: 'passbook',
      title: 'समूह बचत व ऋण पासबुक (Group Passbook)',
      desc: 'समस्त सदस्यों की व्यक्तिगत बचत व ऋण विवरण',
      badge: 'सबसे लोकप्रिय'
    },
    {
      id: 'ledger',
      title: 'साप्ताहिक बैठक रोकड़ बही (General Ledger)',
      desc: 'बैठकवार आय-व्यय व साप्ताहिक संचय रिपोर्ट',
      badge: 'बैंक लिंकेज'
    },
    {
      id: 'score',
      title: 'सखी क्रेडिट स्कोर कार्ड (Credit Scorecard)',
      desc: 'समय पर पुनर्भुगतान व वित्तीय अनुशासन रेटिंग',
      badge: 'NRLM ग्रेड A'
    }
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      renderToHardwareTextureAndroid={true}
    >
      <Text style={styles.title}>रिपोर्ट व पासबुक केंद्र</Text>
      <Text style={styles.sub}>ऑफ़लाइन PDF जनरेशन व WhatsApp शेयरिंग</Text>

      {reports.map((r) => (
        <View
          key={r.id}
          style={styles.card}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconCircle}>
              <FileText size={22} color="#165A3E" strokeWidth={2.5} />
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{r.badge}</Text>
            </View>
          </View>

          <Text style={styles.cardTitle}>{r.title}</Text>
          <Text style={styles.cardDesc}>{r.desc}</Text>

          <TouchableOpacity style={styles.downloadBtn} onPress={() => generatePdf(r.title)}>
            <Download size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.downloadBtnText}>PDF डाउनलोड व शेयर करें</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 100 },
  title: { fontSize: 18, fontWeight: '900', color: colors.textPrimary },
  sub: { fontSize: 12, color: colors.textMuted, fontWeight: '600', marginTop: 2, marginBottom: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badge: {
    backgroundColor: colors.accentSurface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: colors.accentDark },
  cardTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary, marginBottom: 4 },
  cardDesc: { fontSize: 12, color: colors.textMuted, marginBottom: 16 },
  downloadBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8
  },
  downloadBtnText: { color: colors.white, fontSize: 13, fontWeight: '800' }
});

