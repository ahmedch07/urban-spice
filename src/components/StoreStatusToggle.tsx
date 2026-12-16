'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Power, Store } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/types';
import { api } from '@/lib/api-client';

/** Fired on window after the store is opened or closed, so open pages can refresh. */
export const STORE_STATUS_EVENT = 'store-status-changed';

interface StoreStatus {
  isOpen: boolean;
  salesDay: { id: string; dateKey: string; openedAt: string } | null;
}

const POLL_MS = 60_000;

function formatDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Store Open / Close switch in the top bar. Admins and Managers can flip it;
 * everyone else sees whether the store is open.
 */
export default function StoreStatusToggle() {
  const { currentUser } = useApp();
  const canToggle = currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER';

  const [status, setStatus] = useState<StoreStatus | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await api.get<StoreStatus>('/api/store-status', { cache: 'no-store' }));
    } catch {
      // Keep showing the last known status.
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void loadStatus();
    };
    refresh();
    const interval = setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);
    window.addEventListener(STORE_STATUS_EVENT, refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(STORE_STATUS_EVENT, refresh);
    };
  }, [currentUser, loadStatus]);

  const changeStatus = async (action: 'open' | 'close') => {
    setIsSaving(true);
    setConfirmError('');
    try {
      const data = await api.post<StoreStatus & { message: string }>(
        '/api/store-status',
        { action },
        { errorMessage: `Failed to ${action} the store` },
      );
      setStatus({ isOpen: data.isOpen, salesDay: data.salesDay });
      setIsConfirmOpen(false);
      toast.success(data.message);
      window.dispatchEvent(new Event(STORE_STATUS_EVENT));
    } catch (error) {
      const message = errorMessage(error, `Failed to ${action} the store`);
      if (action === 'close') setConfirmError(message);
      else toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!currentUser || !status) return null;

  const dayLabel = status.salesDay ? formatDateKey(status.salesDay.dateKey) : '';

  const badge = (
    <span
      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold ${
        status.isOpen
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : 'border-red-500/40 bg-red-500/10 text-red-300'
      }`}
      title={status.isOpen ? `Sales are going to ${dayLabel}` : 'No orders can be placed'}
    >
      <span
        className={`h-2 w-2 rounded-full ${status.isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`}
      />
      <span className="hidden sm:inline">
        {status.isOpen ? `Store Open · ${dayLabel}` : 'Store Closed'}
      </span>
      <span className="sm:hidden">{status.isOpen ? 'Open' : 'Closed'}</span>
    </span>
  );

  if (!canToggle) return badge;

  return (
    <div className="flex items-center gap-2">
      {badge}
      {status.isOpen ? (
        <button
          onClick={() => {
            setConfirmError('');
            setIsConfirmOpen(true);
          }}
          disabled={isSaving}
          className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-60"
        >
          <Power className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Close Store</span>
        </button>
      ) : (
        <button
          onClick={() => changeStatus('open')}
          disabled={isSaving}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          <Store className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{isSaving ? 'Opening…' : 'Open Store'}</span>
        </button>
      )}

      {/* Portal: the sticky, blurred header would otherwise trap the fixed overlay. */}
      {isConfirmOpen &&
        createPortal(
          <DeleteConfirmModal
            isOpen
            onClose={() => setIsConfirmOpen(false)}
            onConfirm={() => changeStatus('close')}
            isLoading={isSaving}
            errorMsg={confirmError}
            title="Close Store?"
            description={`All of today's sales will be saved to ${dayLabel}, whatever the time is now. No new orders (POS or online) can be placed until the store is opened again.`}
            confirmText="Close Store"
            variant="warning"
          />,
          document.body,
        )}
    </div>
  );
}
