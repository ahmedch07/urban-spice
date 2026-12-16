'use client';

import { useEffect, useState } from 'react';
import type { Product } from './types';
import { api } from '@/lib/api-client';

export type MenuSearchState =
  | { status: 'idle' }
  | { status: 'short'; query: string }
  | { status: 'loading'; query: string }
  | { status: 'done'; query: string; total: number; results: Product[] }
  | { status: 'error'; query: string; message: string };

/** Wait this long after the last key press before asking the server. */
const DEBOUNCE_MS = 350;
/** Shorter queries match nearly everything, so they are not sent. */
export const MIN_SEARCH_LENGTH = 2;

type DoneState = Extract<MenuSearchState, { status: 'done' }>;
/** Answers already fetched this visit, so going back to a query costs no call. */
const cache = new Map<string, DoneState>();
const CACHE_LIMIT = 50;

/**
 * Asks /api/public/menu/search as the customer types. It waits for a pause in
 * typing (debounce), cancels the previous request so only the latest answer
 * shows, skips 1-letter queries and reuses answers it already has.
 */
export function useMenuSearch(rawQuery: string): MenuSearchState {
  const query = rawQuery.trim();
  const [state, setState] = useState<MenuSearchState>({ status: 'idle' });

  const key = query.toLowerCase();
  const tooShort = query.length < MIN_SEARCH_LENGTH;

  useEffect(() => {
    if (tooShort || cache.has(key)) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState({ status: 'loading', query });
      try {
        const data = await api.get<{ total: number; results: Product[] }>(
          `/api/public/menu/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal, errorMessage: 'Search failed' },
        );
        const done: DoneState = { status: 'done', query, total: data.total, results: data.results };
        if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
        cache.set(key, done);
        setState(done);
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          query,
          message: error instanceof Error ? error.message : 'Search failed',
        });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, key, tooShort]);

  if (!query) return { status: 'idle' };
  if (tooShort) return { status: 'short', query };
  const cached = cache.get(key);
  if (cached) return cached;
  // While a new search waits for the debounce, keep showing it as loading.
  if (state.status === 'idle' || ('query' in state && state.query !== query)) {
    return { status: 'loading', query };
  }
  return state;
}
