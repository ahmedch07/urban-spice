'use client';

import { useState, useMemo } from 'react';
import { X, Armchair, RefreshCw, Search } from 'lucide-react';
import { OrderRecord, RestaurantTableItem } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TableCard } from './tables/TableCard';
import { TableFilterPills, type TableFilter } from './tables/TableFilterPills';

interface TableSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  tables: RestaurantTableItem[];
  selectedTableId?: string | null;
  onSelectTable: (table: RestaurantTableItem) => void;
  onReopenOrder?: (table: RestaurantTableItem, activeOrder: OrderRecord) => void;
  onRefreshTables?: () => Promise<void>;
}

export default function TableSelectorModal({
  isOpen,
  onClose,
  tables,
  selectedTableId,
  onSelectTable,
  onReopenOrder,
  onRefreshTables,
}: TableSelectorModalProps) {
  const [filter, setFilter] = useState<TableFilter>('ALL');
  const [search, setSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const counts = useMemo(() => {
    const count = (status: RestaurantTableItem['status']) =>
      tables.filter((t) => t.status === status).length;
    return {
      ALL: tables.length,
      AVAILABLE: count('AVAILABLE'),
      OCCUPIED: count('OCCUPIED'),
      RESERVED: count('RESERVED'),
    };
  }, [tables]);

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      const matchesFilter = filter === 'ALL' || t.status === filter;
      const matchesSearch =
        !search.trim() ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        String(t.number).includes(search);
      return matchesFilter && matchesSearch;
    });
  }, [tables, filter, search]);

  if (!isOpen) return null;

  const handlePick = (table: RestaurantTableItem) => {
    if (table.status === 'OCCUPIED' && table.activeOrder && onReopenOrder) {
      onReopenOrder(table, table.activeOrder);
    } else {
      onSelectTable(table);
    }
    onClose();
  };

  const handleRefresh = async () => {
    if (!onRefreshTables) return;
    setIsRefreshing(true);
    try {
      await onRefreshTables();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/95 shrink-0">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center border border-amber-500/30 shadow-inner">
              <Armchair className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-xl font-extrabold text-slate-100 tracking-tight">
                  Dining Table Floor Management
                </h2>
                <Badge variant="warning" className="hidden sm:inline-flex">
                  Dine-In
                </Badge>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Pick a free table to start a new dining order or reopen an active bill
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {onRefreshTables && (
              <Button
                variant="outline"
                size="icon"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="rounded-xl border-slate-800 bg-slate-950 hover:bg-slate-800"
                title="Refresh Table Floor"
              >
                <RefreshCw
                  className={`w-4 h-4 text-amber-400 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              onClick={onClose}
              className="rounded-xl border-slate-800 bg-slate-950 hover:bg-slate-800"
              title="Close Modal"
            >
              <X className="w-5 h-5 text-slate-300" />
            </Button>
          </div>
        </div>

        {/* Filter Bar & Search Controls */}
        <div className="p-3.5 sm:p-4 border-b border-slate-800/90 bg-slate-950/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <TableFilterPills value={filter} counts={counts} onChange={setFilter} />

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search table or slot #..."
              className="pl-9 bg-slate-900 border-slate-800 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Table Slot Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {filteredTables.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center space-y-2 text-slate-500">
              <Armchair className="w-12 h-12 stroke-[1.2] text-slate-600" />
              <p className="text-sm font-semibold text-slate-400">
                No tables match your search or filter
              </p>
              <p className="text-xs text-slate-600">Try selecting a different status tab above</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {filteredTables.map((table) => (
                <TableCard
                  key={table.id}
                  table={table}
                  isSelected={selectedTableId === table.id}
                  onPick={handlePick}
                />
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shadow-sm shadow-emerald-500/50"></span>
              <span className="font-semibold text-slate-300">Available ({counts.AVAILABLE})</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block"></span>
              <span className="font-semibold text-slate-300">Reserved ({counts.RESERVED})</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block shadow-sm shadow-amber-500/50"></span>
              <span className="font-semibold text-slate-300">Occupied ({counts.OCCUPIED})</span>
            </span>
          </div>

          <Button variant="secondary" size="sm" onClick={onClose} className="rounded-xl px-5">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
