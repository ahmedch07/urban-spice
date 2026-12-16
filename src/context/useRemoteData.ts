'use client';

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from '@/components/ui/sonner';
import { api, ApiError, type ApiOptions } from '@/lib/api-client';

/**
 * State loaded from one staff API endpoint, plus the function that reloads it.
 * `pick` takes the value out of the JSON response; returning undefined keeps the
 * current value (e.g. after a 401). A failed load shows one toast; nothing is thrown.
 * Pass `pick` and `init` defined at module level, so the loader stays stable.
 */
export function useRemoteData<T>(
  url: string,
  initial: T,
  pick: (data: Record<string, unknown>) => T | undefined,
  init?: ApiOptions,
): [T, () => Promise<void>, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);

  const refresh = useCallback(async () => {
    try {
      const next = pick(await api.get<Record<string, unknown>>(url, init));
      if (next !== undefined) setValue(next);
    } catch (error) {
      // Signed out, or a screen this role may not load: keep the current value quietly.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return;
      // One toast per endpoint, however often it is retried.
      toast.error('Could not load some data. Check the connection and refresh.', { id: url });
    }
  }, [url, pick, init]);

  return [value, refresh, setValue];
}
