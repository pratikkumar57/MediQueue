import React, { useEffect } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../context/TokenContext';
import { useTheme } from '../../context/ThemeContext';

const THEME_OPTIONS = [
  { key: 'light' as const, label: 'Light' },
  { key: 'dark' as const, label: 'Dark' },
  { key: 'system' as const, label: 'System' },
];

export default function ProfileScreen() {
  const { stats, queueState, apiBase, isBackendOnline, dbConfigured, loading, syncing, lastError, checkHealth, refreshTokens, advanceQueue } = useTokens();
  const { colors, themeMode, setTheme } = useTheme();

  useEffect(() => { checkHealth(); }, [checkHealth]);

  const statusText = isBackendOnline && dbConfigured
    ? 'Synced with PostgreSQL (FastAPI + RBAC)'
    : isBackendOnline ? 'Backend online - check DATABASE_URL' : 'Offline - showing cached local tokens';

  const handleAdvanceQueue = async () => {
    try {
      const updated = await advanceQueue('h1', 'd1', 'OPD2027');
      Alert.alert('Queue Updated', `Current Token: ${updated?.current_token ?? queueState.current_token} | Ahead: ${updated?.queue_ahead ?? queueState.queue_ahead}`);
    } catch (error) {
      Alert.alert('Admin Action Failed', error instanceof Error ? error.message : 'Could not advance queue');
    }
  };

  const isHealthy = isBackendOnline && dbConfigured;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading || syncing} onRefresh={() => { refreshTokens(); }} />}
    >
      <Text style={[styles.heading, { color: colors.textPrimary }]}>Profile</Text>
      <Text style={[styles.subheading, { color: colors.textSecondary }]}>Patient account, appearance &amp; OPD desk controls</Text>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.name, { color: colors.textPrimary }]}>Pratik Kumar</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>Roorkee, Uttarakhand - Guest Patient ID</Text>
        <View style={[styles.verifiedPill, { backgroundColor: colors.accentBg }]}>
          <Text style={[styles.verifiedText, { color: colors.accentText }]}>Verified</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{stats.total}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Tokens</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{stats.active}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Active</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{stats.cancelled}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Cancelled</Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Appearance</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>Saved locally across restarts (Active: {themeMode})</Text>
        <View style={styles.segmentRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.key;
            return (
              <Pressable key={opt.key} onPress={() => setTheme(opt.key)} style={[styles.segmentBtn, { backgroundColor: active ? colors.primary : colors.surfaceMuted, borderColor: active ? colors.primary : colors.border }]}>
                <Text style={[styles.segmentText, { color: active ? colors.primaryText : colors.textPrimary }]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.statusBanner, { backgroundColor: isHealthy ? colors.successBg : colors.warnBg, borderColor: isHealthy ? colors.successBorder : colors.warnBorder }]}>
        <Text style={[styles.statusTitle, { color: isHealthy ? colors.successText : colors.warnText }]}>{statusText}</Text>
        <Text style={[styles.statusSub, { color: colors.textSecondary }]}>API: {apiBase}</Text>
        <Text style={[styles.statusSub, { color: colors.textSecondary }]}>Live Queue (h1 / d1): Token #{queueState.current_token} | Ahead: {queueState.queue_ahead}</Text>
        {lastError ? <Text style={[styles.errorText, { color: colors.errorText }]}>Last error: {lastError}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Hospital Admin Queue Demo</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>Calls FastAPI queue endpoint (h1 / d1) with ADMIN RBAC passcode OPD2027.</Text>
        <Pressable disabled={syncing} onPress={handleAdvanceQueue} style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary }, syncing && styles.btnDisabled, pressed && styles.btnPressed]}>
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>{syncing ? 'Updating Queue...' : 'Call Next Token (Admin Demo)'}</Text>
        </Pressable>
        <Pressable disabled={syncing} onPress={() => { refreshTokens(); }} style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.surfaceMuted }, pressed && styles.btnPressed]}>
          <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>Refresh Tokens Now</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, content: { padding: 16, paddingBottom: 32, gap: 14 },
  heading: { fontSize: 26, fontWeight: '700' }, subheading: { fontSize: 14, marginTop: -8 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 }, name: { fontSize: 20, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  verifiedPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginTop: 10 },
  verifiedText: { fontSize: 12, fontWeight: '600' }, statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statBox: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center' }, statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 2 }, segmentRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '700' }, statusBanner: { borderRadius: 14, padding: 14, borderWidth: 1 },
  statusTitle: { fontSize: 14, fontWeight: '700' }, statusSub: { fontSize: 12, marginTop: 4 },
  errorText: { fontSize: 12, marginTop: 6, fontWeight: '500' }, sectionTitle: { fontSize: 16, fontWeight: '700' },
  primaryBtn: { marginTop: 14, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  secondaryBtn: { marginTop: 10, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { fontWeight: '700', fontSize: 14 }, secondaryBtnText: { fontWeight: '600', fontSize: 14 },
  btnDisabled: { opacity: 0.6 }, btnPressed: { opacity: 0.85 },
});