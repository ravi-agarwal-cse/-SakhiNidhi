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
import * as ImagePicker from 'expo-image-picker';
import { requestCameraPermission } from '../services/permissions';
import { UserCheck, Camera, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { getDatabase } from '../services/db';
import { colors } from '../theme/colors';

const CkycHeader = React.memo(({ totalCount, verifiedCount }) => {
  const percent = totalCount > 0 ? Math.round((verifiedCount / totalCount) * 100) : 0;
  return (
    <View>
      <View style={styles.banner}>
        <View style={styles.bannerHeader}>
          <View style={styles.iconCircle}>
            <UserCheck size={20} color="#0F172A" />
          </View>
          <View>
            <Text style={styles.bannerTitle}>सचिव CKYC सत्यापन केंद्र</Text>
            <Text style={styles.bannerSub}>NRLM बैंक लिंकेज हेतु दस्तावेज़ सत्यापन</Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>कुल सदस्य</Text>
            <Text style={styles.metricVal}>{totalCount}</Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>सत्यापित</Text>
            <Text style={[styles.metricVal, { color: '#FBBF24' }]}>{verifiedCount}</Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>बैंक तैयार</Text>
            <Text style={[styles.metricVal, { color: '#34D399' }]}>{percent}%</Text>
          </View>
        </View>
      </View>
      <Text style={styles.listTitle}>सदस्य CKYC स्थिति</Text>
    </View>
  );
});

const CkycMemberItem = React.memo(({ item, onCapturePhoto }) => {
  const isVerified = item.ckyc_status === 'verified';
  return (
    <View style={styles.memberCard}>
      <View style={styles.cardTop}>
        <View style={styles.memberLeft}>
          <View style={[styles.avatar, { backgroundColor: item.avatar_color || '#165A3E' }]}>
            <Text style={styles.avatarText}>{item.name?.substring(0, 2)}</Text>
          </View>
          <View>
            <Text style={styles.memberName}>{item.name}</Text>
            <Text style={styles.memberRole}>{item.role || 'सदस्य'} • {item.phone || '—'}</Text>
          </View>
        </View>

        <View style={[styles.statusBadge, isVerified ? styles.verifiedBadge : styles.pendingBadge]}>
          {isVerified ? (
            <CheckCircle2 size={12} color="#065F46" />
          ) : (
            <AlertCircle size={12} color="#92400E" />
          )}
          <Text style={[styles.statusBadgeText, { color: isVerified ? '#065F46' : '#92400E' }]}>
            {isVerified ? 'सत्यापित' : 'बाकी'}
          </Text>
        </View>
      </View>

      <View style={styles.chipsRow}>
        {['आधार ✓', 'पैन ✓', isVerified ? 'फ़ोटो ✓' : 'फ़ोटो ✗', 'हस्ताक्षर ✓', 'बैंक ✓'].map((c, i) => (
          <View key={i} style={[styles.chip, c.includes('✓') ? styles.chipSuccess : styles.chipPending]}>
            <Text style={[styles.chipText, { color: c.includes('✓') ? '#065F46' : '#94A3B8' }]}>
              {c}
            </Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.photoBtn} onPress={() => onCapturePhoto(item)}>
        <Camera size={14} color="#165A3E" />
        <Text style={styles.photoBtnText}>
          {item.photo_doc ? 'फ़ोटो पुनः लें (Retake Photo)' : 'लाइव फ़ोटो खींचें (Take Photo)'}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

export default function CkycScreen() {
  const [members, setMembers] = useState([]);

  const loadMembers = useCallback(async () => {
    try {
      const db = await getDatabase();
      const all = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
      setMembers(all);
    } catch (e) {
      console.warn('CKYC load err:', e);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      const db = await getDatabase();
      const all = await db.getAllAsync('SELECT * FROM members ORDER BY id ASC;');
      if (!ignore) {
        setMembers(all);
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const handleCapturePhoto = useCallback(async (member) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const hasCamPermission = await requestCameraPermission();
    if (!hasCamPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      try {
        const db = await getDatabase();
        await db.runAsync(`
          UPDATE members SET photo_doc = ?, ckyc_status = 'verified', synced = 0 WHERE id = ?;
        `, [result.assets[0].uri, member.id]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('सफलता', `${member.name} की CKYC फ़ोटो सफलतापूर्वक सेव हो गई!`);
        loadMembers();
      } catch (err) {
        console.warn(err);
      }
    }
  }, [loadMembers]);

  const verifiedCount = members.filter((m) => m.ckyc_status === 'verified').length;
  const keyExtractor = useCallback((item) => String(item.id), []);
  const renderItem = useCallback(({ item }) => (
    <CkycMemberItem item={item} onCapturePhoto={handleCapturePhoto} />
  ), [handleCapturePhoto]);

  const getItemLayout = useCallback((data, index) => ({
    length: 192,
    offset: 192 * index,
    index
  }), []);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={members}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      maxToRenderPerBatch={10}
      initialNumToRender={6}
      getItemLayout={getItemLayout}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      ListHeaderComponent={
        <CkycHeader totalCount={members.length} verifiedCount={verifiedCount} />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 100 },
  banner: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    padding: 18,
    marginBottom: 20
  },
  bannerHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  bannerTitle: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  bannerSub: { fontSize: 11, color: '#A7F3D0', fontWeight: '500', marginTop: 2 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)'
  },
  metricItem: { alignItems: 'center' },
  metricLabel: { fontSize: 10, color: '#D1FAE5', fontWeight: '600', textTransform: 'uppercase' },
  metricVal: { fontSize: 18, fontWeight: '900', color: '#FFFFFF', marginTop: 2 },
  listTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B', marginBottom: 12 },
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 12
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  memberName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  memberRole: { fontSize: 11, color: '#64748B', marginTop: 1 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4
  },
  verifiedBadge: { backgroundColor: colors.primarySurface },
  pendingBadge: { backgroundColor: colors.accentSurface },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9'
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1
  },
  chipSuccess: { backgroundColor: colors.primarySurface, borderColor: '#A7F3D0' },
  chipPending: { backgroundColor: colors.background, borderColor: colors.border },
  chipText: { fontSize: 9, fontWeight: '800' },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 14,
    gap: 6
  },
  photoBtnText: { color: colors.primary, fontSize: 12, fontWeight: '800' }
});
