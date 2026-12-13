'use client';

import { Armchair } from 'lucide-react';
import type { RestaurantTableItem } from '@/lib/types';

interface TableQuickBarProps {
  tables: RestaurantTableItem[];
  selectedTable: RestaurantTableItem | null;
  activeOrderId: string | null;
  onOpenTableModal: () => void;
}

/** Top quick-access bar: table picker button, active tab badge and table counts. */
export default function TableQuickBar({
  tables,
  selectedTable,
  activeOrderId,
  onOpenTableModal,
}: TableQuickBarProps) {
  return (
    <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center space-x-2.5 overflow-x-auto py-0.5">
        <button
          onClick={onOpenTableModal}
          className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 shrink-0 transition-all"
        >
          <Armchair className="w-4 h-4" />
          <span>{selectedTable ? selectedTable.name : 'Choose Table'}</span>
        </button>

        {selectedTable && (
          <div className="flex items-center space-x-1.5 px-3 py-1 bg-slate-950 border border-slate-800 rounded-xl text-xs shrink-0">
            <span className="text-slate-400 font-medium">Active Dining:</span>
            <span className="font-bold text-amber-400 font-mono">{selectedTable.name}</span>
            {activeOrderId && (
              <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] font-bold rounded">
                Open Tab
              </span>
            )}
          </div>
        )}
      </div>

      <div className="hidden sm:flex items-center space-x-3 text-xs text-slate-400">
        <span className="flex items-center space-x-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>{tables.filter((t) => t.status === 'AVAILABLE').length} Tables Free</span>
        </span>
        <span className="flex items-center space-x-1">
          <span className="w-2 h-2 rounded-full bg-amber-400"></span>
          <span>{tables.filter((t) => t.status === 'OCCUPIED').length} Dining</span>
        </span>
      </div>
    </div>
  );
}
