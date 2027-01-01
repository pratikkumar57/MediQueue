import { Platform } from 'react-native';
import type { TokenRecord } from '../context/TokenContext';

const LAN_HOST = '10.169.232.242';

export function getApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web') {
    return 'http://localhost:8000';
  }
  if (Platform.OS === 'android') {
    return `http://${LAN_HOST}:8000`;
  }
  return `http://${LAN_HOST}:8000`;
}

export async function fetchHospitals(params?: { state?: string; city?: string; q?: string }) {
  const url = new URL(`${getApiBaseUrl()}/hospitals`);
  if (params?.state) url.searchParams.set('state', params.state);
  if (params?.city) url.searchParams.set('city', params.city);
  if (params?.q) url.searchParams.set('q', params.q);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Failed to fetch hospitals (${res.status})`);
  const data = (await res.json()) as { hospitals: unknown[] };
  return data.hospitals;
}

export async function fetchTokens(): Promise<TokenRecord[]> {
  const res = await fetch(`${getApiBaseUrl()}/tokens`);
  if (!res.ok) throw new Error(`Failed to fetch tokens (${res.status})`);
  const data = (await res.json()) as { tokens: TokenRecord[] };
  return data.tokens;
}

export async function bookTokenApi(input: {
  hospitalId: string;
  doctorId: string;
  patientName?: string;
}): Promise<TokenRecord> {
  const res = await fetch(`${getApiBaseUrl()}/tokens/book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      hospital_id: input.hospitalId,
      doctor_id: input.doctorId,
      patient_name: input.patientName ?? 'Pratik Kumar',
    }),
  });
  if (!res.ok) throw new Error(`Failed to book token (${res.status})`);
  const data = (await res.json()) as { token: TokenRecord };
  return data.token;
}

export async function updateTokenStatusApi(
  tokenId: string,
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
): Promise<TokenRecord> {
  const res = await fetch(`${getApiBaseUrl()}/tokens/${tokenId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(`Failed to update token (${res.status})`);
  const data = (await res.json()) as { token: TokenRecord };
  return data.token;
}

export async function advanceQueueApi(hospitalId: string, doctorId: string) {
  const res = await fetch(`${getApiBaseUrl()}/queue/${hospitalId}/${doctorId}/next`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Failed to advance queue (${res.status})`);
  return res.json();
}
