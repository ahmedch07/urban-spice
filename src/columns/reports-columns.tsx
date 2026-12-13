import { ColumnDef } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { OrderRecord } from '@/lib/types';

/** Best-seller row from GET /api/reports (`topProducts`). */
export interface TopProductRow {
  name: string;
  quantity: number;
  total: number;
}

/** Order row from GET /api/reports (`salesOrders`), a subset of OrderRecord. */
export type SalesOrderRow = Pick<
  OrderRecord,
  | 'id'
  | 'invoiceNo'
  | 'createdAt'
  | 'status'
  | 'paymentStatus'
  | 'orderType'
  | 'tableNo'
  | 'table'
  | 'paymentMethod'
  | 'grandTotal'
  | 'customer'
  | 'items'
>;

export const topProductColumns: ColumnDef<TopProductRow>[] = [
  {
    header: 'Product',
    accessorKey: 'name',
    className: 'font-bold text-slate-100',
  },
  {
    header: 'Units Sold',
    accessorKey: 'quantity',
    className: 'font-mono font-bold text-amber-400',
  },
  {
    header: 'Total Revenue',
    cell: (p) => (
      <span className="font-mono font-bold text-emerald-400">{formatCurrency(p.total)}</span>
    ),
  },
];

export function getSalesOrderColumns<T extends SalesOrderRow = SalesOrderRow>({
  onEdit,
  onDelete,
}: {
  onEdit: (order: T) => void;
  onDelete: (order: T) => void;
}): ColumnDef<T>[] {
  return [
    {
      header: 'Invoice',
      accessorKey: 'invoiceNo',
      className: 'font-mono font-bold text-amber-400',
    },
    {
      header: 'Customer',
      cell: (o) => <span className="text-slate-200">{o.customer?.name || 'Walk-in Customer'}</span>,
    },
    {
      header: 'Type',
      accessorKey: 'orderType',
      className: 'text-slate-300',
    },
    {
      header: 'Payment',
      accessorKey: 'paymentMethod',
      className: 'text-slate-300',
    },
    {
      header: 'Status',
      accessorKey: 'status',
      className: 'text-slate-300 font-bold',
    },
    {
      header: 'Total',
      cell: (o) => (
        <span className="font-mono font-bold text-emerald-400">{formatCurrency(o.grandTotal)}</span>
      ),
    },
    {
      header: 'Date / Time',
      cell: (o) => (
        <span className="font-mono text-slate-400 text-[11px] whitespace-nowrap">
          {formatDate(o.createdAt)}
        </span>
      ),
    },
    {
      header: 'Actions',
      align: 'right',
      cell: (o) => (
        <div className="flex justify-end gap-1">
          <Button variant="secondary" size="icon" onClick={() => onEdit(o)} title="Edit Order">
            <Pencil className="w-3.5 h-3.5 text-amber-400" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => onDelete(o)} title="Delete Order">
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
          </Button>
        </div>
      ),
    },
  ];
}
