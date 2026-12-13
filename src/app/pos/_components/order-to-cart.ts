import type { CartItem, OrderItemRecord } from '@/lib/types';

/**
 * Convert the saved items of an open (unpaid) table order back into cart
 * lines so the tab can be edited and settled.
 *
 * Nullable API fields (flavorId, sizeName, ...) are passed through unchanged:
 * the cart is sent back to the API as-is and cart-line merging compares these
 * fields strictly, so normalising null to undefined would change behaviour.
 */
export function orderItemsToCartItems(
  items: readonly OrderItemRecord[] | null | undefined,
): CartItem[] {
  return (items || []).map(
    (item) =>
      ({
        cartId: `reopen_${item.id || Math.random()}`,
        productId: item.productId || '',
        productName: item.productName || 'Menu Item',
        isPizza: !!(item.flavorName || item.sizeName),
        flavorId: item.flavorId,
        flavorName: item.flavorName,
        sizeId: item.sizeId,
        sizeName: item.sizeName,
        crustId: item.crustId,
        crustName: item.crustName,
        toppings: (item.toppings || []).map((t) => ({
          toppingId: t.toppingId || '',
          name: t.toppingName || '',
          price: Number(t.price) || 0,
        })),
        specialInstructions: item.specialInstructions || '',
        unitPrice: Number(item.unitPrice) || 0,
        quantity: Number(item.quantity) || 1,
        itemDiscount: Number(item.discount) || 0,
        totalPrice: Number(item.total) || 0,
      }) as CartItem,
  );
}
