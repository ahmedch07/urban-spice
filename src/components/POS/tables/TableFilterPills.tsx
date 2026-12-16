'use client';

import type { RestaurantTableItem } from '@/lib/types';

export type TableFilter = 'ALL' | RestaurantTableItem['status'];

const FILTERS: Array<{ value: TableFilter; label: string; active: string; dot?: string }> = [
  {
    value: 'ALL',
    label: 'All Tables',
    active: 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20',
  },
  {
    value: 'RESERVED',
    label: 'Reserved',
    active: 'bg-violet-500 text-white shadow-md shadow-violet-500/20',
    dot: 'bg-violet-400',
  },
  {
    value: 'AVAILABLE',
    label: 'Available',
    active: 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20',
    dot: 'bg-emerald-400 animate-pulse',
  },
  {
    value: 'OCCUPIED',
    label: 'Occupied (Dining)',
    active: 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20',
    dot: 'bg-amber-400',
  },
];

interface TableFilterPillsProps {
  value: TableFilter;
  counts: Record<TableFilter, number>;
  onChange: (value: TableFilter) => void;
}

export function TableFilterPills({ value, counts, onChange }: TableFilterPillsProps) {
  return (
    <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
      {FILTERS.map((filter) => (
        <button
          key={filter.value}
          type="button"
          onClick={() => onChange(filter.value)}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center space-x-1.5 ${
            value === filter.value ? filter.active : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {filter.dot && <span className={`w-2 h-2 rounded-full ${filter.dot}`}></span>}
          <span>{filter.label}</span>
          <span className="px-1.5 py-0.2 rounded-md bg-slate-950/30 text-[10px] font-mono">
            {counts[filter.value]}
          </span>
        </button>
      ))}
    </div>
  );
}
