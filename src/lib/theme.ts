import { useCallback, useEffect, useState } from 'react';

export type VybzTheme = 'light' | 'dark';

const STORAGE_KEY = 'vybz_theme';

export function getStoredVybzTheme(): VybzTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function applyVybzTheme(theme: VybzTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function useVybzTheme() {
  const [theme, setThemeState] = useState<VybzTheme>(() => getStoredVybzTheme());

  useEffect(() => {
    applyVybzTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue);
      }
    };
    const onCustom = (e: Event) => {
      const next = (e as CustomEvent<VybzTheme>).detail;
      if (next === 'light' || next === 'dark') {
        setThemeState(next);
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('vybz-theme-change', onCustom);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('vybz-theme-change', onCustom);
    };
  }, []);

  const setTheme = useCallback((next: VybzTheme) => {
    applyVybzTheme(next);
    setThemeState(next);
    window.dispatchEvent(new CustomEvent('vybz-theme-change', { detail: next }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return { theme, setTheme, toggleTheme };
}
