'use client';

import { Package, Layers } from 'lucide-react';
import type { CategoryItem } from '@/lib/types';

/** Categories from the API may include a product count. */
type CategoryWithCount = CategoryItem & { _count?: { products?: number } };

interface CategoryRibbonProps {
  categories: CategoryWithCount[];
  onSelect: (category: CategoryItem) => void;
}

export function CategoryRibbon({ categories, onSelect }: CategoryRibbonProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          <span>Active Menu Categories</span>
        </span>
      </div>
      <div className="flex items-center space-x-3 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((c) => (
          <div
            key={c.id}
            onClick={() => onSelect(c)}
            className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 p-3 rounded-xl flex items-center space-x-3 shrink-0 cursor-pointer group transition"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
              {c.image ? (
                <img src={c.image} alt={c.name} className="w-full h-full object-cover" />
              ) : (
                <Package className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition" />
              )}
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-200 group-hover:text-amber-400 transition">
                {c.name}
              </h4>
              <span className="text-[10px] text-slate-500 font-mono">
                {c._count?.products || 0} items
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
