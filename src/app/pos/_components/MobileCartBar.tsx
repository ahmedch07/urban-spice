'use client';

import { formatCurrency } from '@/lib/utils';

interface MobileCartBarProps {
  totalCartItems: number;
  grandTotal: number;
  onOpenCart: () => void;
}

/** Floating cart summary shown below the catalog on small screens. */
export default function MobileCartBar({
  totalCartItems,
  grandTotal,
  onOpenCart,
}: MobileCartBarProps) {
  return (
    <div className="lg:hidden p-3 bg-slate-900 border-t border-slate-800 shadow-2xl flex items-center justify-between gap-3 shrink-0 z-30 animate-in slide-in-from-bottom-2">
      <div className="flex items-center space-x-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold font-mono text-xs shadow-inner">
          {totalCartItems}
        </div>
        <div>
          <p className="text-[10px] text-slate-400 font-medium">Cart Total</p>
          <p className="text-sm font-extrabold text-amber-400 font-mono leading-none">
            {formatCurrency(grandTotal)}
          </p>
        </div>
      </div>

      <button
        onClick={onOpenCart}
        className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 flex items-center space-x-1.5 transition-all"
      >
        <span>View Cart & Pay</span>
      </button>
    </div>
  );
}
