'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { getInventoryColumns } from '@/columns';
import { toast } from '@/components/ui/sonner';
import { Boxes, Plus, AlertTriangle, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import type { InventoryItemRecord } from '@/lib/types';
import { StockAdjustmentModal } from './_components/StockAdjustmentModal';
import { NewIngredientModal } from './_components/NewIngredientModal';

export default function InventoryPage() {
  const router = useRouter();
  const {
    currentUser,
    inventoryItems: contextInventoryItems,
    refreshInventory,
    isGlobalLoading,
  } = useApp();
  const inventoryItems: InventoryItemRecord[] = contextInventoryItems;

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role === 'CASHIER') {
      toast.error('Access Denied: Cashier accounts cannot access Inventory Stock');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);

  // Stock Adjustment Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItemRecord | null>(null);

  // New Raw Material Modal
  const [isNewItemModalOpen, setIsNewItemModalOpen] = useState(false);

  useEffect(() => {
    refreshInventory();
  }, [refreshInventory]);

  const handleOpenAdjustment = (item: InventoryItemRecord) => {
    setSelectedItem(item);
    setIsModalOpen(true);
  };

  const columns = useMemo(
    () =>
      getInventoryColumns({
        onAdjust: handleOpenAdjustment,
      }),
    [],
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      <Sidebar
        userRole={currentUser?.role}
        userName={currentUser?.name}
        userEmail={currentUser?.email}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar title="Real-Time Raw Inventory & Stock Management" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Header Action Banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                <Boxes className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  Ingredient Stock & Recipe Inventory
                </h2>
                <p className="text-xs text-slate-400">
                  Stock levels auto-deduct when pizza or menu orders are prepared.
                </p>
              </div>
            </div>

            <Button
              variant="default"
              onClick={() => setIsNewItemModalOpen(true)}
              className="space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Raw Ingredient</span>
            </Button>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
              <div>
                <span className="text-xs text-slate-400 font-semibold uppercase">
                  Total Tracked Items
                </span>
                <div className="text-2xl font-black text-slate-100 font-mono mt-1">
                  {inventoryItems.length}
                </div>
              </div>
              <Boxes className="w-8 h-8 text-slate-600" />
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
              <div>
                <span className="text-xs text-slate-400 font-semibold uppercase">
                  Low Stock Alerts
                </span>
                <div className="text-2xl font-black text-rose-400 font-mono mt-1">
                  {inventoryItems.filter((i) => i.currentStock <= i.minStock).length}
                </div>
              </div>
              <AlertTriangle className="w-8 h-8 text-rose-500/50" />
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between shadow">
              <div>
                <span className="text-xs text-slate-400 font-semibold uppercase">
                  Estimated Asset Value
                </span>
                <div className="text-2xl font-black text-amber-400 font-mono mt-1">
                  {formatCurrency(
                    inventoryItems.reduce(
                      (acc, curr) => acc + curr.currentStock * curr.costPerUnit,
                      0,
                    ),
                  )}
                </div>
              </div>
              <span className="text-xs text-emerald-400 font-bold">In-Stock Value</span>
            </div>
          </div>

          {/* Inventory DataTable */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-bold text-sm text-slate-200">
                Stock Directory ({inventoryItems.length})
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refreshInventory()}
                className="space-x-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
            </div>

            <DataTable
              columns={columns}
              data={inventoryItems}
              isLoading={false}
              loadingMessage="Loading inventory..."
              emptyMessage="No raw inventory items found. Add ingredients to track stock!"
            />
          </div>
        </main>
      </div>

      {/* Stock Adjustment Modal */}
      {isModalOpen && selectedItem && (
        <StockAdjustmentModal
          item={selectedItem}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            refreshInventory();
          }}
        />
      )}

      {/* New Ingredient Modal */}
      {isNewItemModalOpen && (
        <NewIngredientModal
          onClose={() => setIsNewItemModalOpen(false)}
          onSuccess={() => {
            setIsNewItemModalOpen(false);
            refreshInventory();
          }}
        />
      )}
    </div>
  );
}
