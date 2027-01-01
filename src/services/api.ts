import type { TokenRecord } from '../context/TokenContext';

const DEFAULT_LAN_API_BASE = 'http://192.168.1.22:8000';

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    return `http://${host}:8000`;
  }

  return DEFAULT_LAN_API_BASE;
}

export async function fetchHospitalsApi(params?: {
  q?: string;
  type?: string;
  specialty?: string;
}) {
  const url = new URL(`${getApiBaseUrl()}/hospitals`);
  if (params?.q) url.searchParams.set('q', params.q);
  if (params?.type) url.searchParams.set('type', params.type);
  if (params?.specialty) url.searchParams.set('specialty', params.specialty);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch hospitals (${res.status})`);
  }
  return res.json();
}

export async function fetchTokens(): Promise<TokenRecord[]> {
  const res = await fetch(`${getApiBaseUrl()}/tokens`);
  if (!res.ok) {
    throw new Error(`Failed to fetch tokens (${res.status})`);
  }
  const data = (await res.json()) as TokenRecord[] | { tokens?: TokenRecord[] };
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.tokens)) return data.tokens;
  return [];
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
      patient_name: input.patientName ?? 'Guest Patient',
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to book token (${res.status})`);
  }
  const data = (await res.json()) as TokenRecord | { token?: TokenRecord };
  if (data && typeof data === 'object' && 'token' in data && data.token) {
    return data.token;
  }
  return data as TokenRecord;
}

export async function updateTokenStatusApi(
  tokenId: string,
  status: string
): Promise<TokenRecord> {
  const res = await fetch(`${getApiBaseUrl()}/tokens/${encodeURIComponent(tokenId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    throw new Error(`Failed to update token (${res.status})`);
  }
  const data = (await res.json()) as TokenRecord | { token?: TokenRecord };
  if (data && typeof data === 'object' && 'token' in data && data.token) {
    return data.token;
  }
  return data as TokenRecord;
}

export async function callNextTokenApi(hospitalId: string, doctorId: string) {
  const res = await fetch(
    `${getApiBaseUrl()}/queue/${encodeURIComponent(hospitalId)}/${encodeURIComponent(doctorId)}/next`,
    { method: 'POST' }
  );
  if (!res.ok) {
    throw new Error(`Failed to advance queue (${res.status})`);
  }
  return res.json();
}
