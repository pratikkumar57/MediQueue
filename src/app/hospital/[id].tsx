import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTokens } from '../../context/TokenContext';
import { HOSPITALS } from '../../data/hospitals';
import { colors, radius, spacing } from '../../theme/tokens';

export default function HospitalProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { bookToken } = useTokens() as {
    bookToken: (payload: { hospital: any; doctor: any }) => Promise<any>;
  };

  const hospital =
    (HOSPITALS as any[]).find((h) => String(h.id) === String(id)) ?? (HOSPITALS as any[])[0];

  const doctors: any[] = Array.isArray(hospital?.doctors) ? hospital.doctors : [];
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | number | undefined>(
    doctors[0]?.id
  );
  const [booking, setBooking] = useState(false);

  const selectedDoctor =
    doctors.find((d) => String(d.id) === String(selectedDoctorId)) ?? doctors[0];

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
        (selectedDoctor.queueLength ?? 0) * (selectedDoctor.avgMins ?? 5);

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

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color={colors.text ?? '#111827'} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {hospital?.name ?? 'Hospital'}
          </Text>
        </View>

        {hospital?.address ? <Text style={styles.subtitle}>{hospital.address}</Text> : null}

        <Text style={styles.sectionTitle}>Select Doctor</Text>
        {doctors.map((doc) => {
          const active = String(doc.id) === String(selectedDoctor?.id);
          const estWait = (doc.queueLength ?? 0) * (doc.avgMins ?? 5);
          return (
            <TouchableOpacity
              key={String(doc.id)}
              style={[styles.docCard, active && styles.docCardActive]}
              onPress={() => setSelectedDoctorId(doc.id)}
            >
              <View>
                <Text style={styles.docName}>{doc.name}</Text>
                <Text style={styles.docMeta}>
                  {doc.specialty ?? 'General OPD'} - ~{estWait} min wait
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
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Selected Doctor</Text>
          <Text style={styles.footerDoc}>{selectedDoctor?.name ?? 'None'}</Text>
        </View>
        <TouchableOpacity
          style={[styles.bookBtn, booking && styles.bookBtnDisabled]}
          onPress={handleBook}
          disabled={booking}
        >
          <Ionicons name="ticket-outline" size={18} color="#FFFFFF" />
          <Text style={styles.bookBtnText}>{booking ? 'Booking...' : 'Book Token'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background ?? '#FFFFFF' },
  content: { padding: spacing?.md ?? 16, paddingBottom: 100 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  backBtn: { padding: 8, borderRadius: radius?.md ?? 10, backgroundColor: '#F3F4F6' },
  title: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.text ?? '#111827' },
  subtitle: { fontSize: 13, color: '#6B7280', marginBottom: 16 },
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
