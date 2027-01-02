import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Platform, Share } from 'react-native';
import { colors, spacing, radius } from '../../theme/tokens';
import { useTokens } from '../../context/TokenContext';
import { notifyTurnApproaching } from '../../services/notifications';
import { useLanguage } from '../../context/LanguageContext';

function confirmAction(title: string, message: string, onConfirm: () => void) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Confirm', style: 'destructive', onPress: onConfirm },
  ]);
}

export default function TokensScreen() {
  const ctx = useTokens() as any;
  const tokens: any[] = Array.isArray(ctx?.tokens) ? ctx.tokens : [];
  const cancelToken = ctx?.cancelToken;
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const notifiedCodesRef = useRef<Set<string>>(new Set());
  const { t } = useLanguage();

  const visibleTokens = useMemo(
    () => tokens.filter((t, idx) => !hiddenIds.includes(String(t?.id ?? t?.code ?? idx))),
    [tokens, hiddenIds]
  );

  const servedIds = useMemo(
    () =>
      tokens
        .map((t, idx) => ({ id: String(t?.id ?? t?.code ?? idx), status: String(t?.status ?? '').toUpperCase() }))
        .filter((x) => x.status === 'SERVED' || x.status === 'CANCELLED')
        .map((x) => x.id),
    [tokens]
  );

  useEffect(() => {
    const waiting = visibleTokens.filter((t: any) => String(t?.status ?? '').toUpperCase() === 'WAITING');
    waiting.forEach((tok: any) => {
      const doctorKey = String(tok?.doctor_id ?? tok?.doctor?.id ?? '');
      const sameDoc = waiting.filter((x: any) => String(x?.doctor_id ?? x?.doctor?.id ?? '') === doctorKey);
      const pos = sameDoc.findIndex((x: any) => x === tok) + 1;
      const ahead = pos > 1 ? pos - 1 : 0;
      const code = String(tok?.code ?? tok?.token_code ?? tok?.id ?? '');
      const alertKey = `${code}:${ahead}`;
      if (code && ahead > 0 && ahead <= 3 && !notifiedCodesRef.current.has(alertKey)) {
        notifiedCodesRef.current.add(alertKey);
        notifyTurnApproaching(code, ahead).catch(() => {});
      }
    });
  }, [visibleTokens]);

  const handleClearServed = () => {
    if (servedIds.length === 0) return;
    confirmAction(
      'Clear Served Tokens',
      `Remove ${servedIds.length} completed/cancelled token(s) from this view?`,
      async () => {
        if (typeof ctx?.clearServedTokens === 'function') {
          await ctx.clearServedTokens();
        }
        setHiddenIds((prev) => Array.from(new Set([...prev, ...servedIds])));
      }
    );
  };

  const handleClearAll = () => {
    if (visibleTokens.length === 0) return;
    confirmAction(
      'Clear All Tokens',
      'This will remove all tokens (including any active WAITING token) from this view.',
      async () => {
        if (typeof ctx?.clearTokens === 'function') {
          await ctx.clearTokens();
        }
        const allIds = tokens.map((t, idx) => String(t?.id ?? t?.code ?? idx));
        setHiddenIds(Array.from(new Set([...hiddenIds, ...allIds])));
      }
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>My Tokens</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, servedIds.length === 0 && styles.actionBtnDisabled]}
            disabled={servedIds.length === 0}
            onPress={handleClearServed}
          >
            <Text style={styles.actionText}>{t.clearServed}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dangerBtn, visibleTokens.length === 0 && styles.actionBtnDisabled]}
            disabled={visibleTokens.length === 0}
            onPress={handleClearAll}
          >
            <Text style={styles.dangerText}>{t.clearAll}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={visibleTokens}
        keyExtractor={(item, index) => String(item?.id ?? item?.code ?? index)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No digital tokens yet</Text>
            <Text style={styles.emptySub}>Book a token from any hospital screen to track your queue.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const code = item?.code ?? item?.token_code ?? 'TOKEN';
          const status = String(item?.status ?? 'WAITING').toUpperCase();
          const hospitalName = item?.hospital_name ?? item?.hospital?.name ?? 'Hospital';
          const doctorName = item?.doctor_name ?? item?.doctor?.name ?? 'Doctor';
          const doctorKey = String(item?.doctor_id ?? item?.doctor?.id ?? '');
          const sameDoctorWaiting = visibleTokens.filter((t: any) => {
            const st = String(t?.status ?? '').toUpperCase();
            const dk = String(t?.doctor_id ?? t?.doctor?.id ?? '');
            return st === 'WAITING' && (!doctorKey || dk === doctorKey);
          });
          const queuePos = status === 'WAITING' ? sameDoctorWaiting.findIndex((t: any) => t === item) + 1 : 0;
          const tokensAhead = queuePos > 1 ? queuePos - 1 : 0;
          const rawWait = item?.estimated_wait_mins ?? item?.wait_mins;
          const waitMins = rawWait !== undefined && rawWait !== null ? rawWait : (status === 'WAITING' ? tokensAhead * 6 : null);
          const bookedAt = item?.booked_at ?? item?.created_at;

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.tokenCode}>{code}</Text>
                <Text style={styles.statusBadge}>{status}</Text>
              </View>
              <Text style={styles.metaText}>{hospitalName} ? {doctorName}</Text>
              <Text style={styles.subMeta}>
                Est. Wait: {waitMins !== undefined && waitMins !== null ? `~${waitMins} min` : '--'}
              </Text>
              <Text style={styles.subMeta}>
                Booked: {bookedAt ? String(bookedAt) : 'Recent'}
              </Text>
              {status === 'WAITING' ? (
                <Text style={styles.subMeta}>
                  Queue: #{queuePos || 1} ? {tokensAhead} ahead
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  style={styles.shareBtn}
                  onPress={() =>
                    Share.share({
                      message: `MediQueue Slip: ${code} (${status}) at ${hospitalName} with ${doctorName}. Est. Wait: ${waitMins !== null ? `~${waitMins} min` : '--'}`,
                    })
                  }
                >
                  <Text style={styles.shareText}>{t.shareSlip}</Text>
                </TouchableOpacity>
                {status === 'WAITING' && typeof cancelToken === 'function' ? (
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => cancelToken(item.id)}>
                    <Text style={styles.cancelText}>{t.cancelToken}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background ?? '#F8FAFC', padding: spacing.md ?? 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 },
  heading: { fontSize: 20, fontWeight: '700', color: colors.text ?? '#0F172A' },
  actionsRow: { flexDirection: 'row', gap: 8 },
  actionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm ?? 8, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  dangerBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm ?? 8, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  actionBtnDisabled: { opacity: 0.45 },
  actionText: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  dangerText: { fontSize: 12, fontWeight: '600', color: '#B91C1C' },
  listContent: { gap: 10, paddingBottom: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md ?? 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tokenCode: { fontSize: 16, fontWeight: '700', color: colors.text ?? '#0F172A' },
  statusBadge: { fontSize: 12, fontWeight: '700', color: colors.primary ?? '#2563EB' },
  metaText: { fontSize: 14, color: '#334155' },
  subMeta: { fontSize: 12, color: '#64748B' },
  shareBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  shareText: { fontSize: 12, fontWeight: '600', color: '#1D4ED8' },
  cancelBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#FFF1F2' },
  cancelText: { fontSize: 12, fontWeight: '600', color: '#BE123C' },
  emptyBox: { padding: 28, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center' },
});
