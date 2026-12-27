import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import {
  ColorPalette, darkColors, glassDark, glassLight, lightColors,
} from './theme';

type ThemeCtx = {
  dark: boolean;
  colors: ColorPalette;
  glass: any;
  toggleDark: () => void;
  setDark: (v: boolean) => void;
};

const ThemeContext = createContext<ThemeCtx>({
  dark: false,
  colors: lightColors,
  glass: glassLight,
  toggleDark: () => {},
  setDark: () => {},
});

const STORAGE_KEY = 'equiai_dark_mode';

function readStored(): boolean {
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      return localStorage.getItem(STORAGE_KEY) === '1';
    }
  } catch { /* ignore */ }
  return false;
}

function writeStored(v: boolean) {
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, v ? '1' : '0');
    }
  } catch { /* ignore */ }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDarkState] = useState(false);

  useEffect(() => {
    setDarkState(readStored());
  }, []);

  const setDark = useCallback((v: boolean) => {
    setDarkState(v);
    writeStored(v);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = v ? 'dark' : 'light';
      document.body.style.backgroundColor = v ? darkColors.cream : lightColors.cream;
    }
  }, []);

  const toggleDark = useCallback(() => setDark(!dark), [dark, setDark]);

  const value = useMemo<ThemeCtx>(() => ({
    dark,
    colors: dark ? darkColors : lightColors,
    glass: dark ? glassDark : glassLight,
    toggleDark,
    setDark,
  }), [dark, toggleDark, setDark]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
