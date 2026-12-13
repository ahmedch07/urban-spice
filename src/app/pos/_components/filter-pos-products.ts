import type { ProductItem } from '@/lib/types';
import { displayProductName } from '@/lib/utils';

/** Category "chips" that actually select a single product by name. */
const PRODUCT_NAME_FILTERS: Record<string, string> = {
  'fries-loaded': 'Loaded Fries',
  'fries-mayo-garlic': 'Mayo Garlic Fries',
};

const PASTA_ORDER = [
  'Special Pasta (Half)',
  'Special Pasta (Full)',
  'Creamy Pasta (Half)',
  'Creamy Pasta (Full)',
  'Crunchy Pasta (Full)',
];
const SANDWICH_ORDER = [
  'Special Sandwich (with Fries)',
  'Creamy Sandwich (with Fries)',
  'Crunchy Sandwich (with Fries)',
  'Grilled Sandwich (with Fries)',
];
const BURGER_ORDER = [
  'Petty Burger (with Fries)',
  'Special (Zinger) Burger (with Fries)',
  'Grilled Burger (with Fries)',
  'Double Decker Burger (with Fries)',
];

/**
 * Filter the POS catalog by selected category and search text, then apply the
 * fixed menu ordering for pasta, sandwiches and burgers.
 */
export function filterPosProducts(
  products: readonly ProductItem[],
  selectedCategory: string,
  searchQuery: string,
): ProductItem[] {
  const productNameFilter = PRODUCT_NAME_FILTERS[selectedCategory];

  const filteredProducts = products.filter((p) => {
    const matchCat = productNameFilter
      ? p.name === productNameFilter
      : selectedCategory === 'all' ||
        p.categoryId === selectedCategory ||
        p.category?.id === selectedCategory ||
        p.category?.name.toLowerCase() === selectedCategory.toLowerCase();

    const matchSearch =
      !searchQuery.trim() ||
      displayProductName(p.name).toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.SKU.toLowerCase().includes(searchQuery.toLowerCase());

    return matchCat && matchSearch && p.name.toLowerCase() !== 'simple fries';
  });

  return filteredProducts.sort((a, b) => {
    const aName = displayProductName(a.name);
    const bName = displayProductName(b.name);
    if (a.category?.slug === 'pasta' && b.category?.slug === 'pasta') {
      return PASTA_ORDER.indexOf(aName) - PASTA_ORDER.indexOf(bName);
    }
    if (a.category?.slug === 'sandwiches' && b.category?.slug === 'sandwiches') {
      return SANDWICH_ORDER.indexOf(aName) - SANDWICH_ORDER.indexOf(bName);
    }
    if (a.category?.slug === 'burgers' && b.category?.slug === 'burgers') {
      return BURGER_ORDER.indexOf(aName) - BURGER_ORDER.indexOf(bName);
    }
    return 0;
  });
}
