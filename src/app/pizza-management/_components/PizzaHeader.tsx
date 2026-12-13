'use client';

import { Button } from '@/components/ui/button';
import { Pizza, Plus } from 'lucide-react';
import type { GenericItemType, PizzaTab } from './types';

interface PizzaHeaderProps {
  activeTab: PizzaTab;
  onAddFlavor: () => void;
  onAddSize: () => void;
  onAddGeneric: (type: GenericItemType) => void;
}

export function PizzaHeader({ activeTab, onAddFlavor, onAddSize, onAddGeneric }: PizzaHeaderProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shrink-0">
          <Pizza className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-slate-100">
            Pizza Engine Configuration
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Configure size-wise pricing matrix, flavors, gourmet crusts, and extra toppings.
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-2 w-full sm:w-auto">
        {activeTab === 'flavors' && (
          <Button
            variant="default"
            onClick={() => onAddFlavor()}
            className="space-x-1.5 w-full sm:w-auto justify-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Pizza Flavor</span>
          </Button>
        )}
        {activeTab === 'sizes' && (
          <Button
            variant="default"
            onClick={() => onAddSize()}
            className="space-x-1.5 w-full sm:w-auto justify-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Pizza Size</span>
          </Button>
        )}
        {activeTab === 'crusts' && (
          <Button
            variant="default"
            onClick={() => onAddGeneric('crust')}
            className="space-x-1.5 w-full sm:w-auto justify-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Crust Type</span>
          </Button>
        )}
        {activeTab === 'toppings' && (
          <Button
            variant="default"
            onClick={() => onAddGeneric('topping')}
            className="space-x-1.5 w-full sm:w-auto justify-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Topping</span>
          </Button>
        )}
      </div>
    </div>
  );
}
