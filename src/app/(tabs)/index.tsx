import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../theme/tokens';
import { useTokens } from '../../context/TokenContext';

export default function HomeScreen() {
  const { activeToken } = useTokens();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>MediQueue AI</Text>
            <Text style={styles.tagline}>Your Hospital. Your Appointment. Your Time.</Text>
          </View>
          <TouchableOpacity style={styles.bellBtn}>
            <Ionicons name="notifications-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.liveCard}>
          <View style={styles.liveBadge}>
            <View style={styles.dot} />
            <Text style={styles.liveBadgeText}>
              {activeToken ? `ACTIVE TOKEN: ${activeToken.code}` : 'NO ACTIVE TOKEN'}
            </Text>
          </View>
          <Text style={styles.liveTitle}>
            {activeToken ? activeToken.hospitalName : 'Skip the Waiting Room'}
          </Text>
          <Text style={styles.liveSubtitle}>
            {activeToken
              ? `${activeToken.doctorName} (${activeToken.room}) • Est. AI wait ~${activeToken.estimatedWaitMins} mins.`
              : 'Book digital tokens at MediQueue partner hospitals and track your live queue with AI wait-time estimates.'}
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push(activeToken ? '/(tabs)/tokens' : '/(tabs)/search')}
          >
            <Text style={styles.primaryBtnText}>
              {activeToken ? 'Track Live Queue' : 'Find a Hospital'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.grid}>
          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/search')}>
            <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="location-outline" size={22} color={colors.primary} />
            </View>
            <Text style={styles.actionTitle}>Nearby</Text>
            <Text style={styles.actionSub}>Find close clinics</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/tokens')}>
            <View style={[styles.iconBox, { backgroundColor: colors.secondaryLight }]}>
              <Ionicons name="time-outline" size={22} color={colors.secondary} />
            </View>
            <Text style={styles.actionTitle}>Live Queue</Text>
            <Text style={styles.actionSub}>AI wait predictions</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.noticeCard}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.secondary} />
          <Text style={styles.noticeText}>
            Real-time appointments are available at verified MediQueue partner hospitals only.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 24, fontWeight: '800', color: colors.primary },
  tagline: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    gap: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#5EEAD4' },
  liveBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  liveTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginTop: 4 },
  liveSubtitle: { color: '#E0F2FE', fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.secondary,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 4 },
  grid: { flexDirection: 'row', gap: spacing.md },
  actionCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  actionTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  actionSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.secondaryLight,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  noticeText: { flex: 1, fontSize: 13, color: '#115E59', lineHeight: 18 },
});
