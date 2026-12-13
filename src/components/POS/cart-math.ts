/**
 * Pure cart / billing calculations used by the POS screen.
 *
 * Every function here is side-effect free so the money math can be unit
 * tested in isolation. Do not change rounding behaviour without checking the
 * cart sidebar, the payment modal and the server-side order totals together.
 */
import type { CartItem, OrderType } from '@/lib/types';

export type DiscountType = 'FIXED' | 'PERCENTAGE';

export interface CartTotalsInput {
  subtotal: number;
  discount: number;
  discountType: DiscountType;
  taxRate: number;
  orderType: OrderType;
  deliveryFee?: number;
}

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  afterDiscount: number;
  taxAmount: number;
  effectiveDeliveryFee: number;
  grandTotal: number;
}

/* ------------------------------------------------------------------ */
/* Cart aggregates                                                      */
/* ------------------------------------------------------------------ */

/** Sum of every line's total price. */
export function calculateCartSubtotal(cart: readonly Pick<CartItem, 'totalPrice'>[]): number {
  return cart.reduce((sum, item) => sum + item.totalPrice, 0);
}

/** Total number of units in the cart (sum of quantities). */
export function countCartUnits(cart: readonly Pick<CartItem, 'quantity'>[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

/* ------------------------------------------------------------------ */
/* Cart sidebar totals (rounded per step)                              */
/* ------------------------------------------------------------------ */

/**
 * Discount shown in the cart: percentage discounts are rounded to whole
 * rupees, fixed discounts are capped at the subtotal.
 */
export function calculateDiscountAmount(
  subtotal: number,
  discount: number,
  discountType: DiscountType,
): number {
  return discountType === 'PERCENTAGE'
    ? Math.round((subtotal * discount) / 100)
    : Math.min(discount, subtotal);
}

/** Tax on the discounted amount, rounded to whole rupees. */
export function calculateTaxAmount(taxableAmount: number, taxRate: number): number {
  return Math.round((taxableAmount * taxRate) / 100);
}

/** Delivery fee only applies to delivery orders. */
export function calculateEffectiveDeliveryFee(orderType: OrderType, deliveryFee?: number): number {
  return orderType === 'DELIVERY' ? Number(deliveryFee || 0) : 0;
}

/** Totals as displayed in the cart sidebar and mobile cart bar. */
export function calculateCartTotals({
  subtotal,
  discount,
  discountType,
  taxRate,
  orderType,
  deliveryFee,
}: CartTotalsInput): CartTotals {
  const discountAmount = calculateDiscountAmount(subtotal, discount, discountType);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAmount = calculateTaxAmount(afterDiscount, taxRate);
  const effectiveDeliveryFee = calculateEffectiveDeliveryFee(orderType, deliveryFee);
  const grandTotal = Math.round(afterDiscount + taxAmount + effectiveDeliveryFee);
  return { subtotal, discountAmount, afterDiscount, taxAmount, effectiveDeliveryFee, grandTotal };
}

/* ------------------------------------------------------------------ */
/* Payment modal totals (only the grand total is rounded)              */
/* ------------------------------------------------------------------ */

/**
 * Totals as computed by the payment modal. Unlike {@link calculateCartTotals}
 * the discount is neither rounded nor capped and the tax is not rounded;
 * only the grand total is rounded. Kept separate on purpose so existing
 * checkout behaviour is preserved exactly.
 */
export function calculatePaymentTotals({
  subtotal,
  discount,
  discountType,
  taxRate,
  orderType,
  deliveryFee,
}: CartTotalsInput): CartTotals {
  const discountAmount = discountType === 'PERCENTAGE' ? (subtotal * discount) / 100 : discount;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAmount = (afterDiscount * taxRate) / 100;
  const effectiveDeliveryFee = calculateEffectiveDeliveryFee(orderType, deliveryFee);
  const grandTotal = Math.round(afterDiscount + taxAmount + effectiveDeliveryFee);
  return { subtotal, discountAmount, afterDiscount, taxAmount, effectiveDeliveryFee, grandTotal };
}

/** Change to hand back to the customer; never negative. */
export function calculateChangeDue(amountPaid: number, grandTotal: number): number {
  return Math.max(0, amountPaid - grandTotal);
}

/**
 * Quick-cash button amount. `0` means exact cash; otherwise round the total
 * up to the next multiple of `increment` (or add `increment` when the total is
 * already a multiple).
 */
export function calculateQuickCashAmount(grandTotal: number, increment: number): number {
  if (increment === 0) return grandTotal;
  const rounded = Math.ceil(grandTotal / increment) * increment;
  return rounded > grandTotal ? rounded : grandTotal + increment;
}

/* ------------------------------------------------------------------ */
/* Cart line operations                                                 */
/* ------------------------------------------------------------------ */

/** Two cart lines are the same product configuration and can be merged. */
export function isSameCartConfiguration(a: CartItem, b: CartItem): boolean {
  return (
    a.productId === b.productId &&
    a.flavorId === b.flavorId &&
    a.sizeId === b.sizeId &&
    a.crustId === b.crustId &&
    JSON.stringify(a.toppings) === JSON.stringify(b.toppings) &&
    a.specialInstructions === b.specialInstructions
  );
}

/**
 * Add a line to the cart, merging quantities into an existing line with the
 * same configuration (the existing line's unit price is kept).
 */
export function addItemToCart(cart: readonly CartItem[], item: CartItem): CartItem[] {
  const existingIdx = cart.findIndex((i) => isSameCartConfiguration(i, item));
  if (existingIdx > -1) {
    const updated = [...cart];
    const current = updated[existingIdx];
    const newQty = current.quantity + item.quantity;
    updated[existingIdx] = {
      ...current,
      quantity: newQty,
      totalPrice: newQty * current.unitPrice,
    };
    return updated;
  }
  return [...cart, item];
}

/** Change a line's quantity by `delta`; lines that drop to zero are removed. */
export function updateCartItemQuantity(
  cart: readonly CartItem[],
  cartId: string,
  delta: number,
): CartItem[] {
  return cart.flatMap((item) => {
    if (item.cartId !== cartId) return [item];
    const newQty = item.quantity + delta;
    if (newQty <= 0) return [];
    return [{ ...item, quantity: newQty, totalPrice: newQty * item.unitPrice }];
  });
}

/** Remove a line from the cart. */
export function removeCartItem(cart: readonly CartItem[], cartId: string): CartItem[] {
  return cart.filter((i) => i.cartId !== cartId);
}
