import { Check } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { pizzaToppingPrice } from '@/lib/order-pricing';
import type { CartItemTopping, PizzaSizeItem, ToppingItem } from '@/lib/types';

interface ToppingPickerProps {
  toppings: ToppingItem[];
  size: PizzaSizeItem;
  selected: CartItemTopping[];
  onToggle: (topping: ToppingItem) => void;
}

/** Step 4: extra toppings, priced for the pizza size (same rule the server charges). */
export function ToppingPicker({ toppings, size, selected, onToggle }: ToppingPickerProps) {
  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-1">
        <label className="block text-xs font-black text-amber-400 uppercase tracking-wider">
          4. Extra Toppings ({size.name})
        </label>
        <span className="text-[10px] sm:text-[11px] text-slate-400 font-mono">
          Rate: +{formatCurrency(pizzaToppingPrice('Extra Topping', size.code))}
        </span>
      </div>

      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2">
        {toppings.map((topping) => {
          const isSelected = selected.some((t) => t.toppingId === topping.id);
          return (
            <button
              key={topping.id}
              onClick={() => onToggle(topping)}
              className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                isSelected
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center space-x-2 truncate min-w-0 pr-1">
                <div
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                    isSelected
                      ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                      : 'border-slate-700'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span className="text-xs font-semibold truncate">{topping.name}</span>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-400 shrink-0">
                +{formatCurrency(pizzaToppingPrice(topping.name, size.code))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
