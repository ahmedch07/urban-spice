'use client';

import type { PizzaTab } from './types';

interface PizzaTabsProps {
  activeTab: PizzaTab;
  onChange: (tab: PizzaTab) => void;
  counts: Record<PizzaTab, number>;
}

const TABS: { key: PizzaTab; fullLabel: string; shortLabel: string }[] = [
  { key: 'flavors', fullLabel: 'Pizza Flavors & Size Matrix', shortLabel: 'Flavors & Sizes' },
  { key: 'sizes', fullLabel: 'Pizza Sizes', shortLabel: 'Sizes' },
  { key: 'crusts', fullLabel: 'Crust Types', shortLabel: 'Crusts' },
  { key: 'toppings', fullLabel: 'Extra Toppings', shortLabel: 'Toppings' },
];

export function PizzaTabs({ activeTab, onChange, counts }: PizzaTabsProps) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto scrollbar-none">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 shrink-0 whitespace-nowrap ${
            activeTab === tab.key
              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-slate-900 text-slate-400 hover:text-slate-100 hover:bg-slate-800'
          }`}
        >
          <span className="hidden sm:inline">{tab.fullLabel}</span>
          <span className="sm:hidden">{tab.shortLabel}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
              activeTab === tab.key
                ? 'bg-slate-950 text-amber-400 font-bold'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {counts[tab.key]}
          </span>
        </button>
      ))}
    </div>
  );
}
