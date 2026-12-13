import { toast } from '@/components/ui/sonner';
import type { CartItem, CustomerItem, OrderType, RestaurantTableItem } from '@/lib/types';
import type { DiscountType } from '@/components/POS/cart-math';

interface SendToKitchenInput {
  activeOrderId: string | null;
  cart: CartItem[];
  selectedTable: RestaurantTableItem | null;
  selectedCustomer: CustomerItem | null;
  tableNo: string;
  orderType: OrderType;
  discount: number;
  discountType: DiscountType;
  taxRate: number;
}

/**
 * Hold a dine-in tab: update the open table order if one is active, otherwise
 * create a new unpaid order. Shows the success/error toast and resolves to
 * `true` only when the API accepted the order. Network errors are thrown.
 */
export async function sendOrderToKitchen({
  activeOrderId,
  cart,
  selectedTable,
  selectedCustomer,
  tableNo,
  orderType,
  discount,
  discountType,
  taxRate,
}: SendToKitchenInput): Promise<boolean> {
  if (activeOrderId) {
    // Update existing open table order
    const res = await fetch(`/api/orders/${activeOrderId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart,
        tableId: selectedTable?.id || null,
        tableNo: selectedTable?.name || tableNo || null,
        orderType,
        status: 'PENDING',
        paymentStatus: 'UNPAID',
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error || 'Failed to update kitchen order');
      return false;
    }

    toast.success(`Updated Kitchen Order for ${selectedTable?.name || tableNo}!`);
    return true;
  }

  // Create new open table order
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId: selectedCustomer?.id || null,
      tableId: selectedTable?.id || null,
      tableNo: selectedTable?.name || tableNo || null,
      orderType,
      items: cart,
      discount,
      discountType,
      tax: taxRate,
      isPendingPayment: true,
      paymentStatus: 'UNPAID',
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    toast.error(err.error || 'Failed to create open order');
    return false;
  }

  toast.success(`Order sent to Kitchen for ${selectedTable?.name || tableNo || 'Table'}!`);
  return true;
}
