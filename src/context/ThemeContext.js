import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = '@mediqueue_theme_mode_v1';

export const LIGHT_COLORS = {
  mode: 'light', background: '#F8FAFC', surface: '#FFFFFF', surfaceMuted: '#F1F5F9',
  border: '#E2E8F0', textPrimary: '#0F172A', textSecondary: '#475569', textMuted: '#64748B',
  primary: '#0F766E', primaryText: '#FFFFFF', accentBg: '#DBEAFE', accentText: '#1D4ED8',
  successBg: '#ECFDF5', successBorder: '#A7F3D0', successText: '#065F46',
  warnBg: '#FFFBEB', warnBorder: '#FDE68A', warnText: '#92400E', errorText: '#B91C1C',
};

export const DARK_COLORS = {
  mode: 'dark', background: '#090D16', surface: '#111827', surfaceMuted: '#1E293B',
  border: '#334155', textPrimary: '#F8FAFC', textSecondary: '#CBD5E1', textMuted: '#94A3B8',
  primary: '#14B8A6', primaryText: '#042F2E', accentBg: '#1E3A8A', accentText: '#BFDBFE',
  successBg: '#064E3B', successBorder: '#059669', successText: '#A7F3D0',
  warnBg: '#451A03', warnBorder: '#D97706', warnText: '#FDE68A', errorText: '#FCA5A5',
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState('system');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (active && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setThemeMode(saved);
        }
      } catch {}
      finally { if (active) setHydrated(true); }
    })();
    return () => { active = false; };
  }, []);

  const setTheme = useCallback(async (nextMode) => {
    if (!['light', 'dark', 'system'].includes(nextMode)) return;
    setThemeMode(nextMode);
    try { await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode); } catch {}
  }, []);

  const resolvedScheme = themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;
  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo(
    () => ({ themeMode, resolvedScheme, isDark, colors, hydrated, setTheme }),
    [themeMode, resolvedScheme, isDark, colors, hydrated, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside a ThemeProvider');
  return ctx;
}
export default ThemeContext;