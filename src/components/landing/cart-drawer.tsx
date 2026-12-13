'use client';

import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { CheckoutForm } from './checkout-form';
import { formatMoney } from './menu-utils';
import { ProductImage } from './product-image';
import type { CartItem, Customer, MenuData, OrderType, PaymentMethod } from './types';
import type { CheckoutFormValues } from '@/lib/schemas/forms';

type CartDrawerProps = {
  open: boolean;
  menu?: MenuData;
  cart: CartItem[];
  checkout: boolean;
  subtotal: number;
  deliveryFee: number;
  customer: Customer;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  message: string;
  placing: boolean;
  onClose: () => void;
  onCheckout: () => void;
  onBackToCart: () => void;
  onChangeQuantity: (key: string, change: number) => void;
  onRemove: (key: string) => void;
  onCustomerChange: (customer: Customer) => void;
  onOrderTypeChange: (type: OrderType) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onPlaceOrder: (values: CheckoutFormValues) => void;
};

/** Picture and a short "Large · Thin crust · + Olives" line for a cart row. */
function describeLine(item: CartItem, menu?: MenuData) {
  const product = menu?.products.find((entry) => entry.id === item.productId);
  const flavor = item.flavorId
    ? menu?.flavors.find((entry) => entry.id === item.flavorId)
    : undefined;
  const parts = [
    flavor && flavor.name !== item.name ? flavor.name : undefined,
    menu?.sizes.find((entry) => entry.id === item.sizeId)?.name,
    menu?.crusts.find((entry) => entry.id === item.crustId)?.name,
    ...item.toppingIds.map(
      (id) => `+ ${menu?.toppings.find((entry) => entry.id === id)?.name ?? 'Topping'}`,
    ),
    item.extraTopping ? '+ Extra topping' : undefined,
  ].filter(Boolean);

  return {
    image: flavor?.image || product?.image || null,
    details: parts.join(' · '),
  };
}

export function CartDrawer(props: CartDrawerProps) {
  const {
    open,
    menu,
    cart,
    checkout,
    subtotal,
    deliveryFee,
    customer,
    orderType,
    paymentMethod,
    message,
    placing,
    onClose,
    onCheckout,
    onBackToCart,
    onChangeQuantity,
    onRemove,
    onCustomerChange,
    onOrderTypeChange,
    onPaymentMethodChange,
    onPlaceOrder,
  } = props;
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        hideClose
        className="flex w-full flex-col gap-0 border-l-0 bg-[#fffaf5] p-0 sm:max-w-md"
      >
        {/* Header */}
        <div className="flex items-center gap-3 bg-[#78001b] px-5 py-5 text-white">
          {checkout && (
            <button
              type="button"
              onClick={onBackToCart}
              aria-label="Back to cart"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-[#d7b56d] hover:text-[#4a0a18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7b56d]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-xl font-black leading-tight text-white">
              {checkout ? 'Checkout' : 'Your order'}
            </SheetTitle>
            <SheetDescription className="mt-0.5 text-xs font-medium text-white/70">
              {checkout
                ? 'A few details and we start cooking'
                : count > 0
                  ? `${count} ${count === 1 ? 'item' : 'items'} in your bag`
                  : 'Your bag is empty'}
            </SheetDescription>
          </div>
          <SheetClose
            aria-label="Close cart"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-[#d7b56d] hover:text-[#4a0a18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7b56d]"
          >
            <X className="h-4 w-4" />
          </SheetClose>
        </div>

        {checkout ? (
          <div className="flex-1 overflow-y-auto px-5 py-5">
            <CheckoutForm
              customer={customer}
              orderType={orderType}
              paymentMethod={paymentMethod}
              subtotal={subtotal}
              deliveryFee={deliveryFee}
              message={message}
              placing={placing}
              onCustomerChange={onCustomerChange}
              onOrderTypeChange={onOrderTypeChange}
              onPaymentMethodChange={onPaymentMethodChange}
              onPlaceOrder={onPlaceOrder}
            />
          </div>
        ) : cart.length === 0 ? (
          <div className="grid flex-1 place-items-center px-8 text-center">
            <div>
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#f6e6d6] text-[#78001b]">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="mt-5 text-lg font-black text-[#3d0a16]">Nothing here yet</p>
              <p className="mt-1 text-sm text-stone-500">
                Pick a pizza, a burger or something to share. It will show up here.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 rounded-full bg-[#78001b] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#5c0014]"
              >
                Browse the menu
              </button>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-stone-200/70 overflow-y-auto px-5">
              {cart.map((item) => {
                const { image, details } = describeLine(item, menu);
                return (
                  <li key={item.key} className="flex gap-3 py-4">
                    {image && (
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                        <ProductImage src={image} alt="" label={item.name} compact />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start gap-2">
                        <p className="flex-1 font-black leading-snug text-[#3d0a16]">{item.name}</p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.key)}
                          aria-label={`Remove ${item.name}`}
                          className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {details && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-stone-500">{details}</p>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-full bg-white p-0.5 ring-1 ring-stone-200">
                          <button
                            type="button"
                            onClick={() => onChangeQuantity(item.key, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="grid h-7 w-7 place-items-center rounded-full text-[#3d0a16] transition-colors hover:bg-[#f6e6d6]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-7 text-center text-sm font-black tabular-nums text-[#3d0a16]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeQuantity(item.key, 1)}
                            aria-label={`Add one ${item.name}`}
                            className="grid h-7 w-7 place-items-center rounded-full bg-[#78001b] text-white transition-colors hover:bg-[#5c0014]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-black tabular-nums text-[#3d0a16]">
                          {formatMoney(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-stone-200/70 bg-white px-5 pb-5 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-stone-500">Subtotal</span>
                <span className="text-2xl font-black tabular-nums text-[#3d0a16]">
                  {formatMoney(subtotal)}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-stone-400">Delivery fee is added at checkout.</p>
              <button
                type="button"
                onClick={onCheckout}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#78001b] text-sm font-bold text-white transition-colors hover:bg-[#5c0014] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78001b] focus-visible:ring-offset-2"
              >
                Continue to checkout
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
