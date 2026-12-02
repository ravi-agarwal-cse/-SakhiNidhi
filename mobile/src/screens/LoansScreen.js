import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
  TouchableOpacity,
  Alert
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Plus, Clock } from 'lucide-react-native';
import { getDatabase } from '../services/db';
import { calculateMonthlyInterest } from '../services/finance';
import { colors } from '../theme/colors';

const LoanCardItem = React.memo(({ item }) => {
  const interest = calculateMonthlyInterest(item.principal, item.interest_rate || 2);
  const monthlyEmi = Math.round(item.principal / (item.tenure_months || 4)) + interest;

  return (
    <View style={styles.loanCard}>
      <View style={styles.cardTop}>
        <View style={styles.memberInfo}>
          <View style={[styles.avatar, { backgroundColor: item.avatar_color || '#165A3E' }]}>
            <Text style={styles.avatarText}>{item.borrower_name?.substring(0, 2)}</Text>
          </View>
          <View>
            <Text style={styles.borrowerName}>{item.borrower_name}</Text>
            <Text style={styles.tenureText}>{item.tenure_months} महीने की अवधि</Text>
          </View>
        </View>

        <View style={styles.badge}>
          <Clock size={12} color="#165A3E" />
          <Text style={styles.badgeText}>सक्रिय (Active)</Text>
        </View>
      </View>

      <View style={styles.detailsRow}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>बकाया मूलधन</Text>
          <Text style={styles.detailValue}>₹{item.principal?.toLocaleString('en-IN')}</Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>मासिक ब्याज (2%)</Text>
          <Text style={styles.detailValue}>₹{interest}</Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>सुझाई गई EMI</Text>
          <Text style={[styles.detailValue, { color: '#165A3E' }]}>₹{monthlyEmi}</Text>
        </View>
      </View>
    </View>
  );
});

export default function LoansScreen() {
  const [loans, setLoans] = useState([]);

  const loadLoans = useCallback(async () => {
    try {
      const db = await getDatabase();
      const allLoans = await db.getAllAsync(`
        SELECT l.*, m.name as borrower_name, m.avatar_color
        FROM loans l
        JOIN members m ON l.member_id = m.id
        ORDER BY l.id DESC;
      `);
      setLoans(allLoans);
    } catch (e) {
      console.warn('Loans load error:', e);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      const db = await getDatabase();
      const allLoans = await db.getAllAsync(`
        SELECT l.*, m.name as borrower_name, m.avatar_color
        FROM loans l
        JOIN members m ON l.member_id = m.id
        ORDER BY l.id DESC;
      `);
      if (!ignore) {
        setLoans(allLoans);
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const handleDisburseLoan = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'नया ऋण वितरण (Disburse Loan)',
      'सीता सोरेन को ₹10,000 (2% मासिक ब्याज, 4 महीने) का नया ऋण स्वीकृत करें?',
      [
        { text: 'रद्द करें (Cancel)', style: 'cancel' },
        {
          text: 'स्वीकृत करें (Approve)',
          onPress: async () => {
            try {
              const db = await getDatabase();
              const todayStr = new Date().toISOString().split('T')[0];
              await db.runAsync(`
                INSERT INTO loans (group_id, member_id, principal, interest_rate, tenure_months, disbursed_date, status, synced)
                VALUES (1, 1, 10000, 2.0, 4, ?, 'active', 0);
              `, [todayStr]);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert('सफलता', 'ऋण सफलतापूर्वक स्वीकृत व दर्ज हो गया!');
              loadLoans();
            } catch (err) {
              console.warn(err);
            }
          }
        }
      ]
    );
  };

  const keyExtractor = useCallback((item) => String(item.id), []);
  const renderItem = useCallback(({ item }) => <LoanCardItem item={item} />, []);
  const getItemLayout = useCallback((data, index) => ({
    length: 142,
    offset: 142 * index,
    index
  }), []);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={loans}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      maxToRenderPerBatch={10}
      initialNumToRender={8}
      getItemLayout={getItemLayout}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      ListHeaderComponent={
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>ऋण व किस्त प्रबंधन</Text>
            <Text style={styles.sub}>चालू ऋण व 2% मासिक ब्याज दर</Text>
          </View>

          <TouchableOpacity style={styles.addBtn} onPress={handleDisburseLoan}>
            <Plus size={16} color="#FFFFFF" strokeWidth={3} />
            <Text style={styles.addBtnText}>नया ऋण</Text>
          </TouchableOpacity>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>कोई सक्रिय ऋण नहीं है।</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  title: { fontSize: 18, fontWeight: '900', color: colors.textPrimary },
  sub: { fontSize: 12, color: colors.textMuted, fontWeight: '600', marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    gap: 4
  },
  addBtnText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  loanCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  memberInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  borrowerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  tenureText: { fontSize: 11, color: '#64748B', marginTop: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySurface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: colors.primary },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9'
  },
  detailItem: { alignItems: 'flex-start' },
  detailLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  detailValue: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    borderRadius: 24,
    alignItems: 'center'
  },
  emptyText: { fontSize: 13, color: '#94A3B8', fontWeight: '600' }
});
