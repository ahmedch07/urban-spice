'use client';

import { useState } from 'react';
import { ShoppingBag, Trash2, CreditCard, X } from 'lucide-react';
import { CartItem, CustomerItem, OrderType, RestaurantTableItem, RiderItem } from '@/lib/types';
import {
  calculateCartSubtotal,
  calculateCartTotals,
  countCartUnits,
  type DiscountType,
} from './cart-math';
import CartOrderSetup from './cart/CartOrderSetup';
import CartItemCard from './cart/CartItemCard';
import CartSummary from './cart/CartSummary';

interface CartSidebarProps {
  cart: CartItem[];
  onUpdateQuantity: (cartId: string, delta: number) => void;
  onRemoveItem: (cartId: string) => void;
  onClearCart: () => void;
  selectedCustomer: CustomerItem | null;
  onOpenCustomerModal: () => void;
  onRemoveCustomer: () => void;
  selectedTable: RestaurantTableItem | null;
  onOpenTableModal: () => void;
  onRemoveTable: () => void;
  selectedRider?: RiderItem | null;
  onSelectRider?: (rider: RiderItem | null) => void;
  deliveryFee?: number;
  onDeliveryFeeChange?: (fee: number) => void;
  activeOrderId: string | null;
  orderType: OrderType;
  onOrderTypeChange: (type: OrderType) => void;
  discount: number;
  onDiscountChange: (d: number) => void;
  discountType: DiscountType;
  onDiscountTypeChange: (t: DiscountType) => void;
  taxRate: number;
  onTaxRateChange?: (r: number) => void;
  onSendToKitchen?: () => void;
  onCheckout: () => void;
  isSavingOpenOrder?: boolean;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function CartSidebar({
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  selectedCustomer,
  onOpenCustomerModal,
  onRemoveCustomer,
  selectedTable,
  onOpenTableModal,
  onRemoveTable,
  selectedRider,
  onSelectRider,
  deliveryFee = 0,
  onDeliveryFeeChange,
  activeOrderId,
  orderType,
  onOrderTypeChange,
  discount,
  onDiscountChange,
  discountType,
  onDiscountTypeChange,
  taxRate,
  onTaxRateChange,
  onSendToKitchen,
  onCheckout,
  isSavingOpenOrder = false,
  isMobileOpen = false,
  onCloseMobile,
}: CartSidebarProps) {
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [showTaxInput, setShowTaxInput] = useState(false);

  const totals = calculateCartTotals({
    subtotal: calculateCartSubtotal(cart),
    discount,
    discountType,
    taxRate,
    orderType,
    deliveryFee,
  });

  const cartContent = (
    <div className="w-full h-full min-h-0 bg-slate-900 flex flex-col select-none">
      {/* 1. Header & Order Type Selector */}
      <div className="shrink-0 p-2.5 border-b border-slate-800 space-y-2 bg-slate-900/90">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center space-x-2">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <h2 className="truncate font-bold text-base text-slate-100">
              {activeOrderId ? 'Active Table Tab' : 'Current Order'}
            </h2>
            {cart.length > 0 && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30">
                {countCartUnits(cart)} items
              </span>
            )}
          </div>
          <div className="shrink-0 flex items-center space-x-1.5">
            {cart.length > 0 && (
              <button
                onClick={onCheckout}
                className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold flex items-center space-x-1 transition-colors"
                title="Checkout and settle payment"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Checkout</span>
              </button>
            )}
            {cart.length > 0 && (
              <button
                onClick={onClearCart}
                className="text-xs text-red-400 hover:text-red-300 hover:underline flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                title="Close Cart"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <CartOrderSetup
          orderType={orderType}
          onOrderTypeChange={onOrderTypeChange}
          selectedTable={selectedTable}
          onOpenTableModal={onOpenTableModal}
          onRemoveTable={onRemoveTable}
          selectedRider={selectedRider}
          onSelectRider={onSelectRider}
          selectedCustomer={selectedCustomer}
          onOpenCustomerModal={onOpenCustomerModal}
          onRemoveCustomer={onRemoveCustomer}
        />
      </div>

      {/* 2. Cart Items List */}
      <div
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5"
        aria-label="Order items"
      >
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2 py-10">
            <ShoppingBag className="w-12 h-12 stroke-[1.2] text-slate-600" />
            <p className="text-sm font-medium">Cart is empty</p>
            <p className="text-xs text-slate-600 max-w-[200px]">
              Select dishes or customize pizzas from the catalog to build an order
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <CartItemCard
              key={item.cartId}
              item={item}
              onUpdateQuantity={onUpdateQuantity}
              onRemoveItem={onRemoveItem}
            />
          ))
        )}
      </div>

      {/* 3. Footer Summary & Actions */}
      <CartSummary
        totals={totals}
        isCartEmpty={cart.length === 0}
        orderType={orderType}
        activeOrderId={activeOrderId}
        discount={discount}
        onDiscountChange={onDiscountChange}
        discountType={discountType}
        onDiscountTypeChange={onDiscountTypeChange}
        taxRate={taxRate}
        onTaxRateChange={onTaxRateChange}
        deliveryFee={deliveryFee}
        onDeliveryFeeChange={onDeliveryFeeChange}
        showDiscountInput={showDiscountInput}
        onToggleDiscountInput={() => setShowDiscountInput(!showDiscountInput)}
        showTaxInput={showTaxInput}
        onToggleTaxInput={() => setShowTaxInput(!showTaxInput)}
        onSendToKitchen={onSendToKitchen}
        onCheckout={onCheckout}
        isSavingOpenOrder={isSavingOpenOrder}
      />
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-80 xl:w-96 min-h-0 border-l border-slate-800 h-full shrink-0 z-20 shadow-2xl">
        {cartContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm animate-in fade-in-0"
          />
          <aside className="relative w-full sm:w-96 max-w-full h-full z-10 shadow-2xl animate-in slide-in-from-right duration-200">
            {cartContent}
          </aside>
        </div>
      )}
    </>
  );
}
