'use client';

import { Plus, Minus, Truck, CreditCard, Flame } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { OrderType } from '@/lib/types';
import type { CartTotals, DiscountType } from '../cart-math';

const TAX_PRESETS: { rate: number; label: string }[] = [
  { rate: 0, label: '0% (OFF)' },
  { rate: 5, label: '5%' },
  { rate: 13, label: '13%' },
  { rate: 16, label: '16%' },
];

interface CartSummaryProps {
  totals: CartTotals;
  isCartEmpty: boolean;
  orderType: OrderType;
  activeOrderId: string | null;
  discount: number;
  onDiscountChange: (d: number) => void;
  discountType: DiscountType;
  onDiscountTypeChange: (t: DiscountType) => void;
  taxRate: number;
  onTaxRateChange?: (r: number) => void;
  deliveryFee: number;
  onDeliveryFeeChange?: (fee: number) => void;
  showDiscountInput: boolean;
  onToggleDiscountInput: () => void;
  showTaxInput: boolean;
  onToggleTaxInput: () => void;
  onSendToKitchen?: () => void;
  onCheckout: () => void;
  isSavingOpenOrder: boolean;
}

/** Cart footer: subtotal, discount, tax, delivery fee, grand total and actions. */
export default function CartSummary({
  totals,
  isCartEmpty,
  orderType,
  activeOrderId,
  discount,
  onDiscountChange,
  discountType,
  onDiscountTypeChange,
  taxRate,
  onTaxRateChange,
  deliveryFee,
  onDeliveryFeeChange,
  showDiscountInput,
  onToggleDiscountInput,
  showTaxInput,
  onToggleTaxInput,
  onSendToKitchen,
  onCheckout,
  isSavingOpenOrder,
}: CartSummaryProps) {
  const { subtotal, discountAmount, taxAmount, effectiveDeliveryFee, grandTotal } = totals;

  return (
    <div className="shrink-0 p-2.5 border-t border-slate-800 bg-slate-900/95 space-y-1.5">
      {/* Subtotal & Discounts */}
      <div className="max-h-[8vh] overflow-y-auto overscroll-contain pr-1 space-y-1 text-xs">
        <div className="flex justify-between text-slate-400">
          <span>Subtotal</span>
          <span className="font-mono font-semibold text-slate-200">{formatCurrency(subtotal)}</span>
        </div>

        {/* Discount controls */}
        <div className="flex justify-between items-center">
          <button
            onClick={onToggleDiscountInput}
            className="text-amber-400 hover:underline flex items-center space-x-1"
          >
            <span>
              Discount {discount > 0 && `(${discountType === 'FIXED' ? 'Rs.' : '%'}${discount})`}
            </span>
          </button>
          <span className="font-mono font-semibold text-emerald-400">
            -{formatCurrency(discountAmount)}
          </span>
        </div>

        {showDiscountInput && (
          <div className="flex items-center space-x-2 pt-1 pb-1">
            <input
              type="number"
              value={discount || ''}
              onChange={(e) => onDiscountChange(parseFloat(e.target.value) || 0)}
              placeholder="Discount value"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-100 font-mono focus:outline-none focus:border-amber-500"
            />
            <button
              onClick={() =>
                onDiscountTypeChange(discountType === 'FIXED' ? 'PERCENTAGE' : 'FIXED')
              }
              className="px-2.5 py-1 bg-slate-800 text-amber-400 font-bold rounded-lg border border-slate-700 text-xs shrink-0"
            >
              {discountType === 'FIXED' ? 'Rs.' : '%'}
            </button>
          </div>
        )}

        {/* Tax controls */}
        <div className="flex justify-between items-center">
          <button
            onClick={onToggleTaxInput}
            className="text-amber-400 hover:underline flex items-center space-x-1"
          >
            <span>GST Tax ({taxRate}%)</span>
          </button>
          <span className="font-mono font-semibold">{formatCurrency(taxAmount)}</span>
        </div>

        {showTaxInput && (
          <div className="flex items-center space-x-1.5 pt-1 pb-1 flex-wrap gap-y-1">
            {TAX_PRESETS.map(({ rate, label }) => (
              <button
                key={rate}
                type="button"
                onClick={() => onTaxRateChange?.(rate)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  taxRate === rate
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
            <input
              type="number"
              value={taxRate}
              onChange={(e) => onTaxRateChange?.(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-14 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-center font-mono text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        )}

        {/* Delivery Fee controls (Only for Delivery) */}
        {orderType === 'DELIVERY' && (
          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <span className="flex items-center space-x-1 text-amber-400">
                <Truck className="w-3 h-3" />
                <span>Delivery Fee</span>
              </span>
              <span className="font-mono font-semibold text-slate-200">
                {formatCurrency(effectiveDeliveryFee)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDeliveryFeeChange?.(Math.max(0, effectiveDeliveryFee - 10))}
                className="grid h-7 w-7 place-items-center rounded bg-slate-800 text-base font-bold text-slate-200 hover:bg-slate-700"
                aria-label="Decrease delivery fee by 10"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                min="0"
                step="1"
                value={deliveryFee}
                onChange={(e) => onDeliveryFeeChange?.(Math.max(0, Number(e.target.value) || 0))}
                aria-label="Delivery fee"
                className="min-w-0 flex-1 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-center font-mono text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => onDeliveryFeeChange?.(effectiveDeliveryFee + 10)}
                className="grid h-7 w-7 place-items-center rounded bg-slate-800 text-base font-bold text-slate-200 hover:bg-slate-700"
                aria-label="Increase delivery fee by 10"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeliveryFeeChange?.(0)}
                className="px-2 py-1 bg-slate-800 text-slate-300 font-bold rounded text-xs hover:bg-slate-700 shrink-0"
              >
                Free
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="pt-1.5 border-t border-slate-800 flex justify-between items-baseline">
        <span className="text-sm font-bold text-slate-100">Grand Total</span>
        <span className="text-xl font-extrabold text-amber-400 font-mono">
          {formatCurrency(grandTotal)}
        </span>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 gap-1.5">
        {orderType === 'DINE_IN' && onSendToKitchen && (
          <button
            disabled={isCartEmpty || isSavingOpenOrder}
            onClick={onSendToKitchen}
            className="w-full py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-amber-500/50 disabled:opacity-50 disabled:cursor-not-allowed text-amber-400 font-bold text-xs rounded-xl flex items-center justify-center space-x-2 transition-all shadow-sm"
          >
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{activeOrderId ? 'Update Kitchen Order' : 'Send to Kitchen (Hold Tab)'}</span>
          </button>
        )}

        <button
          disabled={isCartEmpty}
          onClick={onCheckout}
          className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 transition-all"
        >
          <CreditCard className="w-4 h-4" />
          <span>Pay & Settle (F8) • {formatCurrency(grandTotal)}</span>
        </button>
      </div>
    </div>
  );
}
