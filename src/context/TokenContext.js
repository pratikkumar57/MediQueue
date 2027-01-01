import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@mediqueue_tokens_v1';

const DEFAULT_API_BASE = 'http://10.169.232.242:8000';

const getApiBase = () => {
  const raw = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_BASE;
  return String(raw).replace(/\/+$/, '');
};

const normalizeTokens = (data) => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.value)) return data.value;
  if (data && Array.isArray(data.tokens)) return data.tokens;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
};

const normalizeTokenItem = (item) => {
  if (!item || typeof item !== 'object') return null;
  return {
    id: String(item.id ?? item.token_id ?? `t-${Date.now()}`),
    code: String(item.code ?? item.token_code ?? 'MQ-00'),
    hospital_id: String(item.hospital_id ?? 'h1'),
    doctor_id: String(item.doctor_id ?? 'd1'),
    patient_name: String(item.patient_name ?? 'Pratik Kumar'),
    estimated_wait_mins: Number(item.estimated_wait_mins ?? 6),
    status: String(item.status ?? 'WAITING').toUpperCase(),
    booked_at: item.booked_at ?? new Date().toISOString(),
  };
};

const TokenContext = createContext(null);

export function TokenProvider({ children }) {
  const [tokens, setTokens] = useState([]);
  const [queueState, setQueueState] = useState({
    hospital_id: 'h1',
    doctor_id: 'd1',
    current_token: 10,
    queue_ahead: 0,
  });
  const [adminToken, setAdminToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [dbConfigured, setDbConfigured] = useState(false);
  const [lastError, setLastError] = useState(null);

  const persistLocalTokens = useCallback(async (nextTokens) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextTokens));
    } catch {
      // Ignore storage write errors in restricted environments
    }
  }, []);

  const checkHealth = useCallback(async () => {
    const apiBase = getApiBase();
    try {
      const res = await fetch(`${apiBase}/health`);
      if (!res.ok) {
        setIsBackendOnline(false);
        setDbConfigured(false);
        return false;
      }
      const data = await res.json();
      setIsBackendOnline(true);
      setDbConfigured(Boolean(data?.database_url_configured));
      return true;
    } catch {
      setIsBackendOnline(false);
      setDbConfigured(false);
      return false;
    }
  }, []);

  const refreshTokens = useCallback(async () => {
    const apiBase = getApiBase();
    setSyncing(true);
    setLastError(null);

    try {
      await checkHealth();
      const res = await fetch(`${apiBase}/tokens`);
      if (!res.ok) {
        throw new Error(`GET /tokens failed with status ${res.status}`);
      }
      const raw = await res.json();
      const normalized = normalizeTokens(raw)
        .map(normalizeTokenItem)
        .filter(Boolean);

      setTokens(normalized);
      setIsBackendOnline(true);
      await persistLocalTokens(normalized);
      return normalized;
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Failed to fetch tokens');
      try {
        const cached = await AsyncStorage.getItem(STORAGE_KEY);
        const parsed = cached ? normalizeTokens(JSON.parse(cached)) : [];
        setTokens(parsed.map(normalizeTokenItem).filter(Boolean));
      } catch {
        setTokens([]);
      }
      return [];
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, [checkHealth, persistLocalTokens]);

  useEffect(() => {
    refreshTokens();
  }, [refreshTokens]);

  const bookToken = useCallback(
    async ({
      hospital_id = 'h1',
      doctor_id = 'd1',
      patient_name = 'Pratik Kumar',
    } = {}) => {
      const apiBase = getApiBase();
      setSyncing(true);
      setLastError(null);

      try {
        const res = await fetch(`${apiBase}/tokens/book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hospital_id, doctor_id, patient_name }),
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `Booking failed (${res.status})`);
        }

        const created = normalizeTokenItem(await res.json());
        await refreshTokens();
        return created;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Booking failed';
        setLastError(message);
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [refreshTokens]
  );

  const loginAdmin = useCallback(async (passcode = 'OPD2027', identifier = 'opd-desk') => {
    const apiBase = getApiBase();
    setLastError(null);

    const res = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'ADMIN',
        identifier,
        passcode,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `Admin login failed (${res.status})`);
    }

    const data = await res.json();
    const token = data?.access_token ?? null;
    setAdminToken(token);
    return data;
  }, []);

  const advanceQueue = useCallback(
    async (hospitalId = 'h1', doctorId = 'd1', passcode = 'OPD2027') => {
      const apiBase = getApiBase();
      setSyncing(true);
      setLastError(null);

      try {
        let authToken = adminToken;
        if (!authToken) {
          const loginRes = await loginAdmin(passcode);
          authToken = loginRes?.access_token;
        }

        const res = await fetch(
          `${apiBase}/queue/${encodeURIComponent(hospitalId)}/${encodeURIComponent(doctorId)}/next`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          }
        );

        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `Queue advance failed (${res.status})`);
        }

        const updatedQueue = await res.json();
        setQueueState((prev) => ({
          ...prev,
          ...updatedQueue,
        }));
        await refreshTokens();
        return updatedQueue;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Queue advance failed';
        setLastError(message);
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [adminToken, loginAdmin, refreshTokens]
  );

  const safeTokens = useMemo(
    () => (Array.isArray(tokens) ? tokens.filter(Boolean) : []),
    [tokens]
  );

  const activeToken = useMemo(
    () =>
      safeTokens.find(
        (t) => t.status === 'ACTIVE' || t.status === 'WAITING'
      ) || null,
    [safeTokens]
  );

  const stats = useMemo(() => {
    const total = safeTokens.length;
    const active = safeTokens.filter(
      (t) => t.status === 'ACTIVE' || t.status === 'WAITING'
    ).length;
    const served = safeTokens.filter((t) => t.status === 'SERVED').length;
    const cancelled = safeTokens.filter((t) => t.status === 'CANCELLED').length;
    return { total, active, served, cancelled };
  }, [safeTokens]);

  const value = useMemo(
    () => ({
      apiBase: getApiBase(),
      tokens: safeTokens,
      activeToken,
      queueState,
      stats,
      adminToken,
      loading,
      syncing,
      isBackendOnline,
      dbConfigured,
      lastError,
      checkHealth,
      refreshTokens,
      bookToken,
      loginAdmin,
      advanceQueue,
    }),
    [
      safeTokens,
      activeToken,
      queueState,
      stats,
      adminToken,
      loading,
      syncing,
      isBackendOnline,
      dbConfigured,
      lastError,
      checkHealth,
      refreshTokens,
      bookToken,
      loginAdmin,
      advanceQueue,
    ]
  );

  return <TokenContext.Provider value={value}>{children}</TokenContext.Provider>;
}

export function useTokens() {
  const ctx = useContext(TokenContext);
  if (!ctx) {
    throw new Error('useTokens must be used inside a TokenProvider');
  }
  return ctx;
}

export default TokenContext;
