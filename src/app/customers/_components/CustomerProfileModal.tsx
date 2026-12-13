'use client';

import { X } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { CustomerItem, OrderRecord } from '@/lib/types';

export interface FavoriteProduct {
  name: string;
  count: number;
}

interface CustomerProfileModalProps {
  customer: CustomerItem;
  orders: OrderRecord[];
  favoriteProducts: FavoriteProduct[];
  onClose: () => void;
}

export function CustomerProfileModal({
  customer,
  orders: customerOrders,
  favoriteProducts,
  onClose,
}: CustomerProfileModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center">
              {customer.name.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-base">{customer.name}</h3>
              <p className="text-xs text-slate-400 font-mono">{customer.phone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">
                Total Orders
              </span>
              <div className="text-xl font-bold font-mono text-amber-400 mt-1">
                {customer.totalOrders || 0}
              </div>
            </div>
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">
                Total Spent
              </span>
              <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                {formatCurrency(customer.totalSpent || 0)}
              </div>
            </div>
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">
                Avg Order Value
              </span>
              <div className="text-xl font-bold font-mono text-blue-400 mt-1">
                {formatCurrency(
                  (customer.totalOrders ?? 0) > 0
                    ? (customer.totalSpent || 0) / (customer.totalOrders ?? 0)
                    : 0,
                )}
              </div>
            </div>
          </div>

          {/* Customer Info */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Address:</span>
              <span className="text-slate-200 font-medium text-right">
                {customer.address || 'Not specified'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">WhatsApp:</span>
              <span className="text-slate-200 font-mono">
                {customer.whatsapp || customer.phone}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Email:</span>
              <span className="text-slate-200">{customer.email || 'None'}</span>
            </div>
          </div>

          {/* Favorite Items */}
          {favoriteProducts.length > 0 && (
            <div>
              <h4 className="font-bold text-xs text-slate-300 uppercase tracking-wider mb-2">
                Most Ordered Items
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {favoriteProducts.map((fav, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 bg-slate-950 rounded-xl border border-slate-800/80"
                  >
                    <span className="text-xs font-semibold text-slate-200">{fav.name}</span>
                    <span className="text-xs font-mono font-bold text-amber-400">{fav.count}x</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Order History */}
          <div>
            <h4 className="font-bold text-xs text-slate-300 uppercase tracking-wider mb-2">
              Order History
            </h4>
            <div className="space-y-2">
              {customerOrders.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-4">
                  No order history available
                </div>
              ) : (
                customerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono font-bold text-xs text-amber-400">
                        {ord.invoiceNo}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatDate(ord.createdAt)} • {ord.orderType}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-emerald-400 text-sm">
                        {formatCurrency(ord.grandTotal)}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase mt-1 inline-block ${
                          ord.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
