'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { DeleteConfirmModal } from '@/components/ui/delete-confirm-modal';
import OrderEditModal from '@/components/OrderEditModal';
import { toast } from '@/components/ui/sonner';
import { getSalesOrderColumns, topProductColumns } from '@/columns';
import type { SalesOrderRow, TopProductRow } from '@/columns/reports-columns';
import { errorMessage, type OrderRecord } from '@/lib/types';
import { Download, CalendarDays } from 'lucide-react';
import { STORE_STATUS_EVENT } from '@/components/StoreStatusToggle';
import { formatCurrency } from '@/lib/utils';

import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api-client';

type ReportPeriod = 'today' | 'week' | 'month' | 'year';

/** Shape of GET /api/reports (fields are optional because the initial state is a placeholder). */
interface ReportData {
  metrics?: {
    totalRevenue?: number;
    totalOrders?: number;
    averageOrderValue?: number;
    estimatedProfit?: number;
  };
  topProducts?: TopProductRow[];
  salesOrders?: SalesOrderRow[];
  storeOpen?: boolean;
  /** The sales day the “today” figures are for: the open one, or the one closed last. */
  salesDay?: {
    id: string;
    dateKey: string;
    status: string;
    openedAt: string;
    closedAt: string | null;
  } | null;
  [key: string]: unknown;
}

const REPORT_PERIODS: ReportPeriod[] = ['today', 'week', 'month', 'year'];

