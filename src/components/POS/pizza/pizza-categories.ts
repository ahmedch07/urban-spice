import type { PizzaFlavorItem } from '@/lib/types';

/* The pizza types the POS picker groups flavors into. */

export const PIZZA_CATEGORIES = [
  'Urban Special Pizza',
  'Urban Stuffer Pizza',
  'Urban Pizza',
  'Urban Square Pizza',
];

export const DEFAULT_PIZZA_CATEGORY = 'Urban Special Pizza';

/** Flavors that belong to a pizza category. Unknown categories show all flavors. */
export function filterFlavorsForCategory(
  flavors: PizzaFlavorItem[],
  activeCategory: string,
): PizzaFlavorItem[] {
  if (activeCategory === 'Urban Special Pizza') {
    return flavors.filter((f) =>
      ['Urban Special', 'Malai Boti', 'Behari Kebab', 'Peri Peri'].some((n) => f.name.includes(n)),
    );
  }
  if (activeCategory === 'Urban Pizza') {
    return flavors.filter((f) =>
      ['Chicken Tikka', 'Chicken Fajita', 'Chicken Supreme', 'Cheese Lover', 'Veggie Lover'].some(
        (n) => f.name.includes(n),
      ),
    );
  }
  if (activeCategory === 'Urban Square Pizza') {
    return flavors.filter((f) => f.name.toLowerCase().includes('square'));
  }
  if (activeCategory === 'Urban Stuffer Pizza') {
    return flavors.filter((f) => f.name.toLowerCase().includes('stuffer'));
  }
  return flavors;
}

/** The flavor's listed price for a size, or 0 when it has none. */
export function listedPrice(flavor: PizzaFlavorItem | null, sizeId: string) {
  return flavor?.flavorPrices?.find((fp) => fp.sizeId === sizeId)?.price ?? 0;
}
