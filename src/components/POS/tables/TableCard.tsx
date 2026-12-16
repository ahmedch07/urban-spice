'use client';

import { ChevronRight, Clock, Plus, UtensilsCrossed } from 'lucide-react';
import type { RestaurantTableItem } from '@/lib/types';
import { formatCurrency, formatShortTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface TableCardProps {
  table: RestaurantTableItem;
  isSelected: boolean;
  /** Called for a table that can be used: free, or occupied with an open bill. */
  onPick: (table: RestaurantTableItem) => void;
}

/** One table on the floor plan: seats, status, and the open bill if it has one. */
export function TableCard({ table, isSelected, onPick }: TableCardProps) {
  const isOccupied = table.status === 'OCCUPIED';
  const isReserved = table.status === 'RESERVED';
  const isUnavailable = !table.active || isReserved;
  const activeOrder = table.activeOrder;

  return (
    <div
      onClick={() => {
        if (!isUnavailable) onPick(table);
      }}
      className={`${isUnavailable ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'} rounded-2xl p-4 border transition-all duration-200 relative flex flex-col justify-between group select-none ${
        isSelected
          ? 'bg-amber-500/10 border-amber-500 shadow-xl shadow-amber-500/10 ring-1 ring-amber-500'
          : isOccupied
            ? 'bg-slate-950/90 border-amber-500/40 hover:border-amber-400 hover:bg-slate-950 shadow-md'
            : isReserved
              ? 'bg-violet-950/20 border-violet-500/40'
              : 'bg-slate-950/70 border-slate-800/80 hover:border-emerald-500/70 hover:bg-slate-900/90 shadow-sm'
      }`}
    >
      {/* Top Row: Table Name & Status Indicator */}
      <div className="flex items-start justify-between gap-1.5 mb-3">
        <div>
          <div className="flex items-center space-x-1.5">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-100 tracking-tight truncate max-w-[130px]">
              {table.name}
            </h3>
          </div>

          {/* Capacity visual dots & seat count */}
          <div className="flex items-center space-x-1.5 mt-1">
            <div className="flex items-center space-x-0.5">
              {Array.from({
                length: Math.min(table.capacity, 8),
              }).map((_, i) => (
                <span
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full ${
                    isOccupied
                      ? 'bg-amber-400/60'
                      : isReserved
                        ? 'bg-violet-400/60'
                        : 'bg-emerald-400/60'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-medium text-slate-400 font-mono">
              {table.capacity} Seats
            </span>
          </div>
        </div>

        {/* Status Chip Badge */}
        <Badge
          variant={isOccupied ? 'warning' : isReserved ? 'secondary' : 'success'}
          className="shrink-0 flex items-center space-x-1"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isOccupied
                ? 'bg-amber-400'
                : isReserved
                  ? 'bg-violet-400'
                  : 'bg-emerald-400 animate-pulse'
            }`}
          />
          <span>
            {isOccupied
              ? 'Occupied'
              : isReserved
                ? 'Reserved'
                : table.active
                  ? 'Available'
                  : 'Inactive'}
          </span>
        </Badge>
      </div>

      {/* Middle / Bottom Content Slot */}
      {isOccupied && activeOrder ? (
        <div className="pt-2.5 border-t border-slate-800/90 space-y-2 bg-slate-900/40 -mx-4 -mb-4 p-3 rounded-b-2xl">
          {/* Order & Bill Overview */}
          <div className="flex justify-between items-baseline">
            <span className="text-[10px] text-slate-400 font-mono">{activeOrder.invoiceNo}</span>
            <span className="font-extrabold text-sm text-amber-400 font-mono">
              {formatCurrency(activeOrder.grandTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span className="flex items-center space-x-1">
              <UtensilsCrossed className="w-3 h-3 text-slate-500" />
              <span>{activeOrder.items?.length || 0} Items</span>
            </span>
            {activeOrder.createdAt && (
              <span className="flex items-center space-x-1 font-mono text-slate-400">
                <Clock className="w-3 h-3 text-amber-400/70" />
                <span>{formatShortTime(activeOrder.createdAt)}</span>
              </span>
            )}
          </div>

          {/* Action prompt */}
          <div className="pt-1.5 flex items-center justify-between text-[11px] font-bold text-amber-400 group-hover:text-amber-300 transition-colors">
            <span>Reopen Tab & Append</span>
            <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
      ) : (
        <div
          className={`pt-2.5 border-t border-slate-800/60 flex items-center justify-between text-xs font-bold ${isReserved ? 'text-violet-400' : !table.active ? 'text-slate-500' : 'text-emerald-400 group-hover:text-emerald-300'} transition-colors`}
        >
          <span>
            {isReserved
              ? 'Reserved — unavailable'
              : !table.active
                ? 'Inactive — unavailable'
                : 'Select Table'}
          </span>
          <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            {isReserved ? <Clock className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          </div>
        </div>
      )}
    </div>
  );
}
