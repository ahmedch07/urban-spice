import { ColumnDef } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Bike, Pencil, Printer, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { OrderRecord } from '@/lib/types';
import { OptionSelect } from '@/components/ui/option-select';

const KITCHEN_STATUSES = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PREPARING', label: 'Preparing' },
  { value: 'READY', label: 'Ready' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REFUNDED', label: 'Refunded' },
];

/** Trigger colours: green when done, red when cancelled/refunded, amber while in progress. */
function kitchenStatusTone(status: string) {
  if (status === 'COMPLETED')
    return 'text-emerald-400 border-emerald-500/30 focus:border-emerald-500 focus:ring-emerald-500/40';
  if (status === 'CANCELLED' || status === 'REFUNDED')
    return 'text-rose-400 border-rose-500/30 focus:border-rose-500 focus:ring-rose-500/40';
  return 'text-amber-400 border-amber-500/30';
}

interface OrderColumnsProps<T extends OrderRecord> {
  onUpdateStatus: (orderId: string, status: string) => void;
  onOpenReceipt: (order: T) => void;
  onEdit: (order: T) => void;
  onDelete: (order: T) => void;
  canManage: boolean;
}

export function getOrderColumns<T extends OrderRecord = OrderRecord>({
  onUpdateStatus,
  onOpenReceipt,
  onEdit,
  onDelete,
  canManage,
}: OrderColumnsProps<T>): ColumnDef<T>[] {
  return [
    {
      header: 'Invoice #',
      cell: (o) => (
        <div className="space-y-1">
          <span className="font-mono font-bold text-amber-400">{o.invoiceNo}</span>
          {o.source === 'ONLINE' && (
            <div className="w-fit rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-sky-300">
              ONLINE
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Customer',
      cell: (o) => (
        <div>
          <div className="font-bold text-slate-200">{o.customer?.name || 'Walk-in Guest'}</div>
          <div className="text-[10px] text-slate-500 font-mono">{o.customer?.phone || '-'}</div>
        </div>
      ),
    },
    {
      header: 'Table / Delivery',
      cell: (o) => (
        <div>
          <span className="font-semibold text-slate-300">
            {o.orderType === 'DINE_IN'
              ? 'Dine In'
              : o.orderType === 'DELIVERY'
                ? 'Delivery'
                : 'Takeaway'}
          </span>
          {o.tableNo && (
            <div className="text-[11px] font-bold text-amber-400 font-mono">{o.tableNo}</div>
          )}
          {o.riderName && (
            <div className="flex items-center gap-1 text-[10px] font-bold text-sky-400 font-mono">
              <Bike className="h-3 w-3" aria-hidden="true" />
              {o.riderName}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Payment Status',
      cell: (o) => {
        const isPaid = o.paymentStatus === 'PAID' || o.status === 'COMPLETED';
        return (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
              isPaid
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
            }`}
          >
            {isPaid ? 'PAID' : 'UNPAID (Open)'}
          </span>
        );
      },
    },
    {
      header: 'Items',
      cell: (o) => (
        <div className="text-slate-300 line-clamp-1 max-w-[200px] font-medium text-xs">
          {o.items?.map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
        </div>
      ),
    },
    {
      header: 'Grand Total',
      cell: (o) => (
        <span className="font-mono font-bold text-slate-100">{formatCurrency(o.grandTotal)}</span>
      ),
    },
    {
      header: 'Method',
      accessorKey: 'paymentMethod',
      className: 'font-semibold text-slate-300 text-xs',
    },
    {
      header: 'Kitchen Status',
      cell: (o) => (
        <OptionSelect
          value={o.status}
          onValueChange={(status) => onUpdateStatus(o.id, status)}
          options={KITCHEN_STATUSES}
          aria-label={`Kitchen status for ${o.invoiceNo}`}
          className={`h-8 w-[150px] rounded-xl bg-slate-950 px-3 text-[10px] font-extrabold uppercase tracking-wide ${kitchenStatusTone(o.status)}`}
          itemClassName="text-[11px] font-bold uppercase tracking-wide"
        />
      ),
    },
    {
      header: 'Date & Time',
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
          <Button
            variant="secondary"
            size="icon"
            onClick={() => onOpenReceipt(o)}
            title="Print Receipt"
          >
            <Printer className="w-3.5 h-3.5" />
          </Button>
          {canManage && (
            <Button variant="secondary" size="icon" onClick={() => onEdit(o)} title="Edit Order">
              <Pencil className="w-3.5 h-3.5 text-amber-400" />
            </Button>
          )}
          {canManage && (
            <Button
              variant="secondary"
              size="icon"
              onClick={() => onDelete(o)}
              title="Delete Order"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            </Button>
          )}
        </div>
      ),
    },
  ];
}
