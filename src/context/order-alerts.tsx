'use client';

import { useEffect, type ComponentType } from 'react';
import {
  Bell,
  Globe,
  Package,
  Phone,
  ShoppingBag,
  Truck,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import type { OrderRecord } from '@/lib/types';

type WindowWithWebkitAudio = Window & { webkitAudioContext?: typeof AudioContext };

function audioContextClass() {
  return window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
}

/** Pleasant 3-note chime (C5 – E5 – G5) for a new order. */
export function playOrderChime() {
  try {
    const AudioCtx = audioContextClass();
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume();

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.4, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    playTone(523.25, 0.0, 0.25);
    playTone(659.25, 0.2, 0.25);
    playTone(783.99, 0.4, 0.45);
  } catch {
    // Sound is optional: some browsers block audio until the page is tapped.
  }
}

/** Browsers block sound until the page is touched once; unlock audio on the first tap/click. */
export function useUnlockAudio() {
  useEffect(() => {
    const unlockAudio = () => {
      try {
        const AudioCtx = audioContextClass();
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') void ctx.resume();
        }
      } catch {
        // Sound is optional: some browsers block audio until the page is tapped.
      }
    };
    window.addEventListener('click', unlockAudio, { once: true });
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('pointerdown', unlockAudio);
    };
  }, []);
}

const ORDER_TYPES: Record<string, { label: string; Icon: ComponentType<{ className?: string }> }> =
  {
    DELIVERY: { label: 'DELIVERY', Icon: Truck },
    DINE_IN: { label: 'DINE IN', Icon: UtensilsCrossed },
    TAKEAWAY: { label: 'TAKEAWAY', Icon: ShoppingBag },
  };

function NewOrderCard({ order, onDismiss }: { order: OrderRecord; onDismiss: () => void }) {
  const isOnline = order.source === 'ONLINE';
  const itemsSummary =
    Array.isArray(order.items) && order.items.length > 0
      ? order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')
      : 'Items ordered';
  const customerName = order.customer?.name || 'Online Customer';
  const customerPhone = order.customer?.phone || '';
  const type = ORDER_TYPES[order.orderType] ?? ORDER_TYPES.TAKEAWAY;
  const BadgeIcon = isOnline ? Globe : Bell;

  return (
    <div
      className={`w-full max-w-md bg-slate-900 border-2 ${isOnline ? 'border-amber-500 shadow-amber-500/20' : 'border-blue-500'} rounded-2xl p-4 shadow-2xl text-slate-100 flex flex-col space-y-2 animate-in slide-in-from-top-3`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full font-black text-[11px] uppercase tracking-wider ${isOnline ? 'bg-amber-500 text-slate-950' : 'bg-blue-500 text-white'}`}
        >
          <BadgeIcon className="h-3 w-3" aria-hidden="true" />
          {isOnline ? 'NEW ONLINE ORDER' : 'NEW ORDER RECEIVED'}
        </span>
        <span className="font-mono text-xs font-black text-amber-400">#{order.invoiceNo}</span>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-1.5 text-sm font-extrabold text-white">
          <User className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{customerName}</span>
        </div>
        {customerPhone && (
          <span className="flex items-center gap-1 text-xs font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
            <Phone className="h-3 w-3" aria-hidden="true" />
            {customerPhone}
          </span>
        )}
      </div>

      <div className="flex items-start gap-1.5 text-xs text-amber-300 font-semibold bg-slate-950 p-2.5 rounded-xl border border-slate-800 leading-snug">
        <Package className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="line-clamp-2">{itemsSummary}</span>
      </div>

      <div className="flex items-center justify-between text-xs font-black pt-1 border-t border-slate-800">
        <span className="flex items-center gap-1 text-slate-300">
          Type:
          <span className="flex items-center gap-1 text-amber-400">
            <type.Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {type.label}
          </span>
        </span>
        <span className="text-emerald-400 font-mono text-sm">Total: Rs. {order.grandTotal}</span>
      </div>

      <button
        onClick={onDismiss}
        className="w-full rounded-xl bg-amber-500 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
      >
        Dismiss
      </button>
    </div>
  );
}

/** One card per new order; it stays until Dismiss so a busy kitchen can't miss it. */
export function showNewOrderAlert(order: OrderRecord) {
  toast.custom(
    (toastId) => <NewOrderCard order={order} onDismiss={() => toast.dismiss(toastId)} />,
    { id: `new-order-${order.id}`, duration: Infinity },
  );
}
