import { SearchX } from 'lucide-react';
import { ProductGrid } from './product-grid';
import type { Product } from './types';
import type { MenuSearchState } from './use-menu-search';

type SearchResultsProps = {
  state: MenuSearchState;
  /** Results with flavour pictures and descriptions filled in. */
  products: Product[];
  onAdd: (product: Product) => void;
  onCustomize: (product: Product) => void;
  onClear: () => void;
};

export function SearchResults({
  state,
  products,
  onAdd,
  onCustomize,
  onClear,
}: SearchResultsProps) {
  if (state.status === 'idle') return null;

  return (
    <div className="space-y-5" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">
            {state.status === 'short'
              ? 'Keep typing to search'
              : state.status === 'loading'
                ? 'Searching…'
                : state.status === 'done'
                  ? `${state.total} ${state.total === 1 ? 'result' : 'results'} for`
                  : 'Search for'}
          </p>
          <h2 className="mt-0.5 text-2xl font-black tracking-tight text-[#4a0a18]">
            “{state.query}”
          </h2>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-[#4a0a18] transition-colors hover:border-[#4a0a18] hover:bg-[#4a0a18] hover:text-white"
        >
          Clear search
        </button>
      </div>

      {state.status === 'loading' && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-[1.5rem] border border-stone-200 bg-white"
            >
              <div className="aspect-[4/3] animate-pulse bg-stone-100" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-1/3 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-stone-100" />
                <div className="h-3 w-full animate-pulse rounded bg-stone-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <p
          className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          role="alert"
        >
          {state.message}. Please try again.
        </p>
      )}

      {state.status === 'done' && products.length === 0 && (
        <div className="rounded-[1.5rem] border border-dashed border-stone-300 bg-white/70 px-6 py-12 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#f6e6d6] text-[#78001b]">
            <SearchX className="h-6 w-6" />
          </div>
          <p className="mt-4 font-black text-[#3d0a16]">Nothing matches “{state.query}”</p>
          <p className="mt-1 text-sm text-stone-500">
            Try another word, like pizza, burger, wings or a flavour name.
          </p>
        </div>
      )}

      {state.status === 'done' && products.length > 0 && (
        <ProductGrid products={products} onAdd={onAdd} onCustomize={onCustomize} />
      )}
    </div>
  );
}
