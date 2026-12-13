'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type SetStateAction,
} from 'react';
import { normalizeMenu } from './menu-utils';
import type { MenuData } from './types';

const subscribeNoop = () => () => {};

/** False during SSR and hydration, true once running on the client. */
function useIsHydrated() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

function readStored<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    window.localStorage.removeItem(key);
    return fallback;
  }
}

/**
 * State seeded from localStorage after hydration (so SSR markup stays stable).
 * `fallback` must be referentially stable. When `persist` is set, every change
 * the user makes is written back to localStorage.
 */
export function useLocalStorageState<T>(key: string, fallback: T, persist = false) {
  const hydrated = useIsHydrated();
  const stored = useMemo(
    () => (hydrated ? readStored(key, fallback) : fallback),
    [hydrated, key, fallback],
  );
  const [local, setLocal] = useState<{ value: T } | null>(null);
  const value = local ? local.value : stored;

  const setValue = useCallback(
    (action: SetStateAction<T>) => {
      setLocal((previous) => {
        const base = previous ? previous.value : stored;
        const next = typeof action === 'function' ? (action as (current: T) => T)(base) : action;
        return { value: next };
      });
    },
    [stored],
  );

  useEffect(() => {
    if (persist && local) window.localStorage.setItem(key, JSON.stringify(local.value));
  }, [persist, key, local]);

  return [value, setValue] as const;
}

/**
 * Keeps the public menu fresh. Fetches on mount only when the server didn't
 * provide `initialMenu`, then refreshes every 15s while the tab is visible
 * and whenever the window regains focus.
 */
export function useLiveMenu(initialMenu: MenuData | undefined, onError: (message: string) => void) {
  const [menu, setMenu] = useState<MenuData | undefined>(initialMenu);
  const hasInitialMenu = Boolean(initialMenu);

  useEffect(() => {
    async function loadMenu() {
      try {
        const response = await fetch('/api/public/menu', { cache: 'no-store' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not load the menu.');
        setMenu(normalizeMenu(data));
      } catch (error) {
        onError(error instanceof Error ? error.message : 'Could not load the menu.');
      }
    }
    // Server already rendered the menu; only fetch on mount if that failed.
    if (!hasInitialMenu) void loadMenu();

    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadMenu();
    }, 15_000);
    window.addEventListener('focus', loadMenu);

    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener('focus', loadMenu);
    };
  }, [hasInitialMenu, onError]);

  return menu;
}
