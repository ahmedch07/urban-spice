import { ArrowRight } from 'lucide-react';
import { getCategoryBucket } from './menu-utils';
import { ProductImage } from './product-image';
import type { Flavor, Product } from './types';

export type CategoryCard = { id: string; name: string; itemCount: number };

const categoryDescriptions: Record<string, string> = {
  pizza: 'Freshly prepared pizzas',
  pasta: 'Handcrafted pasta favourites',
  burgers: 'Loaded burgers and bites',
  sandwiches: 'Fresh sandwiches and wraps',
  fries: 'Sides and loaded fries',
  'spin-rolls': 'Crispy spin rolls',
  wings: 'Oven baked and hot wings',
  nuggets: 'Crispy chicken nuggets',
  dips: 'Sauces and dips',
  other: 'Urban Special Platter & Deals',
};

type CategoryCardsProps = {
  categories: CategoryCard[];
  products: Product[];
  flavors: Flavor[];
  onSelect: (categoryId: string) => void;
};

/**
 * First photo for a category; pizzas take theirs from the flavours, Chicken Tikka first.
 * With no product photo it tries public/categories/<id>.jpg, and the placeholder shows if that is missing.
 */
function categoryPhoto(categoryId: string, products: Product[], flavors: Flavor[]) {
  if (categoryId === 'pizza') {
    const flavor =
      flavors.find((item) => item.image && /tikka/i.test(item.name)) ??
      flavors.find((item) => item.image);
    if (flavor?.image) return flavor.image;
  }
  return (
    products.find(
      (product) => product.image && getCategoryBucket(product.category?.name || '') === categoryId,
    )?.image ?? `/categories/${categoryId}.jpg`
  );
}

export function CategoryCards({ categories, products, flavors, onSelect }: CategoryCardsProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {categories.map((category) => {
        const photo = categoryPhoto(category.id, products, flavors);
        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelect(category.id)}
            className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-left transition duration-200 hover:border-[#78001b]/30 hover:shadow-lg hover:shadow-stone-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78001b] focus-visible:ring-offset-2"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
              <ProductImage
                src={photo}
                alt={category.name}
                className="transition duration-500 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-xl font-black tracking-tight text-[#4a0a18]">
                  {category.name}
                </h3>
                <span className="shrink-0 text-sm font-semibold text-stone-500">
                  {category.itemCount} {category.itemCount === 1 ? 'item' : 'items'}
                </span>
              </div>
              <p className="mt-1 text-sm text-stone-500">
                {categoryDescriptions[category.id] ?? 'Cold drinks and beverages'}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#78001b]">
                View {category.name}
                <ArrowRight
                  aria-hidden
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                />
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
