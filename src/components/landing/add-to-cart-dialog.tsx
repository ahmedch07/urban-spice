import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Product } from './types';

type AddToCartDialogProps = {
  product: Product;
  extraTopping?: { name: string; price: number };
  onConfirm: (includeExtraTopping: boolean) => void;
  onCancel: () => void;
};

export function AddToCartDialog({
  product,
  extraTopping,
  onConfirm,
  onCancel,
}: AddToCartDialogProps) {
  const [includeExtraTopping, setIncludeExtraTopping] = useState(false);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#3d0a16]/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-to-cart-dialog-title"
        className="w-full max-w-sm overflow-hidden rounded-3xl bg-[#fff8ee] text-[#4a0a18] shadow-2xl"
      >
        <div className="px-6 pb-5 pt-6">
          <h2 id="add-to-cart-dialog-title" className="text-xl font-black tracking-tight">
            Add to cart?
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-stone-600">
            Add <strong className="font-bold text-[#4a0a18]">{product.name}</strong> to your order?
          </p>
          {extraTopping && (
            <button
              type="button"
              aria-pressed={includeExtraTopping}
              onClick={() => setIncludeExtraTopping((selected) => !selected)}
              className={cn(
                'mt-4 flex w-full items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left text-sm transition-colors',
                includeExtraTopping
                  ? 'border-[#78001b]'
                  : 'border-stone-200 hover:border-[#78001b]/40',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid h-5 w-5 shrink-0 place-items-center rounded border-2 transition-colors',
                  includeExtraTopping
                    ? 'border-[#78001b] bg-[#78001b] text-white'
                    : 'border-stone-300 bg-white',
                )}
              >
                {includeExtraTopping && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span className={cn('flex-1', includeExtraTopping ? 'font-bold' : 'font-medium')}>
                {extraTopping.name}
              </span>
              <span className="text-stone-500">
                +Rs. {Math.round(extraTopping.price).toLocaleString()}
              </span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-[#4a0a18]/10 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 rounded-xl border-stone-300 bg-white font-bold text-[#4a0a18] hover:bg-stone-50 hover:text-[#4a0a18]"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-11 rounded-xl bg-[#78001b] font-bold text-white hover:bg-[#5c0014]"
            onClick={() => onConfirm(includeExtraTopping)}
          >
            Yes, add it
          </Button>
        </div>
      </section>
    </div>
  );
}
