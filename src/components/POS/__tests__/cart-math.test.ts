import { describe, expect, it } from 'vitest';
import type { CartItem } from '@/lib/types';
import {
  addItemToCart,
  calculateCartSubtotal,
  calculateCartTotals,
  calculateChangeDue,
  calculateDiscountAmount,
  calculateEffectiveDeliveryFee,
  calculatePaymentTotals,
  calculateQuickCashAmount,
  calculateTaxAmount,
  countCartUnits,
  removeCartItem,
  updateCartItemQuantity,
} from '@/components/POS/cart-math';

function line(overrides: Partial<CartItem> = {}): CartItem {
  return {
    cartId: 'c1',
    productId: 'p1',
    productName: 'Fajita Pizza',
    isPizza: true,
    sizeId: 's-large',
    toppings: [],
    unitPrice: 1200,
    quantity: 1,
    itemDiscount: 0,
    totalPrice: 1200,
    ...overrides,
  };
}

describe('cart aggregates', () => {
  it('sums line totals and units', () => {
    const cart = [line(), line({ cartId: 'c2', quantity: 3, totalPrice: 600 })];
    expect(calculateCartSubtotal(cart)).toBe(1800);
    expect(countCartUnits(cart)).toBe(4);
  });
  it('handles an empty cart', () => {
    expect(calculateCartSubtotal([])).toBe(0);
    expect(countCartUnits([])).toBe(0);
  });
});

describe('discount and tax', () => {
  it('rounds percentage discounts to whole rupees', () => {
    expect(calculateDiscountAmount(1050, 7, 'PERCENTAGE')).toBe(74); // 73.5
  });
  it('caps a fixed discount at the subtotal', () => {
    expect(calculateDiscountAmount(500, 800, 'FIXED')).toBe(500);
    expect(calculateDiscountAmount(500, 100, 'FIXED')).toBe(100);
  });
  it('rounds tax', () => {
    expect(calculateTaxAmount(976, 16)).toBe(156); // 156.16
  });
  it('only charges delivery on delivery orders', () => {
    expect(calculateEffectiveDeliveryFee('DELIVERY', 150)).toBe(150);
    expect(calculateEffectiveDeliveryFee('TAKEAWAY', 150)).toBe(0);
    expect(calculateEffectiveDeliveryFee('DELIVERY')).toBe(0);
  });
});

describe('calculateCartTotals', () => {
  it('builds the cart sidebar totals', () => {
    expect(
      calculateCartTotals({
        subtotal: 2000,
        discount: 10,
        discountType: 'PERCENTAGE',
        taxRate: 16,
        orderType: 'DELIVERY',
        deliveryFee: 150,
      }),
    ).toEqual({
      subtotal: 2000,
      discountAmount: 200,
      afterDiscount: 1800,
      taxAmount: 288,
      effectiveDeliveryFee: 150,
      grandTotal: 2238,
    });
  });
  it('never goes negative', () => {
    const totals = calculateCartTotals({
      subtotal: 300,
      discount: 1000,
      discountType: 'FIXED',
      taxRate: 0,
      orderType: 'DINE_IN',
    });
    expect(totals.afterDiscount).toBe(0);
    expect(totals.grandTotal).toBe(0);
  });
});

describe('calculatePaymentTotals', () => {
  it('matches the cart when no rounding is involved', () => {
    const input = {
      subtotal: 2000,
      discount: 10,
      discountType: 'PERCENTAGE' as const,
      taxRate: 16,
      orderType: 'DINE_IN' as const,
    };
    expect(calculatePaymentTotals(input).grandTotal).toBe(calculateCartTotals(input).grandTotal);
  });

  it('KNOWN GAP: can differ from the cart by 1 rupee because it rounds only the grand total', () => {
    // Documents current behaviour; see the note in cart-math.ts before changing either side.
    const input = {
      subtotal: 1050,
      discount: 7,
      discountType: 'PERCENTAGE' as const,
      taxRate: 16,
      orderType: 'TAKEAWAY' as const,
    };
    expect(calculateCartTotals(input).grandTotal).toBe(1132);
    expect(calculatePaymentTotals(input).grandTotal).toBe(1133);
  });
});

describe('cash handling', () => {
  it('never returns negative change', () => {
    expect(calculateChangeDue(5000, 4320)).toBe(680);
    expect(calculateChangeDue(4000, 4320)).toBe(0);
  });
  it('rounds quick-cash buttons up to the next note', () => {
    expect(calculateQuickCashAmount(4320, 0)).toBe(4320);
    expect(calculateQuickCashAmount(4320, 500)).toBe(4500);
    expect(calculateQuickCashAmount(4320, 1000)).toBe(5000);
    expect(calculateQuickCashAmount(5000, 1000)).toBe(6000);
  });
});

describe('cart line operations', () => {
  it('merges identical configurations instead of adding a new line', () => {
    const cart = addItemToCart([line()], line({ cartId: 'c2', quantity: 2, totalPrice: 2400 }));
    expect(cart).toHaveLength(1);
    expect(cart[0]).toMatchObject({ cartId: 'c1', quantity: 3, totalPrice: 3600 });
  });
  it('keeps different configurations separate', () => {
    const cart = addItemToCart([line()], line({ cartId: 'c2', sizeId: 's-small' }));
    expect(cart).toHaveLength(2);
  });
  it('treats different toppings or instructions as different lines', () => {
    const withTopping = line({
      cartId: 'c2',
      toppings: [{ toppingId: 't1', name: 'Olives', price: 100 }],
    });
    expect(addItemToCart([line()], withTopping)).toHaveLength(2);
    expect(
      addItemToCart([line()], line({ cartId: 'c3', specialInstructions: 'well done' })),
    ).toHaveLength(2);
  });
  it('does not mutate the input cart', () => {
    const cart = [line()];
    addItemToCart(cart, line({ cartId: 'c2' }));
    expect(cart[0].quantity).toBe(1);
  });
  it('updates quantity and drops lines that reach zero', () => {
    const cart = [line({ quantity: 2, totalPrice: 2400 })];
    expect(updateCartItemQuantity(cart, 'c1', 1)[0]).toMatchObject({
      quantity: 3,
      totalPrice: 3600,
    });
    expect(updateCartItemQuantity(cart, 'c1', -2)).toEqual([]);
    expect(updateCartItemQuantity(cart, 'other', 5)).toEqual(cart);
  });
  it('removes a line by id', () => {
    expect(removeCartItem([line(), line({ cartId: 'c2' })], 'c1').map((i) => i.cartId)).toEqual([
      'c2',
    ]);
  });
});
