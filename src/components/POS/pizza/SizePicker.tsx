import { formatCurrency } from '@/lib/utils';
import type { PizzaFlavorItem, PizzaSizeItem } from '@/lib/types';
import { listedPrice } from './pizza-categories';
import { StepLabel } from './StepLabel';

interface SizePickerProps {
  sizes: PizzaSizeItem[];
  flavor: PizzaFlavorItem;
  selected: PizzaSizeItem;
  onSelect: (size: PizzaSizeItem) => void;
}

/** Step 3: sizes with the chosen flavor's price. */
export function SizePicker({ sizes, flavor, selected, onSelect }: SizePickerProps) {
  return (
    <div>
      <StepLabel>3. Select Size</StepLabel>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
        {sizes.map((size) => {
          const isSelected = selected.id === size.id;
          const price = listedPrice(flavor, size.id);

          // Behari Kebab and Peri Peri are not made in sizes they have no price for.
          if (price === 0 && (flavor.name.includes('Behari') || flavor.name.includes('Peri'))) {
            return null;
          }

          return (
            <button
              key={size.id}
              onClick={() => onSelect(size)}
              className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-amber-500/15 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10 ring-1 ring-amber-500'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="font-extrabold text-xs text-slate-100">{size.name}</div>
              <div className="text-xs font-mono font-bold text-amber-400 mt-0.5">
                {price > 0 ? formatCurrency(price) : 'N/A'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
