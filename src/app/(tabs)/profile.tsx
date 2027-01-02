import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTokens } from '../../context/TokenContext';
import { useTheme } from '../../context/ThemeContext';
import { bookWalkInToken, callNextTokenApi, fetchTokens, loginHospitalStaff, updateHospitalPaymentConfig, verifyTokenPayment } from '../../services/api';
import { router } from 'expo-router';
import { notifyPaymentStatus } from '../../services/notifications';
import { useLanguage } from '../../context/LanguageContext';

const THEME_OPTIONS = [
  { key: 'light' as const, label: 'Light' },
  { key: 'dark' as const, label: 'Dark' },
  { key: 'system' as const, label: 'System' },
];

function notify(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export default function ProfileScreen() {
  const {
    stats,
    queueState,
    loading,
    syncing,
    checkHealth,
    refreshTokens,
    advanceQueue,
  } = useTokens();
  const { colors, themeMode, setTheme } = useTheme();

  const [actionStatus, setActionStatus] = useState<{ text: string; isError: boolean } | null>(null);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [addingWalkIn, setAddingWalkIn] = useState(false);
  const [staffId, setStaffId] = useState('opd-admin');
  const [staffPasscode, setStaffPasscode] = useState('');
  const [hospitalId, setHospitalId] = useState('h1');
  const [doctorId, setDoctorId] = useState('d1');
  const [signingIn, setSigningIn] = useState(false);
  const [staffSession, setStaffSession] = useState<{ access_token: string; subject: string; hospital_id: string; doctor_id: string } | null>(null);
  const [upiId, setUpiId] = useState('');
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [feeInr, setFeeInr] = useState('300');
  const [savingPayConfig, setSavingPayConfig] = useState(false);
  const [staffTokens, setStaffTokens] = useState<any[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [busyTokenId, setBusyTokenId] = useState<string | null>(null);
  const [callingNext, setCallingNext] = useState(false);
  const { lang: appLang, toggleLang, t } = useLanguage();

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const handleAdvanceQueue = async () => {
    try {
      setActionStatus(null);
      const updated = await advanceQueue('h1', 'd1', 'OPD2027');
      const currentToken = updated?.current_token ?? queueState.current_token;
      const ahead = updated?.queue_ahead ?? queueState.queue_ahead;
      const msg = `Current Token: ${currentToken} | Ahead: ${ahead}`;
      setActionStatus({ text: `Queue updated — ${msg}`, isError: false });
      notify('Queue Updated', msg);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not advance queue';
      setActionStatus({ text: msg, isError: true });
      notify('Admin Action Failed', msg);
    }
  };

  
  
  
  const handleSavePaymentConfig = async () => {
    if (!staffSession?.access_token) {
      setActionStatus({ text: 'Sign in as Hospital/Doctor first.', isError: true });
      return;
    }
    try {
      setSavingPayConfig(true);
      setActionStatus(null);
      const parsedFee = Math.max(0, Number.parseInt(feeInr || '0', 10) || 0);
      const modes = upiId.trim() || qrImageUrl.trim() ? ['UPI_QR', 'CASH_COUNTER'] : ['CASH_COUNTER'];
      await updateHospitalPaymentConfig({
        accessToken: staffSession.access_token,
        hospitalId: staffSession.hospital_id || hospitalId,
        upiId: upiId.trim() || null,
        qrImageUrl: qrImageUrl.trim() || null,
        paymentModes: modes,
        consultationFeeInr: parsedFee,
      });
      setActionStatus({ text: `Payment config saved (${modes.join(', ')} ? ?${parsedFee}).`, isError: false });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to save payment config';
      setActionStatus({ text: msg, isError: true });
      notify('Payment Config Failed', msg);
    } finally {
      setSavingPayConfig(false);
    }
  };

  const handleStaffLogin = async () => {
    if (!staffPasscode.trim()) {
      setActionStatus({ text: 'Enter hospital/doctor passcode.', isError: true });
      return;
    }
    try {
      setSigningIn(true);
      setActionStatus(null);
      const auth = await loginHospitalStaff({
        identifier: staffId,
        passcode: staffPasscode.trim(),
        hospitalId,
        doctorId,
      });
      setStaffSession(auth);
      setStaffPasscode('');
      setActionStatus({ text: `Signed in as ${auth.subject} (${auth.hospital_id}/${auth.doctor_id}).`, isError: false });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Login failed';
      setActionStatus({ text: msg, isError: true });
      notify('Staff Login Failed', msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleAddWalkIn = async () => {
    const trimmedName = walkInName.trim();
    if (!trimmedName) {
      setActionStatus({ text: 'Enter walk-in patient name.', isError: true });
      return;
    }
    try {
      setAddingWalkIn(true);
      setActionStatus(null);
      if (!staffSession?.access_token) {
        throw new Error('Sign in as Hospital/Doctor first.');
      }
      const created = await bookWalkInToken({
        accessToken: staffSession.access_token,
        hospitalId: staffSession.hospital_id || hospitalId,
        doctorId: staffSession.doctor_id || doctorId,
        patientName: trimmedName,
        phone: walkInPhone.trim() || undefined,
      });
      setWalkInName('');
      setWalkInPhone('');
      await refreshTokens();
      const tok = created?.token_number ?? created?.token ?? '';
      setActionStatus({
        text: tok ? `Walk-in token #${tok} added for ${trimmedName}.` : `Walk-in token added for ${trimmedName}.`,
        isError: false,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Walk-in failed';
      setActionStatus({ text: msg, isError: true });
      notify('Walk-in Failed', msg);
    } finally {
      setAddingWalkIn(false);
    }
  };

  const handleRefreshTokens = async () => {
    try {
      setActionStatus(null);
      await refreshTokens();
      setActionStatus({ text: 'Tokens & live queue synced.', isError: false });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Refresh failed';
      setActionStatus({ text: msg, isError: true });
      notify('Refresh Failed', msg);
    }
  };

  const loadStaffQueue = async () => {
    setLoadingQueue(true);
    try {
      const list = await fetchTokens();
      const targetHospital = staffSession?.hospital_id || hospitalId;
      const filtered = Array.isArray(list)
        ? list.filter((t: any) => !targetHospital || String(t?.hospital_id ?? t?.hospitalId ?? targetHospital) === String(targetHospital))
        : [];
      setStaffTokens(filtered);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to load queue';
      setActionStatus({ text: msg, isError: true });
    } finally {
      setLoadingQueue(false);
    }
  };

  const handleVerifyPayment = async (token: any, status: 'VERIFIED' | 'REJECTED') => {
    if (!staffSession?.access_token) {
      setActionStatus({ text: 'Sign in as Hospital/Doctor first.', isError: true });
      return;
    }
    const tokenId = String(token?.id ?? '');
    if (!tokenId) return;
    setBusyTokenId(tokenId);
    setActionStatus(null);
    try {
      await verifyTokenPayment({
        accessToken: staffSession.access_token,
        tokenId,
      });
      setActionStatus({ text: `Token ${token?.code ?? tokenId} marked ${status}.`, isError: false });
      notifyPaymentStatus(String(token?.code ?? tokenId), status).catch(() => {});
      await loadStaffQueue();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Payment verification failed';
      setActionStatus({ text: msg, isError: true });
    } finally {
      setBusyTokenId(null);
    }
  };

  const handleCallNextPatient = async () => {
    if (!staffSession?.access_token) {
      setActionStatus({ text: 'Sign in as Hospital/Doctor first.', isError: true });
      return;
    }
    const targetHospital = staffSession.hospital_id || hospitalId;
    const targetDoctor = staffSession.doctor_id || doctorId;
    setCallingNext(true);
    setActionStatus(null);
    try {
      const res: any = await callNextTokenApi(targetHospital, targetDoctor);
      const nextCode = res?.current_token?.code ?? res?.token?.code ?? 'advanced';
      setActionStatus({ text: `Queue updated (${nextCode}).`, isError: false });
      await loadStaffQueue();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to call next patient';
      setActionStatus({ text: msg, isError: true });
    } finally {
      setCallingNext(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading || syncing}
          onRefresh={() => {
            void handleRefreshTokens();
          }}
        />
      }
    >
      <Text style={[styles.heading, { color: colors.textPrimary }]}>Profile</Text>
      <Text style={[styles.subheading, { color: colors.textSecondary }]}>
        Patient account, appearance &amp; OPD desk controls
      </Text>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.name, { color: colors.textPrimary }]}>Pratik Kumar</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Roorkee, Uttarakhand - Guest Patient ID
        </Text>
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
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Saved locally across restarts (Active: {themeMode})
        </Text>
        <View style={styles.segmentRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setTheme(opt.key)}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceMuted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? colors.primaryText : colors.textPrimary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Hospital Admin Queue Demo
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Calls queue endpoint (h1 / d1) with ADMIN RBAC passcode OPD2027.
        </Text>
        <Pressable
          disabled={syncing}
          onPress={() => {
            void handleAdvanceQueue();
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: colors.primary },
            syncing && styles.btnDisabled,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            {syncing ? 'Updating Queue...' : 'Call Next Token (Admin Demo)'}
          </Text>
        </Pressable>
        <Pressable
          disabled={syncing}
          onPress={() => {
            void handleRefreshTokens();
          }}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { backgroundColor: colors.surfaceMuted },
            syncing && styles.btnDisabled,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
            {syncing ? 'Refreshing...' : 'Refresh Tokens Now'}
          </Text>
        </Pressable>
        {actionStatus ? (
          <Text
            style={[
              styles.actionFeedback,
              { color: actionStatus.isError ? colors.errorText : colors.successText },
            ]}
          >
            {actionStatus.text}
          </Text>
        ) : null}
      </View>
    
      <View style={{ marginTop: 14, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontWeight: '700', color: '#0F172A', fontSize: 13 }}>
          {appLang === 'en' ? 'Language: English' : 'भाषा: हिंदी'}
        </Text>
        <Pressable
          onPress={toggleLang}
          style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' }}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D4ED8' }}>
            {appLang === 'en' ? 'हिंदी में देखें' : 'Switch to English'}
          </Text>
        </Pressable>
      </View>

      {staffSession ? (() => {
        const total = staffTokens.length;
        const served = staffTokens.filter((t: any) => String(t?.status ?? '').toUpperCase() === 'SERVED').length;
        const pendingUpi = staffTokens.filter((t: any) => {
          const ps = String(t?.payment_status ?? t?.paymentStatus ?? '').toUpperCase();
          return ps === 'PENDING' || ps === 'SUBMITTED';
        }).length;
        const waiting = staffTokens.filter((t: any) => String(t?.status ?? '').toUpperCase() === 'WAITING').length;
        const avgWait = waiting > 0 ? Math.round((waiting * 6) / 2) : 0;

        return (
          <View style={{ marginTop: 14, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', gap: 10 }}>
            <Text style={{ fontWeight: '700', color: '#0F172A', fontSize: 14 }}>
              {appLang === 'en' ? "Today's Hospital Analytics" : 'आज का हॉस्पिटल एनालिटिक्स'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flex: 1, minWidth: '45%', padding: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11, color: '#64748B' }}>{appLang === 'en' ? 'Total Tokens' : 'कुल टोकन'}</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>{total}</Text>
              </View>
              <View style={{ flex: 1, minWidth: '45%', padding: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11, color: '#64748B' }}>{appLang === 'en' ? 'Served' : 'पूर्ण'}</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#16A34A' }}>{served}</Text>
              </View>
              <View style={{ flex: 1, minWidth: '45%', padding: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11, color: '#64748B' }}>{appLang === 'en' ? 'Pending UPI' : '??????? UPI'}</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#D97706' }}>{pendingUpi}</Text>
              </View>
              <View style={{ flex: 1, minWidth: '45%', padding: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11, color: '#64748B' }}>{appLang === 'en' ? 'Avg Wait' : 'औसत प्रतीक्षा'}</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#2563EB' }}>~{avgWait} min</Text>
              </View>
            </View>
          </View>
        );
      })() : null}

      {staffSession ? (
        <View style={{ marginTop: 16, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: 15 }]}>Staff Queue & UPI Verification</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={loadStaffQueue}
                disabled={loadingQueue}
                style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#0F172A' }}>{loadingQueue ? 'Loading...' : 'Refresh'}</Text>
              </Pressable>
              <Pressable
                onPress={handleCallNextPatient}
                disabled={callingNext}
                style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.primary }}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#FFFFFF' }}>{callingNext ? 'Calling...' : 'Next Patient'}</Text>
              </Pressable>
            </View>
          </View>
          {staffTokens.length === 0 ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>Tap Refresh to load hospital tokens for verification.</Text>
          ) : (
            staffTokens.slice(0, 8).map((tok: any, idx: number) => {
              const id = String(tok?.id ?? idx);
              const payStatus = String(tok?.payment_status ?? tok?.paymentStatus ?? 'PENDING').toUpperCase();
              const ref = tok?.payment_ref ?? tok?.paymentRef ?? 'No UTR';
              return (
                <View key={id} style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#F1F5F9', backgroundColor: '#F8FAFC', gap: 6 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A', fontSize: 13 }}>
                    {tok?.code ?? id} ? {String(tok?.status ?? 'WAITING').toUpperCase()} ? Pay: {payStatus}
                  </Text>
                  <Text style={{ color: '#475569', fontSize: 12 }}>
                    {tok?.patient_name ?? 'Patient'} ? Ref: {ref}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable
                      disabled={busyTokenId === id}
                      onPress={() => handleVerifyPayment(tok, 'VERIFIED')}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#16A34A' }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>{t.verifyUpi}</Text>
                    </Pressable>
                    <Pressable
                      disabled={busyTokenId === id}
                      onPress={() => handleVerifyPayment(tok, 'REJECTED')}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#DC2626' }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>{t.reject}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : null}

      <Pressable
        onPress={() => router.push('/prescriptions')}
        style={{ marginTop: 16, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' }}
      >
        <Text style={{ fontWeight: '700', color: '#1D4ED8', fontSize: 14 }}>{t.prescriptionVault}</Text>
        <Text style={{ color: '#1E40AF', fontSize: 12, marginTop: 2 }}>{t.prescriptionVaultSub}</Text>
      </Pressable>

      <View style={{ marginTop: 18, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', gap: 4 }}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: 15 }]}>{t.aboutTitle}</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>Built by Pratik Kumar · MediQueue v1.0</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>OPD token management, walk-in integration, and UPI/QR payment workflows.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  heading: { fontSize: 26, fontWeight: '700' },
  subheading: { fontSize: 14, marginTop: -8 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  name: { fontSize: 20, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  verifiedPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 10,
  },
  verifiedText: { fontSize: 12, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statBox: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 2 },
  segmentRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  primaryBtn: { marginTop: 14, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  secondaryBtn: { marginTop: 10, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  primaryBtnText: { fontWeight: '700', fontSize: 14 },
  secondaryBtnText: { fontWeight: '600', fontSize: 14 },
  actionFeedback: { fontSize: 12, marginTop: 10, fontWeight: '600', textAlign: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnPressed: { opacity: 0.85 },
});
