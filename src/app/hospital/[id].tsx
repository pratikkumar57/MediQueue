import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Image,
  Linking,
  Platform,
  ScrollView,
  TextInput,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HospitalMapCard } from '../../components/HospitalMapCard';

import { useTokens } from '../../context/TokenContext';
import { HOSPITALS } from '../../data/hospitals';
import { colors, radius, spacing } from '../../theme/tokens';
import { bookTokenWithIntake } from '../../services/api';

type Coords = { lat: number; lng: number };

function haversineKm(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export default function HospitalProfileScreen() {
  const { refreshTokens } = useTokens();
  useEffect(() => { setHydrated(true); }, []);
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [visitType, setVisitType] = useState<'NEW' | 'FOLLOW_UP'>('NEW');
  const [paymentMode, setPaymentMode] = useState<'CASH_COUNTER' | 'UPI_QR'>('CASH_COUNTER');
  const [paymentRef, setPaymentRef] = useState('');
  const [submittingIntake, setSubmittingIntake] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [hydrated, setHydrated] = useState(false);

  const { id, specialty } = useLocalSearchParams<{ id?: string; specialty?: string }>();
  const { bookToken } = useTokens() as {
    bookToken: (payload: { hospital: any; doctor: any }) => Promise<any>;
  };

  const hospital = useMemo(
    () =>
      (HOSPITALS as any[]).find((h) => String(h.id) === String(id)) ??
      (HOSPITALS as any[])[0],
    [id]
  );

  const doctors: any[] = Array.isArray(hospital?.doctors) ? hospital.doctors : [];

  const initialDoctorId = useMemo(() => {
    if (specialty) {
      const target = String(specialty).toLowerCase();
      const matched = doctors.find((d) =>
        String(d?.specialty ?? '').toLowerCase().includes(target)
      );
      if (matched) return matched.id;
    }
    return doctors[0]?.id;
  }, [doctors, specialty]);

  const [selectedDoctorId, setSelectedDoctorId] = useState<string | number | undefined>(
    initialDoctorId
  );
  const [booking, setBooking] = useState(false);
  const [userCoords, setUserCoords] = useState<Coords | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    setSelectedDoctorId(initialDoctorId);
  }, [initialDoctorId]);

  useEffect(() => {
    let active = true;

    const loadLocation = async () => {
      try {
        if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!active) return;
              setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
              setGpsStatus('ready');
            },
            () => {
              if (active) setGpsStatus('fallback');
            },
            { timeout: 6000 }
          );
          return;
        }

        const Location = await import('expo-location');
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (active) setGpsStatus('fallback');
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) return;
        setUserCoords({
          lat: current.coords.latitude,
          lng: current.coords.longitude,
        });
        setGpsStatus('ready');
      } catch {
        if (active) setGpsStatus('fallback');
      }
    };

    loadLocation();
    return () => {
      active = false;
    };
  }, []);

  const selectedDoctor =
    doctors.find((d) => String(d.id) === String(selectedDoctorId)) ?? doctors[0];

  const hospitalCoords: Coords | null = hospital?.coordinates
    ? {
        lat: Number(hospital.coordinates.lat),
        lng: Number(hospital.coordinates.lng),
      }
    : null;

  const distanceKm = useMemo(() => {
    if (!userCoords || !hospitalCoords) return null;
    return haversineKm(userCoords, hospitalCoords);
  }, [userCoords, hospitalCoords]);

  const driveMins = distanceKm !== null ? Math.max(2, Math.round((distanceKm / 28) * 60)) : null;

  const handleOpenRoute = async () => {
    if (!hospitalCoords) {
      Alert.alert('Coordinates Missing', 'Hospital location coordinates are unavailable.');
      return;
    }

    const dest = `${hospitalCoords.lat},${hospitalCoords.lng}`;
    const originParam = userCoords ? `&origin=${userCoords.lat},${userCoords.lng}` : '';
    const webUrl = `https://www.google.com/maps/dir/?api=1${originParam}&destination=${dest}&travelmode=driving`;

    try {
      if (Platform.OS === 'web') {
        window.open(webUrl, '_blank', 'noopener,noreferrer');
        return;
      }

      const nativeUrl =
        Platform.OS === 'ios'
          ? `http://maps.apple.com/?daddr=${dest}&dirflg=d`
          : `google.navigation:q=${dest}&mode=d`;

      const supported = await Linking.canOpenURL(nativeUrl);
      await Linking.openURL(supported ? nativeUrl : webUrl);
    } catch {
      Alert.alert('Route Error', 'Unable to launch maps application.');
    }
  };

  
  const handleBookWithIntake = async (doctorId: string) => {
    const trimmedName = patientName.trim();
    if (!trimmedName) return;
    if (paymentMode === 'UPI_QR' && !paymentRef.trim()) return;
    try {
      setSubmittingIntake(true);
      const parsedAge = age.trim() ? Number.parseInt(age.trim(), 10) : undefined;
      await bookTokenWithIntake({
        hospitalId: String(id),
        doctorId,
        patientName: trimmedName,
        phone: phone.trim() || undefined,
        age: Number.isFinite(parsedAge) ? parsedAge : undefined,
        gender: gender.trim() || undefined,
        chiefComplaint: chiefComplaint.trim() || undefined,
        visitType,
        paymentMode,
        paymentRef: paymentMode === 'UPI_QR' ? paymentRef.trim() : undefined,
      });
      if (typeof refreshTokens === 'function') await refreshTokens();
      setPaymentRef('');
      router.push('/(tabs)/tokens');
    } finally {
      setSubmittingIntake(false);
    }
  };

  const handleBook = async () => {
    if (!hospital || !selectedDoctor) {
      Alert.alert('Missing Selection', 'Please select a doctor before booking.');
      return;
    }

    try {
      setBooking(true);
      const created = await bookToken({ hospital, doctor: selectedDoctor });
      const code = created?.code ?? created?.token_code ?? 'assigned';
      const waitMins =
        created?.estimatedWaitMins ??
        created?.estimated_wait_mins ??
        (selectedDoctor.queueAhead ?? selectedDoctor.queueLength ?? 0) *
          (selectedDoctor.avgMins ?? 6);

      Alert.alert(
        'Digital Token Confirmed',
        `Token ${code} booked with ${selectedDoctor.name}. Est. AI wait: ~${waitMins} mins.`,
        [
          { text: 'View My Tokens', onPress: () => router.push('/(tabs)/tokens') },
          { text: 'Done', style: 'cancel' },
        ]
      );
    } catch (error) {
      Alert.alert(
        'Booking Failed',
        error instanceof Error ? error.message : 'Unable to reach server. Check API & CORS.'
      );
    } finally {
      setBooking(false);
    }
  };

  const MapCardAny = HospitalMapCard as any;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}>
            <Ionicons name="arrow-back" size={20} color={colors.text ?? '#111827'} />
          </TouchableOpacity>
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {hospital?.name ?? 'Hospital'}
            </Text>
            <Text style={styles.badgeText}>{hospital?.type ?? 'Private'}</Text>
          </View>
        </View>

        {hospital?.address ? (
          <Text style={styles.subtitle}>
            {hospital.area ? `${hospital.area} • ` : ''}
            {hospital.address}
          </Text>
        ) : null}

        <View style={styles.mapSection}>
          <MapCardAny
            hospital={hospital}
            latitude={hospitalCoords?.lat}
            longitude={hospitalCoords?.lng}
            userCoords={userCoords}
          />
          <View style={styles.routeBar}>
            <View style={styles.routeInfo}>
              <Ionicons name="navigate-outline" size={18} color={colors.primary ?? '#0F766E'} />
              <Text style={styles.routeText}>
                {distanceKm !== null
                  ? `${distanceKm.toFixed(1)} km away • ~${driveMins} min drive`
                  : gpsStatus === 'loading'
                    ? 'Fetching live GPS location...'
                    : 'GPS permission off — route uses hospital pin'}
              </Text>
            </View>
            <TouchableOpacity style={styles.routeBtn} onPress={handleOpenRoute}>
              <Ionicons name="map-outline" size={16} color="#FFFFFF" />
              <Text style={styles.routeBtnText}>Route</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Select Doctor</Text>
        {doctors.map((doc) => {
          const active = String(doc.id) === String(selectedDoctor?.id);
          const queueCount = doc.queueAhead ?? doc.queueLength ?? 0;
          const estWait = queueCount * (doc.avgMins ?? 6);
          return (
            <TouchableOpacity
              key={String(doc.id)}
              style={[styles.docCard, active && styles.docCardActive]}
              onPress={() => setSelectedDoctorId(doc.id)}
            >
              <View style={styles.docInfo}>
                <Text style={styles.docName}>{doc.name}</Text>
                <Text style={styles.docMeta}>
                  {doc.specialty ?? 'General OPD'} • {doc.room ?? 'OPD'} • ~{estWait} min wait
                </Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={active ? (colors.primary ?? '#0F766E') : '#9CA3AF'}
              />
            </TouchableOpacity>
          );
        })}
      
      <View style={{ gap: 8, marginTop: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB' }}>
        <Text style={{ fontWeight: '600', color: colors.text }}>Patient Intake & Payment</Text>
        <TextInput value={phone} onChangeText={setPhone} placeholder='Phone number' placeholderTextColor='#9CA3AF' keyboardType='phone-pad' style={{ borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.text }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={age} onChangeText={setAge} placeholder='Age' placeholderTextColor='#9CA3AF' keyboardType='numeric' style={{ flex: 1, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.text }} />
          <TextInput value={gender} onChangeText={setGender} placeholder='Gender (M/F/Other)' placeholderTextColor='#9CA3AF' style={{ flex: 1, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.text }} />
        </View>
        <TextInput value={chiefComplaint} onChangeText={setChiefComplaint} placeholder='Problem / chief complaint' placeholderTextColor='#9CA3AF' style={{ borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.text }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => setVisitType('NEW')} style={{ flex: 1, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: visitType === 'NEW' ? colors.primary : '#D1D5DB' }}><Text style={{ textAlign: 'center', color: colors.text }}>New Visit</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setVisitType('FOLLOW_UP')} style={{ flex: 1, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: visitType === 'FOLLOW_UP' ? colors.primary : '#D1D5DB' }}><Text style={{ textAlign: 'center', color: colors.text }}>Follow-up</Text></TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => setPaymentMode('CASH_COUNTER')} style={{ flex: 1, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: paymentMode === 'CASH_COUNTER' ? colors.primary : '#D1D5DB' }}><Text style={{ textAlign: 'center', color: colors.text }}>Pay at Counter</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setPaymentMode('UPI_QR')} style={{ flex: 1, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: paymentMode === 'UPI_QR' ? colors.primary : '#D1D5DB' }}><Text style={{ textAlign: 'center', color: colors.text }}>UPI / QR Pay</Text></TouchableOpacity>
        </View>
        {paymentMode === 'UPI_QR' && (hospital?.upi_id || hospital?.qr_image_url) ? (
          <View style={{ backgroundColor: '#F8FAFC', borderColor: '#CBD5E1', borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, alignItems: 'center', gap: 8 }}>
            {hospital?.qr_image_url ? (
              <Image
                source={{ uri: String(hospital.qr_image_url) }}
                style={{ width: 160, height: 160, borderRadius: 8, backgroundColor: '#FFFFFF' }}
                resizeMode="contain"
              />
            ) : null}
            {hospital?.upi_id ? (
              <TouchableOpacity
                onPress={async () => {
                  const upi = String(hospital.upi_id);
                  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                    await navigator.clipboard.writeText(upi);
                    Alert.alert('Copied', `UPI ID copied: ${upi}`);
                  } else {
                    Alert.alert('UPI ID', upi);
                  }
                }}
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.primary, backgroundColor: '#EFF6FF' }}
              >
                <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>
                  UPI: {hospital.upi_id} (Tap to copy)
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
        <View style={{ display: 'none' }}>
        </View>
        {paymentMode === 'UPI_QR' ? (
          <TextInput value={paymentRef} onChangeText={setPaymentRef} placeholder='Enter UPI UTR / Transaction Ref (required)' placeholderTextColor='#9CA3AF' autoCapitalize='characters' style={{ borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: colors.text }} />
        ) : null}
      </View>
    </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Selected Doctor</Text>
          <Text style={styles.footerDoc}>{selectedDoctor?.name ?? 'None'}</Text>
        </View>
        {bookingError ? (
          <View style={{ backgroundColor: '#FEE2E2', borderColor: '#EF4444', borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 10 }}>
            <Text style={{ color: '#991B1B', fontSize: 13 }}>{bookingError}</Text>
          </View>
        ) : null}
        <TouchableOpacity
          style={[styles.bookBtn, booking && styles.bookBtnDisabled]}
          onPress={() => {
            setBookingError('');
            if (!selectedDoctor) {
              setBookingError('Please select a doctor before booking.');
              return;
            }
            handleBookWithIntake(selectedDoctor.id);
          }}
          disabled={booking || submittingIntake}
        >
          <Ionicons name="ticket-outline" size={18} color="#FFFFFF" />
          <Text style={styles.bookBtnText}>{(booking || submittingIntake) ? 'Booking...' : 'Book Token'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background ?? '#FFFFFF' },
  content: { padding: spacing?.md ?? 16, paddingBottom: 108 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  backBtn: { padding: 8, borderRadius: radius?.md ?? 10, backgroundColor: '#F3F4F6' },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 19, fontWeight: '700', color: colors.text ?? '#111827' },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  subtitle: { fontSize: 13, color: '#6B7280', marginBottom: 14 },
  mapSection: {
    borderRadius: radius?.md ?? 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    backgroundColor: '#F9FAFB',
    marginBottom: 18,
  },
  routeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  routeInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  routeText: { flex: 1, fontSize: 12, color: '#374151', fontWeight: '500' },
  routeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary ?? '#0F766E',
  },
  routeBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#111827' },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: radius?.md ?? 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  docCardActive: { borderColor: colors.primary ?? '#0F766E', backgroundColor: '#F0FDFA' },
  docInfo: { flex: 1, paddingRight: 10 },
  docName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  docMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  footerLabel: { fontSize: 11, color: '#6B7280' },
  footerDoc: { fontSize: 14, fontWeight: '600', color: '#111827' },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius?.md ?? 12,
    backgroundColor: colors.primary ?? '#0F766E',
  },
  bookBtnDisabled: { opacity: 0.6 },
  bookBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
});
