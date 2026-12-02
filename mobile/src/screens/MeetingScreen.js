import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  Platform,
  TouchableOpacity,
  Alert
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { speakHindi } from '../services/permissions';
import {
  Lock,
  ArrowRight,
  ArrowLeft
} from 'lucide-react-native';
import { getDatabase } from '../services/db';
import { colors } from '../theme/colors';

// Memoized Attendance Card (Step 1)
const AttendanceMemberCard = React.memo(({ item, isPresent, onToggle }) => (
  <TouchableOpacity
    activeOpacity={0.8}
    onPress={() => onToggle(item.id)}
    style={[styles.memberCard, isPresent ? styles.presentCard : styles.absentCard]}
  >
    <View style={[styles.avatar, { backgroundColor: item.avatar_color || '#165A3E' }]}>
      <Text style={styles.avatarText}>{item.name?.substring(0, 2)}</Text>
    </View>
    <Text style={styles.memberName} numberOfLines={1}>{item.name}</Text>
    <Text style={[styles.statusText, { color: isPresent ? '#065F46' : '#991B1B' }]}>
      {isPresent ? 'उपस्थित ✓' : 'अनुपस्थित ✗'}
    </Text>
  </TouchableOpacity>
));

// Memoized Savings Card (Step 2)
const SavingsMemberCard = React.memo(({ item, isPresent, amount }) => (
  <View style={[styles.memberCard, !isPresent && { opacity: 0.4 }]}>
    <View style={[styles.avatar, { backgroundColor: item.avatar_color || '#165A3E' }]}>
      <Text style={styles.avatarText}>{item.name?.substring(0, 2)}</Text>
    </View>
    <Text style={styles.memberName} numberOfLines={1}>{item.name}</Text>
    <Text style={styles.amountBadge}>₹{isPresent ? amount : 0}</Text>
  </View>
));

// Memoized Loan Repayment Card (Step 3)
const LoanRepaymentCard = React.memo(({ item, isPaid, onRepay }) => (
  <View style={styles.loanCard}>
    <View>
      <Text style={styles.loanBorrower}>{item.borrower_name}</Text>
      <Text style={styles.loanDetails}>मूलधन: ₹{item.principal} • ब्याज: 2%</Text>
    </View>
    <TouchableOpacity
      style={styles.emiBtn}
      onPress={() => onRepay(item.id)}
    >
      <Text style={styles.emiBtnText}>
        {isPaid ? '₹1,350 जमा ✓' : 'किस्त लें (₹1,350)'}
      </Text>
    </TouchableOpacity>
  </View>
));

