export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  sortOrder: number;
}

export interface ProductItem {
  id: string;
  name: string;
  SKU: string;
  description?: string | null;
  image?: string | null;
  categoryId: string;
  category?: { id: string; name: string; slug: string } | null;
  basePrice: number;
  costPrice: number;
  stock: number;
  minStock: number;
  isPizza: boolean;
  active: boolean;
}

export interface PizzaFlavorItem {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  active: boolean;
  sortOrder: number;
  flavorPrices?: {
    sizeId: string;
    price: number;
  }[];
}

export interface PizzaSizeItem {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
}

export interface CrustItem {
  id: string;
  name: string;
  additionalPrice: number;
  active: boolean;
}

export interface ToppingItem {
  id: string;
  name: string;
  additionalPrice: number;
  stock: number;
  active: boolean;
}

export interface PizzaConfig {
  flavors: PizzaFlavorItem[];
  sizes: PizzaSizeItem[];
  crusts: CrustItem[];
  toppings: ToppingItem[];
}

export interface CartItemTopping {
  toppingId: string;
  name: string;
  price: number;
}

export interface CartItem {
  cartId: string; // client temporary ID
  productId: string;
  productName: string;
  isPizza: boolean;
  flavorId?: string;
  flavorName?: string;
  sizeId?: string;
  sizeName?: string;
  crustId?: string;
  crustName?: string;
  crustPrice?: number;
  toppings: CartItemTopping[];
  specialInstructions?: string;
  unitPrice: number;
  quantity: number;
  itemDiscount: number;
  totalPrice: number;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  totalOrders?: number;
  totalSpent?: number;
}

export interface RiderItem {
  id: string;
  name: string;
  phone: string;
  vehicleNo?: string | null;
  active?: boolean;
}

export interface RestaurantTableItem {
  id: string;
  name: string;
  number: number;
  capacity: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
  active: boolean;
  activeOrder?: OrderRecord | null;
}

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
export type PaymentMethod = 'CASH' | 'CARD' | 'BANK' | 'ONLINE';
export type OrderStatus =
  'PENDING' | 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'PARTIAL';
export type OrderSource = 'POS' | 'ONLINE';

/* ------------------------------------------------------------------ */
/* API response shapes (JSON-serialised, so dates arrive as strings).  */
/* ------------------------------------------------------------------ */

export interface OrderItemToppingRecord {
  id: string;
  toppingId?: string | null;
  toppingName: string;
  price: number;
}

export interface OrderItemRecord {
  id: string;
  productId?: string | null;
  flavorId?: string | null;
  sizeId?: string | null;
  crustId?: string | null;
  productName: string;
  flavorName?: string | null;
  sizeName?: string | null;
  crustName?: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  specialInstructions?: string | null;
  toppings?: OrderItemToppingRecord[];
}

export interface OrderRecord {
  id: string;
  invoiceNo: string;
  customerId?: string | null;
  customer?: CustomerItem | null;
  riderId?: string | null;
  rider?: RiderItem | null;
  riderName?: string | null;
  riderPhone?: string | null;
  tableId?: string | null;
  table?: Pick<RestaurantTableItem, 'id' | 'name' | 'number'> | null;
  tableNo?: string | null;
  userId: string;
  user?: { id: string; name: string; email?: string } | null;
  salesDayId?: string | null;
  orderType: OrderType;
  source: OrderSource;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  discountType: 'FIXED' | 'PERCENTAGE';
  tax: number;
  deliveryFee: number;
  otherFee: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
}

export type StaffRole = 'ADMIN' | 'MANAGER' | 'CASHIER';

export interface EmployeeRecord {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: StaffRole;
  active: boolean;
  createdAt?: string;
}

export interface InventoryTransactionRecord {
  id: string;
  inventoryItemId: string;
  type: 'ADD' | 'REMOVE' | 'ADJUSTMENT' | 'PURCHASE' | 'WASTE' | 'SALE_DEDUCTION';
  quantity: number;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface InventoryItemRecord {
  id: string;
  name: string;
  SKU: string;
  unit: string;
  currentStock: number;
  minStock: number;
  costPerUnit: number;
  supplier?: string | null;
  lastUpdated: string;
  createdAt: string;
  transactions?: InventoryTransactionRecord[];
}

/** Narrow an unknown caught value to a readable message. */
export function errorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}
