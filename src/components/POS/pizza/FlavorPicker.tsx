import { Pizza as PizzaIcon } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { PizzaFlavorItem } from '@/lib/types';
import { listedPrice } from './pizza-categories';
import { StepLabel } from './StepLabel';

interface FlavorPickerProps {
  category: string;
  flavors: PizzaFlavorItem[];
  selected: PizzaFlavorItem;
  sizeId: string;
  onSelect: (flavor: PizzaFlavorItem) => void;
}

/** Step 2: the flavors of the chosen pizza type, priced for the chosen size. */
export function FlavorPicker({ category, flavors, selected, sizeId, onSelect }: FlavorPickerProps) {
  return (
    <div>
      <StepLabel>2. Select {category} Flavor</StepLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
        {flavors.map((flavor) => {
          const isSelected = selected.id === flavor.id;
          const price = listedPrice(flavor, sizeId);
          return (
            <button
              key={flavor.id}
              onClick={() => onSelect(flavor)}
              className={`p-2.5 sm:p-3 rounded-xl border text-left flex items-start space-x-2.5 sm:space-x-3 transition-all ${
                isSelected
                  ? 'bg-amber-500/15 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10 ring-1 ring-amber-500'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-slate-900 overflow-hidden shrink-0 border border-slate-700/50 flex items-center justify-center">
                {flavor.image ? (
                  <img
                    src={flavor.image}
                    alt={flavor.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PizzaIcon className="w-5 h-5 text-amber-500/60" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-xs text-slate-100 truncate">
                    {flavor.name}
                  </span>
                  {price > 0 && (
                    <span className="text-xs font-mono font-bold text-amber-400 shrink-0">
                      {formatCurrency(price)}
                    </span>
                  )}
                </div>
                {flavor.description && (
                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5 font-sans leading-tight">
                    {flavor.description}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
