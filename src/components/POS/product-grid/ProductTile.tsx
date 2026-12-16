import { Package, Pizza } from 'lucide-react';
import { displayProductName, formatCurrency } from '@/lib/utils';
import type { ProductItem } from '@/lib/types';

/** Items that open a picker (size, add-on) instead of going straight onto the bill. */
export function needsConfiguration(product: ProductItem) {
  return (
    product.isPizza ||
    product.name === 'Loaded Fries' ||
    ['pasta', 'sandwiches', 'burgers'].includes(product.category?.slug || '')
  );
}

/** One product in the POS item grid. */
export function ProductTile({ product, onOpen }: { product: ProductItem; onOpen: () => void }) {
  return (
    <div
      onClick={onOpen}
      className="group bg-slate-900 border border-slate-800 hover:border-amber-500/60 rounded-2xl p-3 flex flex-col justify-between cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-amber-500/10 select-none"
    >
      <div>
        <div className="relative w-full h-28 bg-slate-950 rounded-xl overflow-hidden mb-2.5 border border-slate-800/60 flex items-center justify-center">
          {product.image ? (
            <img
              src={product.image}
              alt={displayProductName(product.name)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-700">
              {product.isPizza ? (
                <Pizza className="w-10 h-10 text-amber-500/50" />
              ) : (
                <Package className="w-10 h-10 text-slate-800" />
              )}
              <span className="text-[10px] text-slate-500 mt-1 font-mono uppercase">
                {product.category?.name || 'Item'}
              </span>
            </div>
          )}

          {product.isPizza ? (
            <span className="absolute top-2 right-2 px-2 py-0.5 bg-amber-500 text-slate-950 text-[10px] font-black rounded-md shadow uppercase tracking-wider">
              Pizza
            </span>
          ) : (
            <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-slate-800/80 text-slate-300 text-[9px] font-bold rounded uppercase">
              {product.category?.name?.split(' ')[0]}
            </span>
          )}
        </div>

        <h4 className="font-bold text-xs text-slate-100 line-clamp-1 group-hover:text-amber-400 transition-colors">
          {displayProductName(product.name)}
        </h4>
        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5 font-sans">
          {product.description || `Category: ${product.category?.name}`}
        </p>
      </div>

      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-800/60">
        <div>
          <span className="text-xs text-slate-500 block text-[9px] uppercase font-semibold">
            Price
          </span>
          <span className="text-xs font-black text-amber-400 font-mono">
            {formatCurrency(product.basePrice)}
          </span>
        </div>
        <button className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 group-hover:bg-amber-500 text-amber-400 group-hover:text-slate-950 text-xs font-black transition-all flex items-center space-x-1 shadow">
          <span>{needsConfiguration(product) ? 'Configure' : '+ Add'}</span>
        </button>
      </div>
    </div>
  );
}
