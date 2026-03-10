/**
 * ThemeContext.tsx
 *
 * Provides a reactive `isDark` flag throughout the component tree,
 * derived from settingsStore.theme + the OS color scheme.
 *
 * Usage:
 *   const { isDark, colors } = useAppTheme();
 */

import React, {
  createContext,
  useContext,
  useMemo,
} from 'react';
import { useColorScheme } from 'react-native';

import { useSettingsStore }    from '../store/settingsStore';
import { colors as lightColors } from './index';

// ─────────────────────────────────────────────────────────────────────────────
//  Dark palette  (only keys that differ from light)
// ─────────────────────────────────────────────────────────────────────────────

export const darkColors = {
  ...lightColors,
  background:  '#0f1a14',
  surface:     '#1a2b1f',
  surfaceAlt:  '#1f3328',
  border:      '#2d4a38',
  borderLight: '#243d2c',
  text: {
    primary:   '#e8f5ec',
    secondary: '#9dbfa8',
    tertiary:  '#638870',
    inverse:   '#0f1a14',
    link:      '#74C69D',
  },
  neutral: {
    ...lightColors.neutral,
    50:  '#1a2b1f',
    100: '#1f3328',
    200: '#2d4a38',
    300: '#3d6450',
    400: '#5a8a6e',
    500: '#7aaa8e',
    600: '#9dbfa8',
    700: '#c0d8c8',
    800: '#ddeee5',
    900: '#e8f5ec',
  },
} as const;

export type AppColors = typeof lightColors;

// ─────────────────────────────────────────────────────────────────────────────
//  Context
// ─────────────────────────────────────────────────────────────────────────────

interface ThemeContextValue {
  isDark:  boolean;
  colors:  AppColors;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark:  false,
  colors:  lightColors,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme      = useSettingsStore((s) => s.theme);
  const sysScheme  = useColorScheme(); // 'light' | 'dark' | null

  const isDark = useMemo(() => {
    if (theme === 'dark')   return true;
    if (theme === 'light')  return false;
    return sysScheme === 'dark';
  }, [theme, sysScheme]);

  const value = useMemo<ThemeContextValue>(() => ({
    isDark,
    colors: isDark ? (darkColors as unknown as AppColors) : lightColors,
  }), [isDark]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

/** Hook — use inside any component to get the current palette + dark flag. */
export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
