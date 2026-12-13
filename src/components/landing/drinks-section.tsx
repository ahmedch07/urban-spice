import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatMoney, getDrinkSizeLabel } from './menu-utils';
import { SectionHeader } from './menu-sections';
import type { Product } from './types';

export type DrinkGroup = { key: string; label: string; products: Product[] };

type DrinksSectionProps = {
  drinksByGroup: DrinkGroup[];
  /** Quantity in the cart for a drink line, keyed by `drinkCartKey`. */
  quantityInCart: (key: string) => number;
  onBack: () => void;
  onAdd: (drinkKey: string, product: Product) => void;
  onChangeQuantity: (key: string, change: number) => void;
};

/** Cart line key for one size of one drink brand. */
export function drinkCartKey(drinkKey: string, productId: string) {
  return `${drinkKey}-${productId}`;
}

/**
 * Photo for a drink brand; shows nothing until one exists. Put the files in public/drinks/ named after the
 * brand in lower case, for example public/drinks/coke.png.
 */
function DrinkPhoto({ drinkKey }: { drinkKey: string }) {
  // Hidden until it has loaded, so a missing file never shows a broken image,
  // even when the 404 comes back before React hydrates.
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) setLoaded(true);
      }}
      src={`/drinks/${drinkKey.toLowerCase()}.png`}
      alt=""
      onLoad={() => setLoaded(true)}
      className={loaded ? 'h-16 w-16 shrink-0 object-contain' : 'hidden'}
    />
  );
}

/** "Can 250ml" -> "250ml", "Large Water" -> "Large". */
function shortSizeLabel(productName: string, drinkKey: string) {
  const size = getDrinkSizeLabel(productName, drinkKey);
  const volume = size.match(/\d+(?:\.\d+)?\s*(?:ml|ltr|litre|l)\b/i);
  if (volume) return volume[0].replace(/\s+/g, ' ');
  return size.replace(/\bwater\b/i, '').trim() || size;
}

/** Volume in ml for ordering sizes; unknown sizes sort last. */
function volumeInMl(productName: string) {
  const match = productName.match(/(\d+(?:\.\d+)?)\s*(ml|ltr|litre|l)\b/i);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const amount = Number(match[1]);
  return match[2].toLowerCase() === 'ml' ? amount : amount * 1000;
}

type DrinkCardProps = Omit<DrinksSectionProps, 'drinksByGroup' | 'onBack'> & {
  group: DrinkGroup;
};

function DrinkCard({ group, quantityInCart, onAdd, onChangeQuantity }: DrinkCardProps) {
  const products = [...group.products].sort(
    (a, b) => a.basePrice - b.basePrice || volumeInMl(a.name) - volumeInMl(b.name),
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="flex items-center gap-4 border-b border-stone-100 px-5 py-4">
        <DrinkPhoto drinkKey={group.key} />
        <div>
          <h3 className="text-lg font-black text-[#4a0a18]">{group.label}</h3>
          <p className="text-sm text-stone-500">
            {group.key === 'Water' ? 'Mineral water' : 'Chilled soft drink'}
          </p>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="px-5 py-4 text-sm text-stone-500">Not available right now.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {products.map((product) => {
            const size = shortSizeLabel(product.name, group.key);
            const key = drinkCartKey(group.key, product.id);
            const quantity = quantityInCart(key);

            return (
              <li key={product.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-sm font-bold text-stone-800">{size}</p>
                  <p className="text-sm text-stone-500">{formatMoney(product.basePrice)}</p>
                </div>

                {quantity > 0 ? (
                  <div className="flex items-center gap-1 rounded-full border border-stone-200">
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(key, -1)}
                      aria-label={`Remove one ${group.label} ${size}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#4a0a18] hover:bg-stone-100"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-5 text-center text-sm font-black text-[#4a0a18]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(key, 1)}
                      aria-label={`Add one more ${group.label} ${size}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#4a0a18] hover:bg-stone-100"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAdd(group.key, product)}
                    aria-label={`Add ${group.label} ${size} to order`}
                    className="flex h-8 items-center gap-1 rounded-full border border-[#78001b]/30 px-3.5 text-sm font-bold text-[#78001b] transition hover:border-[#78001b] hover:bg-[#78001b] hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export function DrinksSection({ drinksByGroup, onBack, ...cardProps }: DrinksSectionProps) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Drinks"
        titleClassName="text-2xl font-black tracking-tight text-[#4a0a18]"
        onBack={onBack}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {drinksByGroup.map((group) => (
          <DrinkCard key={group.key} group={group} {...cardProps} />
        ))}
      </div>
    </div>
  );
}
