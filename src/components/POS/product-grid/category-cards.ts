import type { LucideIcon } from 'lucide-react';
import {
  Beef,
  CookingPot,
  Croissant,
  CupSoda,
  Drumstick,
  Pizza,
  Popcorn,
  Sandwich,
  Soup,
  UtensilsCrossed,
} from 'lucide-react';
import { displayProductName, formatCurrency } from '@/lib/utils';
import type { CategoryItem, ProductItem } from '@/lib/types';

/* The big category cards of the POS home screen, and the tabs above the grid. */

export interface CategoryCardConfig {
  id: string;
  name: string;
  /** Matched against the category slug (or name) in the database. */
  slug?: string;
  /** Pizza card: the category the pizza picker opens on. */
  categoryQueryName?: string;
  /** Cards that add one product straight to the bill. */
  directProductName?: string;
  directProductSKU?: string;
  icon: LucideIcon;
  badge: string;
  desc: string;
  /** Shown until the products are loaded. */
  fromPrice: string;
  gradient: string;
  isPizza: boolean;
}

export const CATEGORY_CARDS: CategoryCardConfig[] = [
  {
    id: 'cat-pizza',
    name: 'Pizza',
    categoryQueryName: 'Pizza',
    icon: Pizza,
    badge: 'All Pizza Types',
    desc: 'Urban Special, Urban, Square & Stuffer pizzas',
    fromPrice: 'Rs. 500',
    gradient: 'from-amber-600 via-amber-500 to-red-600',
    isPizza: true,
  },
  {
    id: 'cat-pasta',
    name: 'Pasta',
    slug: 'pasta',
    icon: CookingPot,
    badge: 'Half & Full',
    desc: 'Special Pasta, Creamy Pasta & Crunchy Pasta',
    fromPrice: 'Rs. 450',
    gradient: 'from-purple-700 via-purple-600 to-indigo-600',
    isPizza: false,
  },
  {
    id: 'cat-sandwiches',
    name: 'Sandwiches',
    slug: 'sandwiches',
    icon: Sandwich,
    badge: 'With Fries',
    desc: 'Special, Creamy, Crunchy & Grilled Sandwiches',
    fromPrice: 'Rs. 800',
    gradient: 'from-emerald-700 via-emerald-600 to-teal-600',
    isPizza: false,
  },
  {
    id: 'cat-burgers',
    name: 'Burgers',
    slug: 'burgers',
    icon: Beef,
    badge: 'With Fries',
    desc: 'Petty, Special (Zinger), Grilled & Double Decker Burgers',
    fromPrice: 'Rs. 300',
    gradient: 'from-orange-700 via-red-600 to-amber-600',
    isPizza: false,
  },
  {
    id: 'cat-platter',
    name: 'Urban Special Platter',
    directProductName: 'Urban Special Platter',
    directProductSKU: 'PLAT-001',
    slug: 'urban-special-platter',
    icon: UtensilsCrossed,
    badge: 'Combo Deal',
    desc: '4Pcs Spin Roll + 6Pcs Oven Baked Wings + Fries',
    fromPrice: 'Rs. 850',
    gradient: 'from-yellow-600 via-amber-600 to-orange-600',
    isPizza: false,
  },
  {
    id: 'cat-wings',
    name: 'Wings',
    slug: 'wings',
    icon: Drumstick,
    badge: '6 & 12 Pcs',
    desc: 'Oven Baked Wings and Hot Wings',
    fromPrice: 'Rs. 400',
    gradient: 'from-rose-700 via-pink-600 to-red-600',
    isPizza: false,
  },
  {
    id: 'cat-nuggets',
    name: 'Nuggets',
    slug: 'nuggets',
    icon: Drumstick,
    badge: '6 & 12 Pcs',
    desc: 'Crispy chicken nuggets',
    fromPrice: 'Rs. 350',
    gradient: 'from-amber-700 via-orange-600 to-red-600',
    isPizza: false,
  },
  {
    id: 'cat-spin-rolls',
    name: 'Spin Rolls',
    slug: 'spin-rolls',
    icon: Croissant,
    badge: '4 Pcs Deals',
    desc: 'Chicken, Behari, Malai Boti & Special Spin Rolls',
    fromPrice: 'Rs. 450',
    gradient: 'from-blue-700 via-indigo-600 to-violet-600',
    isPizza: false,
  },
  {
    id: 'cat-loaded-fries',
    name: 'Loaded Fries',
    directProductName: 'Loaded Fries',
    directProductSKU: 'FRIE-002',
    icon: Popcorn,
    badge: 'Loaded',
    desc: 'Loaded Fries',
    fromPrice: 'Rs. 800',
    gradient: 'from-yellow-600 via-amber-500 to-orange-600',
    isPizza: false,
  },
  {
    id: 'cat-mayo-garlic-fries',
    name: 'Mayo Garlic Fries',
    directProductName: 'Mayo Garlic Fries',
    directProductSKU: 'FRIE-003',
    icon: Popcorn,
    badge: 'Mayo Garlic',
    desc: 'Mayo Garlic Fries',
    fromPrice: 'Rs. 350',
    gradient: 'from-amber-700 via-yellow-600 to-orange-600',
    isPizza: false,
  },
  {
    id: 'cat-dip-sauce',
    name: 'Dip Sauce',
    icon: Soup,
    badge: 'Extra',
    desc: 'Dip Sauce',
    fromPrice: 'Rs. 50',
    gradient: 'from-violet-700 via-purple-600 to-fuchsia-600',
    isPizza: false,
  },
  {
    id: 'cat-beverages',
    name: 'Drinks',
    slug: 'beverages',
    icon: CupSoda,
    badge: 'Drinks & Water',
    desc: 'Soft Drinks (250ml, 500ml, 1L, 1.5L) & Mineral Water',
    fromPrice: 'Rs. 70',
    gradient: 'from-cyan-700 via-blue-600 to-indigo-600',
    isPizza: false,
  },
];

