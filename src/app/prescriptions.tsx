import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, radius } from '../theme/tokens';
import { getApiBaseUrl } from '../services/api';

type DraftItem = {
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
};

type SavedPrescription = {
  id: string;
  patient_name: string;
  doctor_name?: string;
  notes?: string;
  created_at?: string;
  items: DraftItem[];
};

export default function PrescriptionsScreen() {
  const [patientName, setPatientName] = useState('Patient');
  const [doctorName, setDoctorName] = useState('Dr. Rajesh Tyagi');
  const [rawText, setRawText] = useState(
    'Tab Paracetamol 500mg BD 5 days after food\nCap Amoxicillin 250mg TDS 5 days'
  );
  const [notes, setNotes] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [vault, setVault] = useState<SavedPrescription[]>([]);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const apiBase = getApiBaseUrl();

  const loadVault = async () => {
    try {
      const res = await fetch(`${apiBase}/prescriptions`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setVault(data);
    } catch {
      // Keep local view clean if backend is offline
    }
  };

  useEffect(() => {
    loadVault();
  }, []);

  const handleScan = async () => {
    if (!rawText.trim()) {
      setStatusMsg('Enter or paste prescription notes first.');
      return;
    }
    setScanning(true);
    setStatusMsg('');
    try {
      const res = await fetch(`${apiBase}/prescriptions/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_text: rawText,
          patient_name: patientName.trim() || 'Patient',
          doctor_name: doctorName.trim() || null,
          hospital_id: 'h1',
        }),
      });
      if (!res.ok) throw new Error(`Scan failed (${res.status})`);
      const data = await res.json();
      setConfidence(typeof data?.confidence === 'number' ? data.confidence : 0.85);
      setDraftItems(
        Array.isArray(data?.items)
          ? data.items.map((it: any) => ({
              medicine_name: String(it?.medicine_name ?? ''),
              dosage: String(it?.dosage ?? ''),
              frequency: String(it?.frequency ?? ''),
              duration: String(it?.duration ?? ''),
              instructions: String(it?.instructions ?? ''),
            }))
          : []
      );
      setStatusMsg('Draft extracted. Review medicines before saving to vault.');
    } catch (err: any) {
      setStatusMsg(err?.message || 'Unable to scan prescription.');
    } finally {
      setScanning(false);
    }
  };

  const updateItem = (idx: number, field: keyof DraftItem, value: string) => {
    setDraftItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const addBlankRow = () => {
    setDraftItems((prev) => [
      ...prev,
      { medicine_name: '', dosage: '', frequency: '', duration: '', instructions: '' },
    ]);
  };

  const handleSaveVault = async () => {
    const cleaned = draftItems.filter((it) => it.medicine_name.trim().length > 0);
    if (cleaned.length === 0) {
      setStatusMsg('Add at least one medicine row before saving.');
      return;
    }
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await fetch(`${apiBase}/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: patientName.trim() || 'Patient',
          doctor_name: doctorName.trim() || null,
          hospital_id: 'h1',
          raw_text: rawText,
          notes: notes.trim() || null,
          reviewed: true,
          items: cleaned,
        }),
      });
      if (!res.ok) throw new Error(`Save failed (${res.status})`);
      setDraftItems([]);
      setNotes('');
      setStatusMsg('Saved to Digital Prescription Vault.');
      await loadVault();
      if (Platform.OS !== 'web') {
        Alert.alert('Saved', 'Prescription stored in vault.');
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Could not save prescription.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <Text style={styles.title}>AI Prescription Scanner</Text>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Patient Name</Text>
        <TextInput style={styles.input} value={patientName} onChangeText={setPatientName} placeholder="Patient name" />

        <Text style={styles.label}>Doctor Name</Text>
        <TextInput style={styles.input} value={doctorName} onChangeText={setDoctorName} placeholder="Doctor name" />

        <Text style={styles.label}>Prescription Text / OCR Notes</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={rawText}
          onChangeText={setRawText}
          multiline
          placeholder="Paste or type prescription lines..."
        />

        <TouchableOpacity style={styles.primaryBtn} onPress={handleScan} disabled={scanning}>
          <Text style={styles.primaryBtnText}>{scanning ? 'Scanning...' : 'Extract Editable Draft'}</Text>
        </TouchableOpacity>
      </View>

      {statusMsg ? (
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>
            {statusMsg}
            {confidence !== null ? ` (Confidence: ${Math.round(confidence * 100)}%)` : ''}
          </Text>
        </View>
      ) : null}

      {draftItems.length > 0 ? (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Review Draft ({draftItems.length})</Text>
            <TouchableOpacity onPress={addBlankRow} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>+ Add Medicine</Text>
            </TouchableOpacity>
          </View>

          {draftItems.map((item, idx) => (
            <View key={idx} style={styles.itemBox}>
              <TextInput
                style={styles.input}
                value={item.medicine_name}
                onChangeText={(v) => updateItem(idx, 'medicine_name', v)}
                placeholder="Medicine name"
              />
              <View style={styles.gridRow}>
                <TextInput
                  style={[styles.input, styles.half]}
                  value={item.dosage}
                  onChangeText={(v) => updateItem(idx, 'dosage', v)}
                  placeholder="Dosage (500mg)"
                />
                <TextInput
                  style={[styles.input, styles.half]}
                  value={item.frequency}
                  onChangeText={(v) => updateItem(idx, 'frequency', v)}
                  placeholder="Frequency (BD/TDS)"
                />
              </View>
              <View style={styles.gridRow}>
                <TextInput
                  style={[styles.input, styles.half]}
                  value={item.duration}
                  onChangeText={(v) => updateItem(idx, 'duration', v)}
                  placeholder="Duration (5 days)"
                />
                <TextInput
                  style={[styles.input, styles.half]}
                  value={item.instructions}
                  onChangeText={(v) => updateItem(idx, 'instructions', v)}
                  placeholder="Instructions"
                />
              </View>
            </View>
          ))}

          <Text style={styles.label}>Review Notes</Text>
          <TextInput style={styles.input} value={notes} onChangeText={setNotes} placeholder="Optional pharmacist/patient note" />

          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveVault} disabled={saving}>
            <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Confirm & Save to Vault'}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Digital Vault ({vault.length})</Text>
        {vault.length === 0 ? (
          <Text style={styles.muted}>No saved prescriptions yet.</Text>
        ) : (
          vault.map((rx) => (
            <View key={rx.id} style={styles.vaultCard}>
              <Text style={styles.vaultTitle}>
                {rx.patient_name} ? {rx.doctor_name || 'Doctor'}
              </Text>
              {(rx.items || []).map((it, i) => (
                <Text key={i} style={styles.vaultItem}>
                  ? {it.medicine_name} {it.dosage ? `(${it.dosage})` : ''} ? {it.frequency || 'As directed'} {it.duration ? `for ${it.duration}` : ''}
                </Text>
              ))}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background ?? '#F8FAFC' },
  content: { padding: spacing.md ?? 16, gap: 12, paddingBottom: 32 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: colors.text ?? '#0F172A' },
  backBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  backText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md ?? 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  label: { fontSize: 12, fontWeight: '600', color: '#475569' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: '#0F172A', backgroundColor: '#FFFFFF' },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  primaryBtn: { backgroundColor: colors.primary ?? '#2563EB', paddingVertical: 11, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  saveBtn: { backgroundColor: '#16A34A', paddingVertical: 11, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  statusBox: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, borderRadius: 10, padding: 10 },
  statusText: { color: '#1E3A8A', fontSize: 13, fontWeight: '500' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#EFF6FF' },
  smallBtnText: { color: '#1D4ED8', fontWeight: '600', fontSize: 12 },
  itemBox: { padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', gap: 6 },
  gridRow: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  muted: { fontSize: 13, color: '#64748B' },
  vaultCard: { padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  vaultTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  vaultItem: { fontSize: 13, color: '#334155' },
});
