'use client';

import { Trash2, Plus, Minus } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { CartItem } from '@/lib/types';

interface CartItemCardProps {
  item: CartItem;
  onUpdateQuantity: (cartId: string, delta: number) => void;
  onRemoveItem: (cartId: string) => void;
}

/** A single line in the cart with its toppings, note and quantity stepper. */
export default function CartItemCard({ item, onUpdateQuantity, onRemoveItem }: CartItemCardProps) {
  return (
    <div className="p-3 bg-slate-950 border border-slate-700 rounded-2xl space-y-2 shadow-sm hover:border-amber-500/50 transition-colors">
      {/* Product Title & Remove */}
      <div className="flex items-start justify-between">
        <div className="min-w-0 pr-2">
          <h4 className="text-sm font-bold text-slate-100 tracking-tight leading-tight break-words">
            {item.productName}
          </h4>
          {item.isPizza && (
            <div className="text-[11px] text-amber-400 font-medium mt-0.5">
              {item.sizeName} • {item.flavorName} {item.crustName && `(${item.crustName})`}
            </div>
          )}
          {/* Toppings list */}
          {item.toppings && item.toppings.length > 0 && (
            <div className="text-[10px] text-slate-400 mt-1 pl-1 border-l border-amber-500/40 space-y-0.5">
              {item.toppings.map((t, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>+ {t.name}</span>
                  <span className="font-mono">{formatCurrency(t.price)}</span>
                </div>
              ))}
            </div>
          )}
          {/* Special instructions */}
          {item.specialInstructions && (
            <div className="text-[10px] text-amber-400/90 italic mt-1 pl-1">
              Note: &quot;{item.specialInstructions}&quot;
            </div>
          )}
        </div>

        <button
          onClick={() => onRemoveItem(item.cartId)}
          className="shrink-0 p-1.5 text-slate-400 hover:text-red-400 transition-colors"
          title="Remove Item"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Price & Quantity Controls */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-900">
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => onUpdateQuantity(item.cartId, -1)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center justify-center font-bold text-xs transition-colors"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="w-7 text-center font-bold text-sm font-mono text-slate-100">
            {item.quantity}
          </span>
          <button
            onClick={() => onUpdateQuantity(item.cartId, 1)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center justify-center font-bold text-xs transition-colors"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <div className="text-right">
          <span className="text-sm font-extrabold text-amber-400 font-mono">
            {formatCurrency(item.totalPrice)}
          </span>
          <div className="text-[10px] text-slate-400">{formatCurrency(item.unitPrice)} each</div>
        </div>
      </div>
    </div>
  );
}
