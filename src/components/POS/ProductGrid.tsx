'use client';

import { useMemo } from 'react';
import { Layers, Package, Pizza, Search } from 'lucide-react';
import { displayProductName } from '@/lib/utils';
import type { CategoryItem, ProductItem } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { buildDisplayCards, type DisplayCard } from './product-grid/category-cards';
import { CategoryCard } from './product-grid/CategoryCard';
import { ProductTile } from './product-grid/ProductTile';

interface ProductGridProps {
  categories?: CategoryItem[];
  products: ProductItem[];
  selectedCategory?: string;
  onSelectCategory?: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: ProductItem) => void;
  onConfigurePasta: (product: ProductItem) => void;
  onConfigureSandwich: (product: ProductItem) => void;
  onConfigureBurger: (product: ProductItem) => void;
  onConfigureLoadedFries: (product: ProductItem) => void;
  onAddDipSauce: () => void;
  onConfigureDrinks: () => void;
  onOpenPizzaModalWithCategory: (categoryName: string, flavorName?: string) => void;
}

export default function ProductGrid({
  categories = [],
  products,
  selectedCategory = 'all',
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onSelectProduct,
  onConfigurePasta,
  onConfigureSandwich,
  onConfigureBurger,
  onConfigureLoadedFries,
  onAddDipSauce,
  onConfigureDrinks,
  onOpenPizzaModalWithCategory,
}: ProductGridProps) {
  const displayCards = useMemo(
    () => buildDisplayCards(categories, products),
    [categories, products],
  );

  /** What a category card or tab does: open a picker, add one item, or filter the grid. */
  const openCard = (card: DisplayCard) => {
    if (card.isPizza) onOpenPizzaModalWithCategory(card.categoryQueryName || card.name);
    else if (card.id === 'cat-dip-sauce') onAddDipSauce();
    else if (card.id === 'cat-beverages') onConfigureDrinks();
    else if (card.directProductName) {
      if (!card.directProduct) return;
      if (card.directProductName === 'Loaded Fries') onConfigureLoadedFries(card.directProduct);
      else onSelectProduct(card.directProduct);
    } else onSelectCategory?.(card.categoryId);
  };

  /** What tapping an item does: its picker, or straight onto the bill. */
  const openProduct = (product: ProductItem) => {
    const slug = product.category?.slug;
    if (product.isPizza)
      onOpenPizzaModalWithCategory(
        product.category?.name || 'Urban Pizza',
        displayProductName(product.name),
      );
    else if (slug === 'pasta') onConfigurePasta(product);
    else if (slug === 'sandwiches') onConfigureSandwich(product);
    else if (slug === 'burgers') onConfigureBurger(product);
    else if (product.name === 'Loaded Fries') onConfigureLoadedFries(product);
    else onSelectProduct(product);
  };

  const isMainOverview = selectedCategory === 'all' && searchQuery.trim() === '';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-950 p-4 space-y-4 select-none">
      {/* Top Bar: Search Input */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            type="text"
            id="pos-search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search items by name, SKU or flavor (e.g. Malai Boti, Wings, Can)... (F2)"
            className="h-auto bg-slate-900 py-2.5 pl-11 pr-4 font-sans text-sm shadow-inner"
          />
        </div>

        {/* Top Horizontal Category Selector Tabs Bar */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-slate-800">
          <button
            onClick={() => onSelectCategory && onSelectCategory('all')}
            className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all flex items-center space-x-1.5 shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 scale-105'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Main Categories Overview</span>
          </button>

          {displayCards.map((card) => {
            const isActive = selectedCategory === card.categoryId;
            return (
              <button
                key={card.id}
                onClick={() => openCard(card)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all flex items-center space-x-1.5 shrink-0 ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 scale-105'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-400 hover:bg-slate-800'
                }`}
              >
                {card.isPizza && <Pizza className="w-3.5 h-3.5" />}
                <span>{card.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main View Mode 1: High Level Category Cards Overview (Default Clean POS Main Screen) */}
      {isMainOverview ? (
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-1 xl:grid-cols-3 gap-4">
            {displayCards.map((card) => (
              <CategoryCard key={card.id} card={card} onOpen={() => openCard(card)} />
            ))}
          </div>
        </div>
      ) : (
        /* Main View Mode 2: Detailed Items Grid for Filtered Category or Search Results */
        <div className="flex-1 overflow-y-auto pr-1">
          {products.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-500 space-y-2">
              <Package className="w-12 h-12 stroke-1 text-slate-600" />
              <p className="text-sm font-semibold">
                Is category ya search query mein koi item nahi mila
              </p>
              <button
                onClick={() => onSelectCategory && onSelectCategory('all')}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800 text-amber-400 font-bold text-xs rounded-xl"
              >
                Back to All Categories
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {products.map((product) => (
                <ProductTile
                  key={product.id}
                  product={product}
                  onOpen={() => openProduct(product)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