export default function MeetingScreen({ navigation, route }) {
  const initialStep = route.params?.initialStep || 1;
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [members, setMembers] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [savings, setSavings] = useState({});
  const [activeLoans, setActiveLoans] = useState([]);
  const [repayments, setRepayments] = useState({});

  useEffect(() => {
    let ignore = false;
    async function init() {
      const db = await getDatabase();
      const allMembers = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
      const loans = await db.getAllAsync(`
        SELECT l.*, m.name as borrower_name
        FROM loans l
        JOIN members m ON l.member_id = m.id
        WHERE l.status = 'active';
      `);
      const initialAtt = {};
      const initialSav = {};
      allMembers.forEach((m) => {
        initialAtt[m.id] = 'present';
        initialSav[m.id] = 100;
      });
      if (!ignore) {
        setMembers(allMembers);
        setActiveLoans(loans);
        setAttendance(initialAtt);
        setSavings(initialSav);
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleAttendance = useCallback((memberId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAttendance((prev) => ({
      ...prev,
      [memberId]: prev[memberId] === 'present' ? 'absent' : 'present'
    }));
  }, []);

  const handleRepay = useCallback((loanId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRepayments((prev) => ({ ...prev, [loanId]: 1350 }));
  }, []);

  const handleNextStep = useCallback((step) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCurrentStep(step);
  }, []);

  const handleLockMeeting = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    speakHindi('साप्ताहिक बैठक सफलतापूर्वक लॉक हो गई और सुरक्षित सहेज ली गई।');

    try {
      const db = await getDatabase();
      const todayStr = new Date().toISOString().split('T')[0];

      const presentCount = Object.values(attendance).filter((s) => s === 'present').length;
      const totalSav = Object.values(savings).reduce((a, b) => a + Number(b), 0);
      const totalRep = Object.values(repayments).reduce((a, b) => a + Number(b), 0);

      await db.runAsync(`
        INSERT INTO meetings (meeting_number, date, total_attendance, total_savings, total_repayments, status, synced)
        VALUES (1, ?, ?, ?, ?, 'locked', 0);
      `, [todayStr, presentCount, totalSav, totalRep]);

      Alert.alert('सफलता (Success)', 'बैठक सुरक्षित दर्ज हो गई!', [
        { text: 'ठीक है (OK)', onPress: () => navigation.navigate('HomeTab') }
      ]);
    } catch (e) {
      console.warn('Save meeting error:', e);
    }
  };

  const presentCount = Object.values(attendance).filter((s) => s === 'present').length;
  const totalSavings = Object.entries(savings)
    .filter(([mId]) => attendance[mId] === 'present')
    .reduce((sum, [, amt]) => sum + Number(amt || 0), 0);
  const totalRepayments = Object.values(repayments).reduce((sum, amt) => sum + Number(amt || 0), 0);

  const renderAttendanceItem = useCallback(({ item }) => (
    <AttendanceMemberCard
      item={item}
      isPresent={attendance[item.id] === 'present'}
      onToggle={handleToggleAttendance}
    />
  ), [attendance, handleToggleAttendance]);

  const renderSavingsItem = useCallback(({ item }) => (
    <SavingsMemberCard
      item={item}
      isPresent={attendance[item.id] === 'present'}
      amount={savings[item.id] || 100}
    />
  ), [attendance, savings]);

  const renderRepaymentItem = useCallback(({ item }) => (
    <LoanRepaymentCard
      item={item}
      isPaid={Boolean(repayments[item.id])}
      onRepay={handleRepay}
    />
  ), [repayments, handleRepay]);

  const memberKeyExtractor = useCallback((item) => String(item.id), []);
  const loanKeyExtractor = useCallback((item) => String(item.id), []);

  const getGridItemLayout = useCallback((data, index) => ({
    length: 118,
    offset: 118 * Math.floor(index / 3),
    index
  }), []);

  const getLoanItemLayout = useCallback((data, index) => ({
    length: 88,
    offset: 88 * index,
    index
  }), []);

  return (
    <View style={styles.container}>
      {/* 4-Step Sticky Indicator Bar */}
      <View style={styles.stepBarContainer}>
        <View style={styles.stepBar}>
          {[
            { step: 1, label: 'उपस्थिति' },
            { step: 2, label: 'बचत' },
            { step: 3, label: 'किस्त' },
            { step: 4, label: 'सारांश' }
          ].map((item) => (
            <TouchableOpacity
              key={item.step}
              onPress={() => setCurrentStep(item.step)}
              style={[styles.stepItem, currentStep === item.step && styles.stepItemActive]}
            >
              <Text style={[styles.stepText, currentStep === item.step && styles.stepTextActive]}>
                {item.step}. {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* STEP 1: ATTENDANCE */}
      {currentStep === 1 && (
        <FlatList
          key="step1-grid"
          data={members}
          numColumns={3}
          keyExtractor={memberKeyExtractor}
          renderItem={renderAttendanceItem}
          extraData={attendance}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          maxToRenderPerBatch={10}
          initialNumToRender={12}
          getItemLayout={getGridItemLayout}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          columnWrapperStyle={styles.gridColumnWrapper}
          ListHeaderComponent={
            <View style={styles.headerRow}>
              <Text style={styles.stepTitle}>1. सदस्य उपस्थिति (Attendance)</Text>
              <Text style={styles.presentBadge}>{presentCount} / {members.length} उपस्थित</Text>
            </View>
          }
          ListFooterComponent={
            <TouchableOpacity style={styles.primaryBtn} onPress={() => handleNextStep(2)}>
              <Text style={styles.primaryBtnText}>अगला: बचत दर्ज करें</Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </TouchableOpacity>
          }
        />
      )}

      {/* STEP 2: SAVINGS */}
      {currentStep === 2 && (
        <FlatList
          key="step2-grid"
          data={members}
          numColumns={3}
          keyExtractor={memberKeyExtractor}
          renderItem={renderSavingsItem}
          extraData={savings}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          maxToRenderPerBatch={10}
          initialNumToRender={12}
          getItemLayout={getGridItemLayout}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          columnWrapperStyle={styles.gridColumnWrapper}
          ListHeaderComponent={
            <View style={styles.headerRow}>
              <Text style={styles.stepTitle}>2. साप्ताहिक बचत संचय</Text>
              <Text style={styles.presentBadge}>कुल बचत: ₹{totalSavings}</Text>
            </View>
          }
          ListFooterComponent={
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => handleNextStep(1)}>
                <ArrowLeft size={18} color="#165A3E" />
                <Text style={styles.secondaryBtnText}>पीछे</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={() => handleNextStep(3)}>
                <Text style={styles.primaryBtnText}>अगला: ऋण वापसी</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* STEP 3: REPAYMENTS */}
      {currentStep === 3 && (
        <FlatList
          key="step3-list"
          data={activeLoans}
          keyExtractor={loanKeyExtractor}
          renderItem={renderRepaymentItem}
          extraData={repayments}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          maxToRenderPerBatch={10}
          initialNumToRender={8}
          getItemLayout={getLoanItemLayout}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.headerRow}>
              <Text style={styles.stepTitle}>3. चालू ऋण किस्त वसूली</Text>
              <Text style={styles.presentBadge}>कुल वसूली: ₹{totalRepayments}</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>कोई चालू ऋण बकाया नहीं है।</Text>
            </View>
          }
          ListFooterComponent={
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => handleNextStep(2)}>
                <ArrowLeft size={18} color="#165A3E" />
                <Text style={styles.secondaryBtnText}>पीछे</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={() => handleNextStep(4)}>
                <Text style={styles.primaryBtnText}>अगला: सारांश व लॉक</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* STEP 4: SUMMARY & LOCK */}
      {currentStep === 4 && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <Text style={styles.stepTitle}>4. बैठक सारांश व लॉक</Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>उपस्थित सदस्य</Text>
              <Text style={styles.summaryValue}>{presentCount} / {members.length}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>कुल साप्ताहिक बचत</Text>
              <Text style={styles.summaryValue}>₹{totalSavings}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>कुल ऋण किस्त वापसी</Text>
              <Text style={styles.summaryValue}>₹{totalRepayments}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryGrandLabel}>आज की कुल जमा राशि</Text>
              <Text style={styles.summaryGrandValue}>₹{totalSavings + totalRepayments}</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.lockBtn} onPress={handleLockMeeting}>
            <Lock size={20} color="#0F172A" />
            <Text style={styles.lockBtnText}>बैठक समाप्त करें व रजिस्टर लॉक करें</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  stepBarContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#F8F9FA',
    zIndex: 10
  },
  content: { padding: 16, paddingBottom: 100 },
  stepBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8
  },
  stepItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: 'center'
  },
  stepItemActive: {
    backgroundColor: '#165A3E'
  },
  stepText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B'
  },
  stepTextActive: {
    color: '#FFFFFF',
    fontWeight: '900'
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A'
  },
  presentBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#165A3E',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  gridColumnWrapper: {
    justifyContent: 'flex-start',
    gap: 10,
    marginBottom: 10
  },
  membersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20
  },
  memberCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0'
  },
  presentCard: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0'
  },
  absentCard: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA'
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  },
  memberName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 2
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800'
  },
  amountBadge: {
    fontSize: 12,
    fontWeight: '900',
    color: '#165A3E',
    marginTop: 4
  },
  loanCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  loanBorrower: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A'
  },
  loanDetails: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2
  },
  emiBtn: {
    backgroundColor: '#165A3E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12
  },
  emiBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800'
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    marginBottom: 20
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8
  },
  summaryLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600'
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A'
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 10
  },
  summaryGrandLabel: {
    fontSize: 15,
    fontWeight: '900',
    color: '#165A3E'
  },
  summaryGrandValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#165A3E'
  },
  primaryBtn: {
    backgroundColor: '#165A3E',
    paddingVertical: 14,
    borderRadius: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#165A3E',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900'
  },
  secondaryBtn: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  secondaryBtnText: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '800'
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10
  },
  lockBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: 22,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: colors.accent,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4
  },
  lockBtnText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '900'
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 30,
    borderRadius: 20,
    alignItems: 'center',
    marginBottom: 20
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600'
  }
});
