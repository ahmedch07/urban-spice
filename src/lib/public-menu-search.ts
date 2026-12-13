import { collection, containsInsensitive } from '@/lib/db';
import type { Product } from '@/components/landing/types';
import { PUBLIC_PRODUCT_PROJECTION, toPublicProduct } from '@/lib/public-menu';

export const SEARCH_MAX_QUERY_LENGTH = 60;
export const SEARCH_MAX_RESULTS = 40;

/** Trims, collapses spaces and caps the length of what the customer typed. */
export function normalizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, SEARCH_MAX_QUERY_LENGTH);
}

/** Words of the query; each one must appear somewhere in a result. */
export function searchTerms(query: string): string[] {
  return [...new Set(query.toLowerCase().split(' ').filter(Boolean))].slice(0, 6);
}

/**
 * Higher is a better match. A name that starts with the query beats one that
 * only contains it, which beats a category or description hit.
 */
export function scoreProduct(product: Product, query: string): number {
  const q = query.toLowerCase();
  const name = product.name.toLowerCase();
  const category = (product.category?.name ?? '').toLowerCase();
  const description = (product.description ?? '').toLowerCase();
  const terms = searchTerms(query);

  let score = 0;
  if (name === q) score += 200;
  if (name.startsWith(q)) score += 100;
  else if (name.split(/\s+/).some((word) => word.startsWith(q))) score += 80;
  else if (name.includes(q)) score += 60;
  score += terms.filter((term) => name.includes(term)).length * 15;
  if (terms.some((term) => category.includes(term))) score += 20;
  if (terms.some((term) => description.includes(term))) score += 5;
  return score;
}

export function rankProducts(products: Product[], query: string): Product[] {
  return products
    .map((product) => ({ product, score: scoreProduct(product, query) }))
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
    .map(({ product }) => product);
}

export type MenuSearchResult = { query: string; total: number; results: Product[] };

/**
 * Searches active products of active categories by name, description and
 * category name. Every word of the query has to match one of those.
 */
export async function searchPublicMenu(rawQuery: unknown): Promise<MenuSearchResult> {
  const query = normalizeSearchQuery(rawQuery);
  const terms = searchTerms(query);
  if (terms.length === 0) return { query, total: 0, results: [] };

  const categories = await (
    await collection('Category')
  )
    .find({ active: true }, { projection: { _id: 1, name: 1, slug: 1 } })
    .toArray();
  const categoriesById = new Map(categories.map((c) => [c._id.toHexString(), c]));

  const productDocs = await (
    await collection('Product')
  )
    .find(
      {
        active: true,
        categoryId: { $in: categories.map((c) => c._id) },
        $and: terms.map((term) => {
          const matchingCategoryIds = categories
            .filter((c) => c.name.toLowerCase().includes(term))
            .map((c) => c._id);
          return {
            $or: [
              { name: containsInsensitive(term) },
              { description: containsInsensitive(term) },
              { categoryId: { $in: matchingCategoryIds } },
            ],
          };
        }),
      },
      { projection: PUBLIC_PRODUCT_PROJECTION },
    )
    .limit(200)
    .toArray();

  const ranked = rankProducts(
    productDocs.map((p) => toPublicProduct(p, categoriesById.get(p.categoryId.toHexString()))),
    query,
  );
  return { query, total: ranked.length, results: ranked.slice(0, SEARCH_MAX_RESULTS) };
}
