import { Plus, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductImage } from './product-image';
import type { Product } from './types';

const formatMoney = (value: number) => `Rs. ${Math.round(value).toLocaleString()}`;

type ProductGridProps = {
  products: Product[];
  onAdd: (product: Product) => void;
  onCustomize: (product: Product) => void;
};

export function ProductGrid({ products, onAdd, onCustomize }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-[1.5rem] border border-dashed border-stone-300 bg-white/70 p-8 text-center text-sm text-stone-500 shadow-sm">
        No items found in this category yet.
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <article
          key={product.id}
          className="group flex flex-col overflow-hidden rounded-[1.5rem] border border-stone-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-900/10"
        >
          <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
            <ProductImage
              src={product.image}
              alt={product.name}
              label="Urban Spice"
              className="transition duration-500 group-hover:scale-105"
            />
            {product.isPizza && (
              <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#78001b] shadow-md">
                Customize
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#a4854f]">
              {product.category?.name || 'Urban Spice'}
            </p>
            <h3
              title={product.name}
              className="mt-1.5 truncate text-base font-black tracking-tight text-[#4a0a18]"
            >
              {product.name}
            </h3>
            <p className="mb-4 mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-stone-500">
              {product.description || 'Freshly prepared Urban Spice favourite.'}
            </p>
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-stone-100 pt-3">
              <strong className="text-base text-[#4a0a18]">
                {product.isPizza ? 'From ' : ''}
                {formatMoney(product.basePrice)}
              </strong>
              <Button
                type="button"
                size="icon"
                className="h-9 w-9 rounded-full bg-[#78001b] text-white shadow-sm hover:bg-[#5c0014]"
                onClick={() => (product.isPizza ? onCustomize(product) : onAdd(product))}
                aria-label={
                  product.isPizza ? `Customize ${product.name}` : `Add ${product.name} to order`
                }
              >
                {product.isPizza ? (
                  <SlidersHorizontal className="h-4 w-4" />
                ) : (
                  <Plus className="h-5 w-5" />
                )}
              </Button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