export interface DisplayCard extends CategoryCardConfig {
  image?: string | null;
  /** Category this card filters the grid to ('all' when none matches). */
  categoryId: string;
  /** The product a direct-add card puts on the bill. */
  directProduct?: ProductItem;
}

/** A category id by slug or name, or 'all'. */
export function findCategoryId(categories: CategoryItem[], slugOrName: string) {
  const match = categories.find(
    (c) => c.slug === slugOrName || c.name.toLowerCase() === slugOrName.toLowerCase(),
  );
  return match ? match.id : 'all';
}

/** The cards with live names, pictures and "starting from" prices from the menu. */
export function buildDisplayCards(
  categories: CategoryItem[],
  products: ProductItem[],
): DisplayCard[] {
  return CATEGORY_CARDS.map((card) => {
    const category = categories.find(
      (item) => item.slug === card.slug || item.name.toLowerCase() === card.name.toLowerCase(),
    );
    const directProduct = card.directProductSKU
      ? products.find((product) => product.SKU === card.directProductSKU) ||
        products.find((product) => product.name === card.directProductName)
      : undefined;
    const cardProducts = directProduct
      ? [directProduct]
      : card.isPizza
        ? products.filter((product) => product.isPizza)
        : products.filter((product) => product.categoryId === category?.id);
    const lowestPrice = cardProducts.length
      ? Math.min(...cardProducts.map((product) => product.basePrice))
      : null;

    return {
      ...card,
      name: directProduct ? displayProductName(directProduct.name) : category?.name || card.name,
      desc: directProduct?.description || category?.description || card.desc,
      fromPrice: lowestPrice === null ? card.fromPrice : formatCurrency(lowestPrice),
      image: directProduct?.image || category?.image,
      categoryId: findCategoryId(categories, card.slug || card.name),
      directProduct,
    };
  });
}
