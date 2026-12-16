'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrderRecord } from '@/lib/types';
import { api } from '@/lib/api-client';
import { toast } from '@/components/ui/sonner';
import { isStaffRoute } from '@/lib/staff-routes';
import { playOrderChime, showNewOrderAlert, useUnlockAudio } from './order-alerts';

const POLL_MS = 3000;
/** Fired by the customer site after an order is placed (same browser), so staff tabs refresh at once. */
const NEW_ONLINE_ORDER_EVENT = 'urban_spice_new_online_order';

/**
 * Today's orders for the staff screens, with a chime and a card for each new one.
 *
 * Polling is cheap: every few seconds it asks /api/orders/changes for a small
 * version string and downloads the full list only when that changes.
 */
export function useOrderFeed({ pathname, enabled }: { pathname: string; enabled: boolean }) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const knownOrderIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);
  const lastVersion = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useUnlockAudio();

  const refreshOrders = useCallback(async () => {
    try {
      const data = await api.get<{ orders?: OrderRecord[] }>('/api/orders?range=today&limit=50', {
        cache: 'no-store',
      });
      if (!Array.isArray(data.orders)) return;
      const fetchedOrders: OrderRecord[] = data.orders;

      if (isFirstLoad.current) {
        fetchedOrders.forEach((o) => knownOrderIds.current.add(o.id));
        isFirstLoad.current = false;
      } else {
        const newOrders = fetchedOrders.filter((o) => !knownOrderIds.current.has(o.id));
        newOrders.forEach((o) => knownOrderIds.current.add(o.id));
        if (newOrders.length > 0 && isStaffRoute(pathnameRef.current)) {
          playOrderChime();
          newOrders.forEach(showNewOrderAlert);
        }
      }
      setOrders(fetchedOrders);
    } catch {
      toast.error('Could not load orders. Retrying…', { id: 'load-orders' });
    }
  }, []);

  const refreshIfChanged = useCallback(async () => {
    try {
      const { version } = await api.get<{ version?: string }>('/api/orders/changes', {
        cache: 'no-store',
      });
      if (!version || version === lastVersion.current) return;
      lastVersion.current = version;
      await refreshOrders();
    } catch {
      // Offline for a moment: the next tick tries again.
    }
  }, [refreshOrders]);

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (document.visibilityState === 'visible') void refreshIfChanged();
    };
    const interval = setInterval(tick, POLL_MS);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NEW_ONLINE_ORDER_EVENT) void refreshOrders();
    };
    const handleNewOrder = () => void refreshOrders();
    window.addEventListener('storage', handleStorage);
    window.addEventListener(NEW_ONLINE_ORDER_EVENT, handleNewOrder);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(NEW_ONLINE_ORDER_EVENT, handleNewOrder);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [enabled, refreshIfChanged, refreshOrders]);

  return { orders, setOrders, refreshOrders };
}
