import { toast } from '@/components/ui/sonner';
import type { CartItem, CustomerItem, OrderType, RestaurantTableItem } from '@/lib/types';
import type { DiscountType } from '@/components/POS/cart-math';
import { api, ApiError } from '@/lib/api-client';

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

/** Runs the request; a refusal from the server becomes a toast and `false`. */
async function accepted(request: Promise<unknown>): Promise<boolean> {
  try {
    await request;
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status > 0) {
      toast.error(error.message);
      return false;
    }
    throw error;
  }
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
    const ok = await accepted(
      api.put(
        `/api/orders/${activeOrderId}`,
        {
          items: cart,
          tableId: selectedTable?.id || null,
          tableNo: selectedTable?.name || tableNo || null,
          orderType,
          status: 'PENDING',
          paymentStatus: 'UNPAID',
        },
        { errorMessage: 'Failed to update kitchen order' },
      ),
    );
    if (!ok) return false;

    toast.success(`Updated Kitchen Order for ${selectedTable?.name || tableNo}!`);
    return true;
  }

  // Create new open table order
  const ok = await accepted(
    api.post(
      '/api/orders',
      {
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
      },
      { errorMessage: 'Failed to create open order' },
    ),
  );
  if (!ok) return false;

  toast.success(`Order sent to Kitchen for ${selectedTable?.name || tableNo || 'Table'}!`);
  return true;
}
