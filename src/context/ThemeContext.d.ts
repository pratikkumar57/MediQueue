import type React from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';

export interface ThemeColors {
  mode: ResolvedScheme;
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accentBg: string;
  accentText: string;
  successBg: string;
  successBorder: string;
  successText: string;
  warnBg: string;
  warnBorder: string;
  warnText: string;
  errorText: string;
}

export interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedScheme: ResolvedScheme;
  isDark: boolean;
  colors: ThemeColors;
  hydrated: boolean;
  setTheme: (nextMode: ThemeMode) => Promise<void>;
}

export const LIGHT_COLORS: ThemeColors;
export const DARK_COLORS: ThemeColors;

export function ThemeProvider(props: { children: React.ReactNode }): React.JSX.Element;
export function useTheme(): ThemeContextValue;