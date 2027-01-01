import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  HOSPITALS,
  HOSPITAL_TYPES,
  SPECIALTY_FILTERS,
  STATES,
} from '../../data/hospitals';
import { colors, radius, spacing } from '../../theme/tokens';

const SPECIALTY_ALIASES: Record<string, string[]> = {
  Eye: ['eye', 'ophthalmology', 'vision', 'retina', 'cataract'],
  Skin: ['skin', 'dermatology', 'derma', 'rash', 'allergy'],
  Bone: ['bone', 'ortho', 'orthopedics', 'joint', 'fracture'],
  Heart: ['heart', 'cardiology', 'cardiac', 'bp'],
  Neurology: ['neurology', 'brain', 'nerve', 'migraine'],
  ENT: ['ent', 'ear', 'nose', 'throat', 'sinus'],
  Dental: ['dental', 'tooth', 'teeth', 'gum'],
  Pediatrics: ['pediatrics', 'child', 'kids', 'infant'],
  Gynecology: ['gynecology', 'women', 'maternity', 'pregnancy'],
  Oncology: ['oncology', 'cancer', 'tumor'],
  'General Medicine': ['general medicine', 'general opd', 'fever', 'physician'],
};

type Coords = { latitude: number; longitude: number };

function extractHospitalCoords(hospital: any): Coords | null {
  const lat = Number(hospital?.latitude ?? hospital?.lat ?? hospital?.coords?.latitude);
  const lng = Number(hospital?.longitude ?? hospital?.lng ?? hospital?.coords?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { latitude: lat, longitude: lng };
}

function getDistanceKm(from: Coords, to: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.latitude)) *
      Math.cos(toRad(to.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function matchesSpecialty(hospital: any, selectedSpecialty: string): boolean {
  if (selectedSpecialty === 'All') return true;
  const aliases = SPECIALTY_ALIASES[selectedSpecialty] ?? [selectedSpecialty.toLowerCase()];
  const hospitalSpecialties: string[] = Array.isArray(hospital?.specialties)
    ? hospital.specialties
    : [];
  const hospitalDepartments: string[] = Array.isArray(hospital?.departments)
    ? hospital.departments
    : [];
  const doctorSpecialties: string[] = Array.isArray(hospital?.doctors)
    ? hospital.doctors.map((d: any) => String(d?.specialty ?? ''))
    : [];

  const combined = [...hospitalSpecialties, ...hospitalDepartments, ...doctorSpecialties].map(
    (item) => item.toLowerCase()
  );

  return combined.some((entry) => aliases.some((alias) => entry.includes(alias)));
}

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedState, setSelectedState] = useState<string>('All');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [userCoords, setUserCoords] = useState<Coords | null>(null);
  const [sortByNearest, setSortByNearest] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted' || !active) return;

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) return;

        setUserCoords({
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        });
      } catch {
        // Fallback silently to default hospital order on web/denied GPS.
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const filteredHospitals = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matches = (HOSPITALS as any[])
      .filter((hospital) => {
        const typeMatch =
          selectedType === 'All' ||
          String(hospital?.type ?? 'Private').toLowerCase() === selectedType.toLowerCase();

        const stateMatch =
          selectedState === 'All' ||
          String(hospital?.state ?? '').toLowerCase() === selectedState.toLowerCase();

        const specialtyMatch = matchesSpecialty(hospital, selectedSpecialty);

        if (!typeMatch || !stateMatch || !specialtyMatch) return false;
        if (!q) return true;

        const haystack = [
          hospital?.name,
          hospital?.area,
          hospital?.city,
          hospital?.state,
          hospital?.address,
          hospital?.type,
          ...(hospital?.specialties ?? []),
          ...(hospital?.departments ?? []),
          ...((hospital?.doctors ?? []).flatMap((d: any) => [d?.name, d?.specialty])),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return haystack.includes(q);
      })
      .map((hospital) => {
        const coords = extractHospitalCoords(hospital);
        const distanceKm =
          userCoords && coords ? getDistanceKm(userCoords, coords) : null;
        return { hospital, distanceKm };
      });

    if (sortByNearest && userCoords) {
      matches.sort((a, b) => {
        const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return String(a.hospital?.name ?? '').localeCompare(String(b.hospital?.name ?? ''));
      });
    }

    return matches;
  }, [query, selectedType, selectedState, selectedSpecialty, userCoords, sortByNearest]);

  const clearFilters = () => {
    setQuery('');
    setSelectedType('All');
    setSelectedState('All');
    setSelectedSpecialty('All');
    setSortByNearest(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.heading}>Find Hospitals</Text>
            <Text style={styles.subheading}>Search by area, Govt/Private, or specialist</Text>
          </View>
          {(query ||
            selectedType !== 'All' ||
            selectedState !== 'All' ||
            selectedSpecialty !== 'All' ||
            !sortByNearest) ? (
            <TouchableOpacity style={styles.resetBtn} onPress={clearFilters}>
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#6B7280" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Area, city, hospital, or doctor (e.g. Tajganj, Eye)..."
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {query ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.filterLabel}>Hospital Type</Text>
        <View style={styles.rowWrap}>
          {HOSPITAL_TYPES.map((type) => {
            const active = selectedType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedType(type)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{type}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.filterLabel}>State</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
          {STATES.map((stateName) => {
            const active = selectedState === stateName;
            return (
              <TouchableOpacity
                key={stateName}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedState(stateName)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{stateName}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.filterLabel}>Speciality / Problem</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
          {SPECIALTY_FILTERS.map((spec) => {
            const active = selectedSpecialty === spec;
            return (
              <TouchableOpacity
                key={spec}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedSpecialty(spec)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{spec}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.metaBar}>
          <Text style={styles.resultCount}>
            {filteredHospitals.length}{' '}
            {filteredHospitals.length === 1 ? 'hospital' : 'hospitals'} found
          </Text>
          {userCoords ? (
            <TouchableOpacity
              style={[styles.sortChip, sortByNearest && styles.sortChipActive]}
              onPress={() => setSortByNearest((prev) => !prev)}
            >
              <Ionicons
                name="navigate-outline"
                size={13}
                color={sortByNearest ? '#FFFFFF' : '#374151'}
              />
              <Text style={[styles.sortChipText, sortByNearest && styles.sortChipTextActive]}>
                Nearest First
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {filteredHospitals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="medkit-outline" size={28} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No matching hospitals</Text>
            <Text style={styles.emptySub}>Try clearing a specialty or switching Govt/Private.</Text>
          </View>
        ) : (
          filteredHospitals.map(({ hospital, distanceKm }) => (
            <TouchableOpacity
              key={String(hospital.id)}
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: '/hospital/[id]',
                  params: {
                    id: String(hospital.id),
                    specialty: selectedSpecialty !== 'All' ? selectedSpecialty : undefined,
                  },
                })
              }
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {hospital.name}
                </Text>
                <View style={styles.badgeGroup}>
                  {distanceKm !== null ? (
                    <View style={styles.distanceBadge}>
                      <Text style={styles.distanceText}>{distanceKm.toFixed(1)} km</Text>
                    </View>
                  ) : null}
                  <View
                    style={[
                      styles.badge,
                      hospital.type === 'Govt' ? styles.badgeGovt : styles.badgePrivate,
                    ]}
                  >
                    <Text style={styles.badgeText}>{hospital.type ?? 'Private'}</Text>
                  </View>
                </View>
              </View>

              <Text style={styles.cardMeta}>
                {hospital.area ? `${hospital.area}, ` : ''}
                {hospital.city}, {hospital.state}
              </Text>

              <View style={styles.specRow}>
                {(hospital.specialties ?? []).slice(0, 4).map((spec: string) => (
                  <View key={spec} style={styles.specTag}>
                    <Text style={styles.specTagText}>{spec}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.waitText}>
                  Queue: {hospital.currentQueue ?? 0} • Est. ~{hospital.aiWaitMinutes ?? 15} min
                </Text>
                <Text style={styles.linkText}>View & Book →</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background ?? '#FFFFFF' },
  content: { padding: spacing?.md ?? 16, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heading: { fontSize: 22, fontWeight: '700', color: colors.text ?? '#111827' },
  subheading: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  resetText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius?.md ?? 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#111827' },
  filterLabel: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginBottom: 6 },
  rowWrap: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  hScroll: { marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: colors.primary ?? '#0F766E',
    borderColor: colors.primary ?? '#0F766E',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#FFFFFF' },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultCount: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  sortChipActive: {
    backgroundColor: colors.primary ?? '#0F766E',
    borderColor: colors.primary ?? '#0F766E',
  },
  sortChipText: { fontSize: 11, fontWeight: '600', color: '#374151' },
  sortChipTextActive: { color: '#FFFFFF' },
  emptyCard: {
    alignItems: 'center',
    padding: 28,
    borderRadius: radius?.md ?? 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  emptySub: { fontSize: 12, color: '#6B7280', textAlign: 'center' },
  card: {
    padding: 14,
    borderRadius: radius?.md ?? 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  distanceBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#EEF2FF',
  },
  distanceText: { fontSize: 11, fontWeight: '700', color: '#3730A3' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeGovt: { backgroundColor: '#FEF3C7' },
  badgePrivate: { backgroundColor: '#CCFBF1' },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#111827' },
  cardMeta: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  specRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  specTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  specTagText: { fontSize: 11, color: '#374151', fontWeight: '500' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  waitText: { fontSize: 12, color: '#4B5563' },
  linkText: { fontSize: 12, fontWeight: '700', color: colors.primary ?? '#0F766E' },
});
