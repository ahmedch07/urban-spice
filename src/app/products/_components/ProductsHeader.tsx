'use client';

import { Button } from '@/components/ui/button';
import { Package, Plus, FolderPlus } from 'lucide-react';

interface ProductsHeaderProps {
  productCount: number;
  categoryCount: number;
  onOpenCategories: () => void;
  onAddProduct: () => void;
}

export function ProductsHeader({
  productCount,
  categoryCount,
  onOpenCategories,
  onAddProduct,
}: ProductsHeaderProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
      <div className="flex items-center space-x-3">
        <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
          <Package className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-100">Store Products & Menu Items</h2>
          <p className="text-xs text-slate-400">
            {productCount} Products registered across {categoryCount} Categories.
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <Button variant="secondary" onClick={() => onOpenCategories()} className="space-x-1.5">
          <FolderPlus className="w-4 h-4 text-amber-400" />
          <span>Categories</span>
        </Button>
        <Button variant="default" onClick={() => onAddProduct()} className="space-x-1.5">
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </Button>
      </div>
    </div>
  );
}