function formatSalesDay(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function requestReports(period: ReportPeriod): Promise<ReportData> {
  return api.get<ReportData>(`/api/reports?period=${period}`);
}

export default function ReportsPage() {
  const router = useRouter();
  const { currentUser, isGlobalLoading, products, refreshOrders } = useApp();
  const [period, setPeriod] = useState<ReportPeriod>('today');

  useEffect(() => {
    if (!isGlobalLoading && currentUser && currentUser.role === 'CASHIER') {
      toast.error('Access Denied: Cashier accounts cannot access Sales Reports');
      router.replace('/pos');
    }
  }, [currentUser, isGlobalLoading, router]);
  const [reportData, setReportData] = useState<ReportData>({
    totalSales: 0,
    totalOrders: 0,
    totalDiscount: 0,
    totalTax: 0,
    cashSales: 0,
    cardSales: 0,
    pendingPayments: 0,
    averageOrderValue: 0,
    topProducts: [],
    recentOrders: [],
    paymentBreakdown: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  const [editingOrder, setEditingOrder] = useState<SalesOrderRow | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<SalesOrderRow | null>(null);
  const [orderActionError, setOrderActionError] = useState('');
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  const fetchReports = useCallback(async (reportPeriod: ReportPeriod) => {
    setIsLoading(true);
    try {
      setReportData(await requestReports(reportPeriod));
    } catch {
      toast.error('Failed to load financial reports');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // The loading flag is raised by whoever changes `period` (initial state / changePeriod).
  useEffect(() => {
    async function loadPeriod() {
      try {
        const data = await requestReports(period);
        setReportData(data);
      } catch {
        toast.error('Failed to load financial reports');
      } finally {
        setIsLoading(false);
      }
    }
    void loadPeriod();
  }, [period]);

  // Opening or closing the store (top bar) changes which sales day the figures cover.
  useEffect(() => {
    const reload = () => void fetchReports(period);
    window.addEventListener(STORE_STATUS_EVENT, reload);
    return () => window.removeEventListener(STORE_STATUS_EVENT, reload);
  }, [fetchReports, period]);

  const changePeriod = (nextPeriod: ReportPeriod) => {
    if (nextPeriod !== period) setIsLoading(true);
    setPeriod(nextPeriod);
  };

  const handleExportCSV = () => {
    if (!reportData?.topProducts) return;
    const headers = 'Product Name,Quantity Sold,Total Revenue (PKR)\n';
    const rows = reportData.topProducts
      .map((p) => `"${p.name}",${p.quantity},${p.total}`)
      .join('\n');
    const csvContent = 'data:text/csv;charset=utf-8,' + headers + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `pizza_sales_report_${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveOrder = async (updates: Record<string, unknown>) => {
    if (!editingOrder) return;
    setIsSavingOrder(true);
    setOrderActionError('');
    try {
      await api.put(`/api/orders/${editingOrder.id}`, updates, {
        errorMessage: 'Failed to update order',
      });
      toast.success('Order updated successfully');
      setEditingOrder(null);
      await fetchReports(period);
      refreshOrders();
    } catch (error) {
      setOrderActionError(errorMessage(error, 'Failed to update order'));
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!deletingOrder) return;
    setIsSavingOrder(true);
    setOrderActionError('');
    try {
      await api.delete(`/api/orders/${deletingOrder.id}`, {
        errorMessage: 'Failed to delete order',
      });
      toast.success('Order deleted successfully');
      setDeletingOrder(null);
      await fetchReports(period);
      refreshOrders();
    } catch (error) {
      setOrderActionError(errorMessage(error, 'Failed to delete order'));
    } finally {
      setIsSavingOrder(false);
    }
  };

  const salesOrderColumns = useMemo(
    () =>
      getSalesOrderColumns({
        onEdit: (order) => {
          setOrderActionError('');
          setEditingOrder(order);
        },
        onDelete: (order) => {
          setOrderActionError('');
          setDeletingOrder(order);
        },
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
        <Navbar title="Sales Analytics & Financial Reports" />

        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 p-3 sm:p-4 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-2 bg-slate-950/70 p-1 rounded-2xl border border-slate-800/80">
              {REPORT_PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => changePeriod(p)}
                  className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all text-center ${
                    period === p
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {period === 'today' && (
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-300">
                <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
                {reportData.salesDay ? (
                  <span>
                    Sales day{' '}
                    <span className="text-amber-300">
                      {formatSalesDay(reportData.salesDay.dateKey)}
                    </span>{' '}
                    {reportData.salesDay.status === 'OPEN' ? (
                      <span className="text-emerald-400">· Store open</span>
                    ) : (
                      <span className="text-red-400">· Closed</span>
                    )}
                  </span>
                ) : (
                  <span>No sales day yet: open the store to start one.</span>
                )}
              </div>
            )}
          </div>

          {/* Metric Cards */}
          {reportData && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <span className="text-xs text-slate-400 uppercase font-semibold">
                  Total Revenue
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 font-mono">
                  {formatCurrency(reportData.metrics?.totalRevenue || 0)}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <span className="text-xs text-slate-400 uppercase font-semibold">Total Orders</span>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 font-mono">
                  {reportData.metrics?.totalOrders || 0}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <span className="text-xs text-slate-400 uppercase font-semibold">
                  Average Order Value
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-blue-400 font-mono">
                  {formatCurrency(reportData.metrics?.averageOrderValue || 0)}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                <span className="text-xs text-slate-400 uppercase font-semibold">
                  Estimated Net Profit
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 font-mono">
                  {formatCurrency(reportData.metrics?.estimatedProfit || 0)}
                </div>
              </div>
            </div>
          )}

          {/* Top Products breakdown table */}
          {reportData?.topProducts && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="font-bold text-base text-slate-100">Product Sales Summary</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCSV}
                  className="space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
              <DataTable
                columns={topProductColumns}
                data={reportData.topProducts}
                isLoading={isLoading}
                emptyMessage="No product sales records in this period."
              />
            </div>
          )}

          {/* All Orders in Period table */}
          {reportData?.salesOrders && (
            <div className="space-y-3">
              <h3 className="font-bold text-base text-slate-100 px-1">
                All Orders in Selected Period
              </h3>
              <DataTable
                columns={salesOrderColumns}
                data={reportData.salesOrders}
                isLoading={isLoading}
                emptyMessage="No orders in this period."
              />
            </div>
          )}
        </main>
      </div>

      <OrderEditModal
        // /api/reports serialises only a subset of OrderRecord; the modal reads just those fields (+ optional riderId).
        order={editingOrder as OrderRecord | null}
        products={products}
        isSaving={isSavingOrder}
        errorMsg={orderActionError}
        onClose={() => setEditingOrder(null)}
        onSave={handleSaveOrder}
      />

      <DeleteConfirmModal
        isOpen={!!deletingOrder}
        onClose={() => setDeletingOrder(null)}
        onConfirm={handleDeleteOrder}
        isLoading={isSavingOrder}
        errorMsg={orderActionError}
        title="Delete Order?"
        description={
          deletingOrder
            ? `Delete ${deletingOrder.invoiceNo}? This will remove it from sales reports as well.`
            : undefined
        }
        confirmText="Delete Order"
      />
    </div>
  );
}
