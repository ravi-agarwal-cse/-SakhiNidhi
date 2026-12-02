import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { speakHindi } from '../services/permissions';
import {
  Calendar,
  PiggyBank,
  HandCoins,
  FileText,
  Volume2,
  ArrowUpRight,
  UserCheck
} from 'lucide-react-native';
import { getDatabase } from '../services/db';
import { syncMobileWithCloud } from '../services/sync';
import { colors } from '../theme/colors';

export default function HomeScreen({ navigation }) {
  const [balance, setBalance] = useState({ fund: 15400, savings: 18200, loans: 5000 });
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const db = await getDatabase();
      const savingsRow = await db.getFirstAsync('SELECT SUM(amount) as total FROM savings;');
      const loansRow = await db.getFirstAsync('SELECT SUM(principal) as total FROM loans WHERE status="active";');
      const repRow = await db.getFirstAsync('SELECT SUM(amount) as total FROM repayments;');

      const savTotal = savingsRow?.total || 18200;
      const loanTotal = loansRow?.total || 5000;
      const repTotal = repRow?.total || 2200;
      const fundTotal = (savTotal + repTotal) - loanTotal;

      setBalance({
        fund: fundTotal > 0 ? fundTotal : 15400,
        savings: savTotal,
        loans: loanTotal
      });
    } catch (e) {
      console.warn('Load data err:', e);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      const db = await getDatabase();
      const savingsRow = await db.getFirstAsync('SELECT SUM(amount) as total FROM savings;');
      const loansRow = await db.getFirstAsync('SELECT SUM(principal) as total FROM loans WHERE status="active";');
      const repRow = await db.getFirstAsync('SELECT SUM(amount) as total FROM repayments;');

      const savTotal = savingsRow?.total || 18200;
      const loanTotal = loansRow?.total || 5000;
      const repTotal = repRow?.total || 2200;
      const fundTotal = (savTotal + repTotal) - loanTotal;

      if (!ignore) {
        setBalance({
          fund: fundTotal > 0 ? fundTotal : 15400,
          savings: savTotal,
          loans: loanTotal
        });
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await syncMobileWithCloud();
    await loadData();
    setRefreshing(false);
  };

  const speakBalance = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    speakHindi(
      `सखी मंडल का कुल कोष ${balance.fund} रुपये है। कुल बचत ${balance.savings} रुपये और बकाया ऋण ${balance.loans} रुपये है।`
    );
  };

  const handlePressTile = (screenName, params = {}) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate(screenName, params);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#165A3E']} />}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      renderToHardwareTextureAndroid={true}
    >
      {/* 1. ColorOS Aquamorphic Fund Balance Card */}
      <View>
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={speakBalance}
          style={styles.balanceCard}
        >
          <View style={styles.cardHeader}>
            <View style={styles.badgeRow}>
              <View style={styles.pulseDot} />
              <Text style={styles.cardHeaderTitle}>समूह कुल कोष (FUND BALANCE)</Text>
            </View>
            <View style={styles.listenPill}>
              <Volume2 size={14} color="#FBBF24" />
              <Text style={styles.listenText}>सुनें</Text>
            </View>
          </View>

          <Text style={styles.fundAmount}>₹{balance.fund.toLocaleString('en-IN')}</Text>

          <View style={styles.cardDivider} />

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: '#34D399' }]} />
              <Text style={styles.statLabel}>कुल बचत: </Text>
              <Text style={styles.statValue}>₹{balance.savings.toLocaleString('en-IN')}</Text>
            </View>

            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: '#FBBF24' }]} />
              <Text style={styles.statLabel}>बकाया ऋण: </Text>
              <Text style={[styles.statValue, { color: '#FCD34D' }]}>₹{balance.loans.toLocaleString('en-IN')}</Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>

      {/* 2. Quick Action Section Header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>मुख्य कार्य (Quick Actions)</Text>
        <Text style={styles.sectionSub}>1-टैप शॉर्टकट</Text>
      </View>

      {/* 3. ColorOS Aquamorphic Tactile Action Tiles */}
      <View style={styles.tilesGrid}>
        {/* Weekly Meeting Tile */}
        <View style={styles.tileWrapper}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handlePressTile('MeetingTab')}
            style={[styles.tileCard, { borderColor: 'rgba(22,90,62,0.18)' }]}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#ECFDF5' }]}>
              <Calendar size={24} color="#165A3E" strokeWidth={2.5} />
            </View>
            <Text style={styles.tileTitle}>बैठक रजिस्टर</Text>
            <Text style={styles.tileSubtitle}>साप्ताहिक बैठक</Text>
            <View style={styles.tileFooter}>
              <Text style={[styles.tileActionText, { color: '#165A3E' }]}>शुरू करें</Text>
              <ArrowUpRight size={14} color="#165A3E" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Record Savings Tile */}
        <View style={styles.tileWrapper}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handlePressTile('MeetingTab', { initialStep: 2 })}
            style={[styles.tileCard, { borderColor: 'rgba(232,137,43,0.2)' }]}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#FFFBEB' }]}>
              <PiggyBank size={24} color="#E8892B" strokeWidth={2.5} />
            </View>
            <Text style={styles.tileTitle}>बचत संचय</Text>
            <Text style={styles.tileSubtitle}>बचत दर्ज करें</Text>
            <View style={styles.tileFooter}>
              <Text style={[styles.tileActionText, { color: '#E8892B' }]}>जमा देखें</Text>
              <ArrowUpRight size={14} color="#E8892B" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Loans Management Tile */}
        <View style={styles.tileWrapper}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handlePressTile('LoansTab')}
            style={[styles.tileCard, { borderColor: 'rgba(225,29,72,0.18)' }]}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#FFF1F2' }]}>
              <HandCoins size={24} color="#E11D48" strokeWidth={2.5} />
            </View>
            <Text style={styles.tileTitle}>ऋण व किस्त</Text>
            <Text style={styles.tileSubtitle}>नया ऋण व EMI</Text>
            <View style={styles.tileFooter}>
              <Text style={[styles.tileActionText, { color: '#E11D48' }]}>किस्त खाता</Text>
              <ArrowUpRight size={14} color="#E11D48" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Passbook & Score Reports Tile */}
        <View style={styles.tileWrapper}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handlePressTile('ReportsTab')}
            style={[styles.tileCard, { borderColor: 'rgba(37,99,235,0.18)' }]}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#EFF6FF' }]}>
              <FileText size={24} color="#2563EB" strokeWidth={2.5} />
            </View>
            <Text style={styles.tileTitle}>पासबुक व स्कोर</Text>
            <Text style={styles.tileSubtitle}>PDF व स्कोर</Text>
            <View style={styles.tileFooter}>
              <Text style={[styles.tileActionText, { color: '#2563EB' }]}>डाउनलोड</Text>
              <ArrowUpRight size={14} color="#2563EB" />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* 4. CKYC Verification Banner */}
      <View>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => handlePressTile('CkycTab')}
          style={styles.ckycBanner}
        >
          <View style={styles.ckycIconCircle}>
            <UserCheck size={22} color="#165A3E" strokeWidth={2.5} />
          </View>
          <View style={styles.ckycTextCol}>
            <Text style={styles.ckycTitle}>सचिव CKYC सत्यापन केंद्र</Text>
            <Text style={styles.ckycSub}>आधार, पैन व बैंक खाता दस्तावेज़ सत्यापन करें</Text>
          </View>
          <ArrowUpRight size={18} color="#165A3E" />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  content: {
    padding: 16,
    paddingBottom: 100
  },
  balanceCard: {
    backgroundColor: colors.primary,
    borderRadius: 28,
    padding: 22,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 8,
    marginBottom: 20
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34D399',
    marginRight: 6
  },
  cardHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 0.5
  },
  listenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 4
  },
  listenText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700'
  },
  fundAmount: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4
  },
  cardDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 14
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  statDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6
  },
  statLabel: {
    fontSize: 12,
    color: '#D1FAE5',
    fontWeight: '600'
  },
  statValue: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '800'
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B'
  },
  sectionSub: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700'
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20
  },
  tileWrapper: {
    width: '48%'
  },
  tileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    minHeight: 140,
    justifyContent: 'space-between'
  },
  tileIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  tileTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 2
  },
  tileSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600'
  },
  tileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8
  },
  tileActionText: {
    fontSize: 11,
    fontWeight: '800'
  },
  ckycBanner: {
    backgroundColor: colors.primarySurface,
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    gap: 12
  },
  ckycIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle
  },
  ckycTextCol: {
    flex: 1
  },
  ckycTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.primary
  },
  ckycSub: {
    fontSize: 11,
    color: '#065F46',
    fontWeight: '500',
    marginTop: 2
  }
});

