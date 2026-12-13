'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

/** The user's theme choice. "system" follows the operating system, live. */
export type ThemeChoice = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'segundo-cerebro:theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** The phone's bar above the installed app: --paper in each theme, as public/theme.js has it. */
const PAPER = { light: '#f4ede1', dark: '#1d1712' };
const listeners = new Set<() => void>();

function readChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Puts the resolved theme on <html> (the same rule public/theme.js applies before paint). */
export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia(DARK_QUERY).matches);
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAPER[theme]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current theme choice and a setter that saves and applies it. */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, readChoice, () => 'system' as const);

  // While following the system, follow its changes too.
  useEffect(() => {
    if (choice !== 'system') return undefined;
    const media = window.matchMedia(DARK_QUERY);
    const sync = () => applyTheme('system');
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [choice]);

  const setChoice = useCallback((next: ThemeChoice) => {
    try {
      if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode: the choice still applies for this page.
    }
    applyTheme(next);
    listeners.forEach((listener) => listener());
  }, []);

  return [choice, setChoice];
}
