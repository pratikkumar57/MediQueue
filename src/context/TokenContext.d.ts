import type React from 'react';

export interface TokenItem {
  id: string;
  code: string;
  hospital_id: string;
  doctor_id: string;
  patient_name: string;
  estimated_wait_mins: number;
  status: string;
  booked_at: string;
  hospitalName?: string;
  doctorName?: string;
  specialty?: string;
  room?: string;
  estimatedWaitMins?: number;
  bookedAt?: string;
}

export type TokenRecord = TokenItem;

export interface QueueState {
  hospital_id: string;
  doctor_id: string;
  current_token: number;
  queue_ahead: number;
}

export interface TokenStats {
  total: number;
  active: number;
  served: number;
  cancelled: number;
}

export interface BookTokenPayload {
  hospital_id?: string;
  doctor_id?: string;
  patient_name?: string;
  hospital?: { id?: string; name?: string };
  doctor?: { id?: string; name?: string; specialty?: string; room?: string };
}

export interface TokenContextValue {
  apiBase: string;
  tokens: TokenItem[];
  activeToken: TokenItem | null;
  queueState: QueueState;
  stats: TokenStats;
  adminToken: string | null;
  loading: boolean;
  syncing: boolean;
  isBackendOnline: boolean;
  dbConfigured: boolean;
  lastError: string | null;
  checkHealth: () => Promise<boolean>;
  refreshTokens: () => Promise<TokenItem[]>;
  bookToken: (payload?: BookTokenPayload) => Promise<TokenItem | null>;
  cancelToken?: (tokenId: string) => Promise<void>;
  loginAdmin: (passcode?: string, identifier?: string) => Promise<{ access_token?: string }>;
  advanceQueue: (
    hospitalId?: string,
    doctorId?: string,
    passcode?: string
  ) => Promise<Partial<QueueState> & Record<string, unknown>>;
}

export function TokenProvider(props: { children: React.ReactNode }): React.JSX.Element;
export function useTokens(): TokenContextValue;