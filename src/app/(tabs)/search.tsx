import { router } from 'expo-router';
import { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../theme/tokens';
import { HOSPITALS, STATES } from '../../data/hospitals';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');

  const cities = useMemo(() => {
    const base =
      selectedState === 'All'
        ? HOSPITALS
        : HOSPITALS.filter((h) => h.state === selectedState);
    const unique = Array.from(new Set(base.map((h) => h.city)));
    return ['All', ...unique];
  }, [selectedState]);

  const filteredHospitals = useMemo(() => {
    return HOSPITALS.filter((h) => {
      const matchesState = selectedState === 'All' || h.state === selectedState;
      const matchesCity = selectedCity === 'All' || h.city === selectedCity;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.departments.some((d) => d.toLowerCase().includes(q));
      return matchesState && matchesCity && matchesQuery;
    });
  }, [query, selectedState, selectedCity]);

  const handleStateSelect = (state: string) => {
    setSelectedState(state);
    setSelectedCity('All');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Find Hospitals</Text>
        <Text style={styles.sub}>Select state, city or search specialty</Text>

        {/* Search Input */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="Search hospital, city, or department..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* State Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {STATES.map((state) => {
            const active = selectedState === state;
            return (
              <TouchableOpacity
                key={state}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => handleStateSelect(state)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {state}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* City Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {cities.map((city) => {
            const active = selectedCity === city;
            return (
              <TouchableOpacity
                key={city}
                style={[styles.cityChip, active && styles.cityChipActive]}
                onPress={() => setSelectedCity(city)}
              >
                <Text style={[styles.cityChipText, active && styles.cityChipTextActive]}>
                  {city}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Hospital List */}
      <FlatList
        data={filteredHospitals}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="medical-outline" size={36} color={colors.textMuted} />
            <Text style={styles.emptyText}>No partner hospitals found.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => router.push(`/hospital/${item.id}` as never)}>
            <View style={styles.cardTop}>
              <View style={styles.badge}>
                <Ionicons name="shield-checkmark" size={13} color={colors.secondary} />
                <Text style={styles.badgeText}>MediQueue Partner</Text>
              </View>
              <View style={styles.ratingBox}>
                <Ionicons name="star" size={13} color="#F59E0B" />
                <Text style={styles.ratingText}>{item.rating}</Text>
              </View>
            </View>

            <Text style={styles.hospitalName}>{item.name}</Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <Text style={styles.address}>{item.address}</Text>
            </View>

            <View style={styles.deptRow}>
              {item.departments.slice(0, 3).map((dept) => (
                <View key={dept} style={styles.deptTag}>
                  <Text style={styles.deptText}>{dept}</Text>
                </View>
              ))}
            </View>

            <View style={styles.cardFooter}>
              <View style={styles.stat}>
                <Ionicons name="people-outline" size={15} color={colors.primary} />
                <Text style={styles.statText}>{item.currentQueue} in queue</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="time-outline" size={15} color={colors.secondary} />
                <Text style={[styles.statText, { color: colors.secondary, fontWeight: '700' }]}>
                  ~{item.aiWaitMinutes} min AI wait
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: colors.primary },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: -4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  input: { flex: 1, fontSize: 14, color: colors.text },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipTextActive: { color: '#FFFFFF' },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
  },
  cityChipActive: { backgroundColor: colors.secondary },
  cityChipText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  cityChipTextActive: { color: '#FFFFFF' },
  list: { padding: spacing.md, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#115E59' },
  ratingBox: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '700', color: colors.text },
  hospitalName: { fontSize: 17, fontWeight: '700', color: colors.text },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  address: { fontSize: 13, color: colors.textMuted },
  deptRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  deptTag: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  deptText: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 4,
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: 13, color: colors.text, fontWeight: '600' },
  emptyBox: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { fontSize: 15, color: colors.textMuted, fontWeight: '600' },
});

