'use client';

import type { CSSProperties } from 'react';
import { X, Printer, CheckCircle2 } from 'lucide-react';
import { formatDate, displayProductName } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import type { OrderItemRecord, OrderRecord } from '@/lib/types';

/** A receipt line: a saved order item, or a cart line not yet persisted. */
type ReceiptItem = Partial<Omit<OrderItemRecord, 'toppings'>> & {
  cartId?: string;
  totalPrice?: number;
  toppings?: { toppingName?: string | null; name?: string | null }[];
};

/**
 * Order shape the receipt can print. Accepts a full OrderRecord as well as
 * partial/legacy payloads (flattened customer fields, userName).
 */
export type ReceiptOrder = Partial<Omit<OrderRecord, 'items'>> & {
  userName?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  items?: ReceiptItem[];
};

interface ThermalReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: ReceiptOrder | null;
  onNewOrder?: () => void;
}

export default function ThermalReceiptModal({
  isOpen,
  onClose,
  order,
  onNewOrder,
}: ThermalReceiptModalProps) {
  const { storeSettings } = useApp();
  const is58mm = storeSettings.receiptSize === '58mm';
  const receiptWidth = is58mm ? '58mm' : '80mm';
  const printableWidth = is58mm ? '48mm' : '72mm';
  const receiptStyle = {
    '--receipt-width': receiptWidth,
    '--receipt-width-printable': printableWidth,
  } as CSSProperties;

  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      id="thermal-receipt-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn"
      style={receiptStyle}
    >
      <div className="receipt-modal-dialog bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 no-print">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-slate-100">Order Completed & Billed</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thermal Receipt Container */}
        <div className="receipt-preview-shell flex-1 overflow-y-auto p-6 bg-slate-950 flex justify-center">
          <div
            id="printable-receipt"
            style={{ width: printableWidth, maxWidth: printableWidth }}
            className="bg-white text-black p-3 text-[12px] font-mono font-bold rounded shadow-xl border border-slate-200 leading-snug"
          >
            {/* Store Header */}
            <div className="text-center pb-2.5 border-b border-dashed border-slate-500 space-y-0.5">
              <div className="flex justify-center mb-1">
                <img
                  src={storeSettings.storeLogo || '/logo.png'}
                  alt="Urban Spice Logo"
                  className="w-14 h-14 object-contain rounded-full"
                />
              </div>
              <h1 className="font-extrabold text-base uppercase tracking-tight break-words">
                {storeSettings.storeName}
              </h1>
              <p className="text-[11px] font-bold break-words">{storeSettings.storeAddress}</p>
              <p className="text-[11px] font-bold">
                Ph: {storeSettings.storePhone}{' '}
                {storeSettings.whatsappNumber && `| WA: ${storeSettings.whatsappNumber}`}
              </p>
              {storeSettings.storeEmail && (
                <p className="text-[10px] font-bold break-words">{storeSettings.storeEmail}</p>
              )}
            </div>

            {/* Invoice Info */}
            <div className="py-2 border-b border-dashed border-slate-500 space-y-1 text-[12px]">
              <div className="flex justify-between font-extrabold items-center">
                <span>INV #: {order.invoiceNo || 'DRAFT'}</span>
                <span className="uppercase">
                  {order.orderType === 'DINE_IN'
                    ? 'DINE IN'
                    : order.orderType === 'DELIVERY'
                      ? 'DELIVERY'
                      : 'TAKEAWAY'}
                </span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-900">
                <span>
                  Date:{' '}
                  {order.createdAt ? formatDate(order.createdAt) : new Date().toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-900">
                <span>Cashier: {order.user?.name || order.userName || 'Staff'}</span>
                {order.tableNo && (
                  <span>
                    Table: <strong>{order.tableNo}</strong>
                  </span>
                )}
                {order.riderName && (
                  <span>
                    Rider: <strong>{order.riderName}</strong>
                  </span>
                )}
              </div>
              {(order.customer || order.customerName) && (
                <div className="pt-1 border-t border-slate-300 text-[11px] font-bold space-y-0.5">
                  <div>
                    Customer: <strong>{order.customer?.name || order.customerName}</strong>
                  </div>
                  {(order.customer?.phone || order.customerPhone) && (
                    <div>Phone: {order.customer?.phone || order.customerPhone}</div>
                  )}
                  {(order.customer?.address || order.customerAddress) && (
                    <div className="break-words">
                      Address: {order.customer?.address || order.customerAddress}
                    </div>
                  )}
                </div>
              )}
            </div>

            {order.notes && (
              <div className="py-1.5 border-b border-dashed border-slate-500 text-[11px] font-bold text-slate-900 break-words">
                Order Note: &quot;{order.notes}&quot;
              </div>
            )}

            {/* Items Table */}
            <div className="py-2 border-b border-dashed border-slate-500 space-y-2">
              <div className="flex items-center justify-between font-extrabold text-[11px] uppercase border-b pb-1 border-slate-500 gap-1">
                <span className="flex-1 min-w-0">Item / Customization</span>
                <span className="text-right whitespace-nowrap px-1">Qty × Price</span>
                <span className="text-right whitespace-nowrap w-14 shrink-0">Total</span>
              </div>

              {order.items?.map((item, idx) => {
                const itemQuantity = Number(item.quantity || 1);
                const itemPrice = Number(item.unitPrice || 0);
                const itemTotal = Number(item.total ?? item.totalPrice ?? itemQuantity * itemPrice);

                let rawName = displayProductName(item.productName || 'Item');
                const size = item.sizeName || '';
                const crust = item.crustName || '';

                // Clean up duplicated category-flavor strings (e.g. "Urban Special Pizza - Urban Special" -> "Urban Special Pizza")
                if (rawName.includes(' - ')) {
                  const parts = rawName.split(' - ').map((s) => s.trim());
                  if (parts.length === 2) {
                    if (
                      parts[0].toLowerCase().includes(parts[1].toLowerCase()) ||
                      parts[1].toLowerCase().includes(parts[0].toLowerCase())
                    ) {
                      rawName = parts[0];
                    } else {
                      rawName = parts[1];
                    }
                  }
                }
                rawName = rawName.replace(/\s*\([^)]*\)$/, '').trim();

                // Construct clean single line item title e.g. "Large Urban Special Pizza" or "Special Zinger Burger"
                let displayTitle = rawName;
                if (size) {
                  const simpleSize = size.replace(/\s*\([^)]*\)/g, '').trim();
                  if (simpleSize && !rawName.toLowerCase().includes(simpleSize.toLowerCase())) {
                    displayTitle = `${simpleSize} ${rawName}`;
                  }
                }

                const toppingsList = Array.isArray(item.toppings)
                  ? item.toppings.map((t) => t.toppingName || t.name).filter(Boolean)
                  : [];

                return (
                  <div key={item.id || item.cartId || idx} className="space-y-0.5">
                    <div className="flex items-baseline justify-between font-bold text-[12px] gap-1">
                      <span className="flex-1 min-w-0 break-words leading-tight">
                        {displayTitle}
                      </span>
                      <span className="text-right whitespace-nowrap px-1 font-mono">
                        {itemQuantity} × {itemPrice}
                      </span>
                      <span className="text-right whitespace-nowrap w-14 shrink-0 font-mono">
                        {itemTotal}
                      </span>
                    </div>

                    {crust && (
                      <div className="text-[11px] text-slate-900 font-semibold break-words">
                        <span>({crust})</span>
                      </div>
                    )}

                    {toppingsList.length > 0 && (
                      <div className="text-[10px] text-slate-700 italic pl-1 break-words">
                        + Toppings: {toppingsList.join(', ')}
                      </div>
                    )}

                    {item.specialInstructions && (
                      <div className="text-[10px] text-slate-700 italic pl-1 break-words">
                        Note: &quot;{item.specialInstructions}&quot;
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Billing Calculation */}
            <div className="py-2 border-b border-dashed border-slate-500 space-y-1 text-[12px]">
              <div className="flex justify-between items-center font-bold">
                <span>Subtotal</span>
                <span className="font-mono">{order.subtotal ?? 0}</span>
              </div>
              {Number(order.discount) > 0 && (
                <div className="flex justify-between items-center text-slate-900 font-bold">
                  <span>Discount</span>
                  <span className="font-mono">-{order.discount}</span>
                </div>
              )}
              {Number(order.tax) > 0 && (
                <div className="flex justify-between items-center text-slate-900 font-bold">
                  <span>Tax ({storeSettings.taxRate}%)</span>
                  <span className="font-mono">+{order.tax}</span>
                </div>
              )}
              {Number(order.deliveryFee) > 0 && (
                <div className="flex justify-between items-center text-slate-900 font-bold">
                  <span>Delivery Fee</span>
                  <span className="font-mono">+{order.deliveryFee}</span>
                </div>
              )}
              <div className="flex justify-between items-center font-black text-[15px] border-t border-slate-500 pt-1.5 mt-1">
                <span>Grand Total</span>
                <span className="font-mono">
                  {storeSettings.currency || 'Rs.'} {order.grandTotal ?? 0}
                </span>
              </div>
              <div className="flex justify-between items-center text-[11px] text-slate-900 font-bold pt-1">
                <span>Payment Method</span>
                <span className="uppercase font-extrabold">{order.paymentMethod || 'CASH'}</span>
              </div>
              <div className="flex justify-between items-center text-[11px] text-slate-900 font-bold">
                <span>Cash Tendered</span>
                <span className="font-mono">{order.amountPaid ?? order.grandTotal ?? 0}</span>
              </div>
              <div className="flex justify-between items-center text-[11px] font-bold">
                <span>Change Given</span>
                <span className="font-mono">{order.change ?? 0}</span>
              </div>
            </div>

            {/* Receipt Footer */}
            <div className="text-center pt-2.5 text-[11px] space-y-0.5 text-slate-900">
              <p className="font-bold break-words">{storeSettings.invoiceFooter}</p>
            </div>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="p-4 border-t border-slate-800 bg-slate-900 flex items-center justify-between gap-3 no-print">
          <button
            onClick={() => {
              if (onNewOrder) onNewOrder();
              onClose();
            }}
            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-colors"
          >
            New Order (F4)
          </button>

          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
}
