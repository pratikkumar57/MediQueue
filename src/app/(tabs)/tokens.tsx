import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, spacing, radius } from '../../theme/tokens';
import { useTokens } from '../../context/TokenContext';

export default function TokensScreen() {
  const { tokens, cancelToken } = useTokens();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Tokens</Text>
        <Text style={styles.sub}>Live digital queue passes & AI wait-time tracking</Text>
      </View>

      <FlatList
        data={tokens}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="ticket-outline" size={42} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No digital tokens yet</Text>
            <Text style={styles.emptySub}>
              Pick a verified partner hospital and select a doctor to generate your token.
            </Text>
            <TouchableOpacity style={styles.ctaBtn} onPress={() => router.push('/(tabs)/search')}>
              <Text style={styles.ctaText}>Browse Hospitals</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const isActive = item.status === 'ACTIVE';
          return (
            <View style={[styles.card, !isActive && styles.cardCancelled]}>
              <View style={styles.cardTop}>
                <View style={styles.tokenPill}>
                  <Text style={styles.tokenCode}>{item.code}</Text>
                </View>
                <Text style={[styles.status, { color: isActive ? colors.secondary : colors.danger }]}>
                  {item.status}
                </Text>
              </View>

              <Text style={styles.hospital}>{item.hospitalName}</Text>
              <Text style={styles.doctor}>{item.doctorName} • {item.specialty} ({item.room})</Text>

              <View style={styles.metaRow}>
                <Text style={styles.meta}>Est. Wait: ~{item.estimatedWaitMins} min</Text>
                <Text style={styles.meta}>Booked: {item.bookedAt}</Text>
              </View>

              {isActive && (
                <TouchableOpacity style={styles.cancelBtn} onPress={() => cancelToken?.(item.id)}>
                  <Text style={styles.cancelText}>Cancel Token</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: colors.primary },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  list: { padding: spacing.md, gap: spacing.md },
  emptyBox: { alignItems: 'center', marginTop: 70, gap: 10, paddingHorizontal: spacing.lg },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  emptySub: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  ctaBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  ctaText: { color: '#FFFFFF', fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  cardCancelled: { opacity: 0.6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tokenPill: { backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full },
  tokenCode: { fontSize: 15, fontWeight: '800', color: colors.primary },
  status: { fontSize: 12, fontWeight: '800' },
  hospital: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 4 },
  doctor: { fontSize: 13, color: colors.textMuted },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  meta: { fontSize: 12, fontWeight: '600', color: colors.text },
  cancelBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  cancelText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
});
