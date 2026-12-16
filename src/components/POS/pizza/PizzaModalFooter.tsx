import { Minus, Plus, Sparkles } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface PizzaModalFooterProps {
  quantity: number;
  totalPrice: number;
  onQuantityChange: (quantity: number) => void;
  onAdd: () => void;
}

/** Quantity, price and "Add to Cart" at the bottom of the pizza picker. */
export function PizzaModalFooter({
  quantity,
  totalPrice,
  onQuantityChange,
  onAdd,
}: PizzaModalFooterProps) {
  return (
    <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
      <div className="flex items-center justify-between sm:justify-start space-x-3">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold text-slate-400">Qty:</span>
          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-xl p-1">
            <button
              onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 font-bold transition-colors text-xs"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center font-bold text-xs font-mono text-slate-100">
              {quantity}
            </span>
            <button
              onClick={() => onQuantityChange(quantity + 1)}
              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 font-bold transition-colors text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="text-right sm:hidden">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Price</div>
          <div className="text-sm font-extrabold text-amber-400 font-mono">
            {formatCurrency(totalPrice)}
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        <div className="text-right hidden sm:block">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Configured Price</div>
          <div className="text-base font-extrabold text-amber-400 font-mono">
            {formatCurrency(totalPrice)}
          </div>
        </div>

        <button
          onClick={onAdd}
          className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>Add to Cart</span>
        </button>
      </div>
    </div>
  );
}
