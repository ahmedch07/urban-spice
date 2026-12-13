import { describe, expect, it } from 'vitest';
import type { Product } from '@/components/landing/types';
import {
  normalizeSearchQuery,
  rankProducts,
  scoreProduct,
  SEARCH_MAX_QUERY_LENGTH,
  searchTerms,
} from '@/lib/public-menu-search';

const product = (name: string, category: string, description = ''): Product => ({
  id: name,
  name,
  basePrice: 100,
  description,
  image: null,
  isPizza: false,
  categoryId: category,
  category: { name: category },
});

describe('normalizeSearchQuery', () => {
  it('trims, collapses spaces and caps length', () => {
    expect(normalizeSearchQuery('  chicken   tikka ')).toBe('chicken tikka');
    expect(normalizeSearchQuery('x'.repeat(200))).toHaveLength(SEARCH_MAX_QUERY_LENGTH);
  });

  it('treats non-strings as empty', () => {
    expect(normalizeSearchQuery(null)).toBe('');
    expect(normalizeSearchQuery(['a'])).toBe('');
  });
});

describe('searchTerms', () => {
  it('lowercases and removes duplicate words', () => {
    expect(searchTerms('Chicken chicken Wings')).toEqual(['chicken', 'wings']);
  });
});

describe('ranking', () => {
  const wings = product('Hot Wings', 'Wings', 'Spicy chicken wings');
  const burger = product('Chicken Burger', 'Burgers', 'Crispy fillet');
  const tikka = product('Chicken Tikka', 'Pizza');
  const fries = product('Loaded Fries', 'Fries', 'Topped with chicken chunks');

  it('puts names starting with the query first', () => {
    const ranked = rankProducts([fries, wings, tikka, burger], 'chicken');
    expect(ranked.map((p) => p.name)).toEqual([
      'Chicken Burger',
      'Chicken Tikka',
      'Hot Wings',
      'Loaded Fries',
    ]);
  });

  it('scores an exact name above a prefix match', () => {
    expect(scoreProduct(tikka, 'chicken tikka')).toBeGreaterThan(
      scoreProduct(product('Chicken Tikka Special', 'Pizza'), 'chicken tikka'),
    );
  });

  it('scores a category hit above a description-only hit', () => {
    expect(scoreProduct(wings, 'wings')).toBeGreaterThan(scoreProduct(fries, 'chunks'));
  });
});
