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

export async function bookWalkInToken(params: {
  accessToken: string;
  hospitalId: string;
  doctorId: string;
  patientName: string;
  phone?: string;
}) {
  const baseUrl =
    (typeof getApiBaseUrl === "function" ? getApiBaseUrl() : null) ||
    process.env.EXPO_PUBLIC_API_URL ||
    "http://192.168.1.22:8000";
  const res = await fetch(`${baseUrl}/tokens/walk-in`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify({
      hospital_id: params.hospitalId,
      doctor_id: params.doctorId,
      patient_name: params.patientName.trim(),
      phone: params.phone?.trim() || null,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail ?? "Failed to add walk-in token");
  }
  return res.json();
}

export async function loginHospitalStaff(params: {
  identifier: string;
  passcode: string;
  hospitalId?: string;
  doctorId?: string;
}) {
  const baseUrl =
    (typeof getApiBaseUrl === "function" ? getApiBaseUrl() : null) ||
    process.env.EXPO_PUBLIC_API_URL ||
    "http://192.168.1.22:8000";
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: "ADMIN",
      identifier: params.identifier.trim() || "opd-admin",
      passcode: params.passcode,
      hospital_id: (params.hospitalId || "h1").trim(),
      doctor_id: (params.doctorId || "d1").trim(),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail ?? "Hospital/Doctor login failed");
  }
  return res.json() as Promise<{
    access_token: string;
    role: string;
    subject: string;
    hospital_id: string;
    doctor_id: string;
  }>;
}

export async function updateHospitalPaymentConfig(params: {
  accessToken: string;
  hospitalId: string;
  upiId?: string | null;
  qrImageUrl?: string | null;
  paymentModes: string[];
  consultationFeeInr: number;
}) {
  const baseUrl =
    (typeof getApiBaseUrl === "function" ? getApiBaseUrl() : null) ||
    process.env.EXPO_PUBLIC_API_URL ||
    "http://192.168.1.22:8000";
  const res = await fetch(`${baseUrl}/hospitals/${encodeURIComponent(params.hospitalId)}/payment-config`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify({
      upi_id: params.upiId ?? null,
      qr_image_url: params.qrImageUrl ?? null,
      payment_modes: params.paymentModes,
      consultation_fee_inr: params.consultationFeeInr,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail ?? "Failed to update payment config");
  }
  return res.json();
}

export async function verifyTokenPayment(params: {
  accessToken: string;
  tokenId: string;
}) {
  const baseUrl =
    (typeof getApiBaseUrl === "function" ? getApiBaseUrl() : null) ||
    process.env.EXPO_PUBLIC_API_URL ||
    "http://192.168.1.22:8000";
  const res = await fetch(`${baseUrl}/tokens/${encodeURIComponent(params.tokenId)}/verify-payment`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail ?? "Failed to verify payment");
  }
  return res.json();
}

export async function bookTokenWithIntake(params: {
  hospitalId: string;
  doctorId: string;
  patientName: string;
  phone?: string;
  age?: number;
  gender?: string;
  chiefComplaint?: string;
  visitType?: "NEW" | "FOLLOW_UP";
  paymentMode?: "CASH_COUNTER" | "UPI_QR";
  paymentRef?: string;
}) {
  const baseUrl =
    (typeof getApiBaseUrl === "function" ? getApiBaseUrl() : null) ||
    process.env.EXPO_PUBLIC_API_URL ||
    "http://192.168.1.22:8000";
  const res = await fetch(`${baseUrl}/tokens/book`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hospital_id: params.hospitalId,
      doctor_id: params.doctorId,
      patient_name: params.patientName.trim(),
      phone: params.phone?.trim() || null,
      age: params.age ?? null,
      gender: params.gender?.trim() || null,
      chief_complaint: params.chiefComplaint?.trim() || null,
      visit_type: params.visitType ?? "NEW",
      payment_mode: params.paymentMode ?? "CASH_COUNTER",
      payment_ref: params.paymentRef?.trim() || null,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail ?? "Token booking failed");
  }
  return res.json();
}
