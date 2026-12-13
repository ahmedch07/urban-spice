import type { ObjectId } from 'mongodb';

/**
 * Shape of every MongoDB collection the app uses.
 *
 * Collection names are the existing model names (`Order`, `OrderItem`, ...)
 * so existing data keeps working unchanged. Relations are stored as ObjectId
 * fields (`orderId`, `categoryId`, ...) pointing at another collection's `_id`.
 *
 * `*Doc` types describe what is stored. API responses use `Plain<XDoc>`
 * (see helpers.ts): `_id` becomes `id` and ObjectIds become strings.
 */

export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  phone: string | null;
  password: string;
  role: string; // ADMIN, CASHIER, MANAGER
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerDoc {
  _id: ObjectId;
  name: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RiderDoc {
  _id: ObjectId;
  name: string;
  phone: string;
  vehicleNo: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RestaurantTableDoc {
  _id: ObjectId;
  name: string;
  number: number;
  capacity: number;
  status: string; // AVAILABLE, OCCUPIED, RESERVED
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductDoc {
  _id: ObjectId;
  name: string;
  SKU: string;
  description: string | null;
  image: string | null;
  categoryId: ObjectId;
  basePrice: number;
  costPrice: number;
  stock: number;
  minStock: number;
  isPizza: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PizzaFlavorDoc {
  _id: ObjectId;
  name: string;
  description: string | null;
  image: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PizzaSizeDoc {
  _id: ObjectId;
  name: string;
  code: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PizzaFlavorPriceDoc {
  _id: ObjectId;
  flavorId: ObjectId;
  sizeId: ObjectId;
  price: number;
}

export interface CrustDoc {
  _id: ObjectId;
  name: string;
  additionalPrice: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ToppingDoc {
  _id: ObjectId;
  name: string;
  additionalPrice: number;
  stock: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SalesDayDoc {
  _id: ObjectId;
  dateKey: string;
  status: string; // OPEN, CLOSED
  openedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
}

export interface OrderDoc {
  _id: ObjectId;
  invoiceNo: string;
  customerId: ObjectId | null;
  riderId: ObjectId | null;
  riderName: string | null;
  riderPhone: string | null;
  tableId: ObjectId | null;
  tableNo: string | null;
  userId: ObjectId;
  salesDayId: ObjectId | null;
  orderType: string; // DINE_IN, TAKEAWAY, DELIVERY
  source: string; // POS, ONLINE
  status: string;
  paymentStatus: string; // UNPAID, PAID, PARTIAL
  subtotal: number;
  discount: number;
  discountType: string; // FIXED, PERCENTAGE
  tax: number;
  deliveryFee: number;
  otherFee: number;
  grandTotal: number;
  paymentMethod: string;
  amountPaid: number;
  change: number;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItemDoc {
  _id: ObjectId;
  orderId: ObjectId;
  productId: ObjectId | null;
  flavorId: ObjectId | null;
  sizeId: ObjectId | null;
  crustId: ObjectId | null;
  productName: string;
  flavorName: string | null;
  sizeName: string | null;
  crustName: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  specialInstructions: string | null;
}

export interface OrderItemToppingDoc {
  _id: ObjectId;
  orderItemId: ObjectId;
  toppingId: ObjectId | null;
  toppingName: string;
  price: number;
}

export interface InventoryItemDoc {
  _id: ObjectId;
  name: string;
  SKU: string;
  unit: string;
  currentStock: number;
  minStock: number;
  costPerUnit: number;
  supplier: string | null;
  lastUpdated: Date;
  createdAt: Date;
}

export interface InventoryTransactionDoc {
  _id: ObjectId;
  inventoryItemId: ObjectId;
  type: string;
  quantity: number;
  notes: string | null;
  createdBy: string | null;
  createdAt: Date;
}

export interface RecipeDoc {
  _id: ObjectId;
  productId: ObjectId;
  sizeId: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecipeIngredientDoc {
  _id: ObjectId;
  recipeId: ObjectId;
  inventoryItemId: ObjectId;
  quantityNeeded: number;
}

export interface StoreSettingDoc {
  _id: ObjectId;
  key: string;
  value: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditLogDoc {
  _id: ObjectId;
  userId: ObjectId | null;
  userName: string;
  action: string;
  details: string;
  ipAddress: string | null;
  createdAt: Date;
}

export interface DocTypes {
  User: UserDoc;
  Customer: CustomerDoc;
  Rider: RiderDoc;
  RestaurantTable: RestaurantTableDoc;
  Category: CategoryDoc;
  Product: ProductDoc;
  PizzaFlavor: PizzaFlavorDoc;
  PizzaSize: PizzaSizeDoc;
  PizzaFlavorPrice: PizzaFlavorPriceDoc;
  Crust: CrustDoc;
  Topping: ToppingDoc;
  SalesDay: SalesDayDoc;
  Order: OrderDoc;
  OrderItem: OrderItemDoc;
  OrderItemTopping: OrderItemToppingDoc;
  InventoryItem: InventoryItemDoc;
  InventoryTransaction: InventoryTransactionDoc;
  Recipe: RecipeDoc;
  RecipeIngredient: RecipeIngredientDoc;
  StoreSetting: StoreSettingDoc;
  AuditLog: AuditLogDoc;
}

export type ModelName = keyof DocTypes;

/**
 * How a field is filled when a document is inserted (and when an old
 * document is read without it):
 * - `opt`       optional: stored as null when not given
 * - `{d: v}`    default value v
 * - `now`       set to the current time on insert (createdAt)
 * - `touch`     set to the current time on insert and on every update (updatedAt)
 * Required fields without a default are not listed; the caller must give them.
 */
type FieldRule = 'opt' | 'now' | 'touch' | { d: unknown };

interface ModelMeta {
  fields: Record<string, FieldRule>;
  /** Fields holding ObjectId references; string values are converted on insert. */
  objectIds: string[];
}

const ts = { createdAt: 'now', updatedAt: 'touch' } as const;

export const MODELS: Record<ModelName, ModelMeta> = {
  User: {
    fields: { phone: 'opt', role: { d: 'CASHIER' }, active: { d: true }, ...ts },
    objectIds: [],
  },
  Customer: {
    fields: {
      whatsapp: 'opt',
      email: 'opt',
      address: 'opt',
      city: { d: 'Faisalabad' },
      notes: 'opt',
      ...ts,
    },
    objectIds: [],
  },
  Rider: { fields: { vehicleNo: 'opt', active: { d: true }, ...ts }, objectIds: [] },
  RestaurantTable: {
    fields: { capacity: { d: 4 }, status: { d: 'AVAILABLE' }, active: { d: true }, ...ts },
    objectIds: [],
  },
  Category: {
    fields: { description: 'opt', image: 'opt', active: { d: true }, sortOrder: { d: 0 }, ...ts },
    objectIds: [],
  },
  Product: {
    fields: {
      description: 'opt',
      image: 'opt',
      costPrice: { d: 0 },
      stock: { d: 100 },
      minStock: { d: 10 },
      isPizza: { d: false },
      active: { d: true },
      ...ts,
    },
    objectIds: ['categoryId'],
  },
  PizzaFlavor: {
    fields: { description: 'opt', image: 'opt', active: { d: true }, sortOrder: { d: 0 }, ...ts },
    objectIds: [],
  },
  PizzaSize: { fields: { sortOrder: { d: 0 }, ...ts }, objectIds: [] },
  PizzaFlavorPrice: { fields: {}, objectIds: ['flavorId', 'sizeId'] },
  Crust: { fields: { additionalPrice: { d: 0 }, active: { d: true }, ...ts }, objectIds: [] },
  Topping: {
    fields: { additionalPrice: { d: 0 }, stock: { d: 500 }, active: { d: true }, ...ts },
    objectIds: [],
  },
  SalesDay: {
    fields: { status: { d: 'OPEN' }, openedAt: 'opt', closedAt: 'opt', createdAt: 'now' },
    objectIds: [],
  },
  Order: {
    fields: {
      customerId: 'opt',
      riderId: 'opt',
      riderName: 'opt',
      riderPhone: 'opt',
      tableId: 'opt',
      tableNo: 'opt',
      salesDayId: 'opt',
      orderType: { d: 'DINE_IN' },
      source: { d: 'POS' },
      status: { d: 'PENDING' },
      paymentStatus: { d: 'UNPAID' },
      discount: { d: 0 },
      discountType: { d: 'FIXED' },
      tax: { d: 0 },
      deliveryFee: { d: 0 },
      otherFee: { d: 0 },
      paymentMethod: { d: 'CASH' },
      amountPaid: { d: 0 },
      change: { d: 0 },
      notes: 'opt',
      ...ts,
    },
    objectIds: ['customerId', 'riderId', 'tableId', 'userId', 'salesDayId'],
  },
  OrderItem: {
    fields: {
      productId: 'opt',
      flavorId: 'opt',
      sizeId: 'opt',
      crustId: 'opt',
      flavorName: 'opt',
      sizeName: 'opt',
      crustName: 'opt',
      discount: { d: 0 },
      specialInstructions: 'opt',
    },
    objectIds: ['orderId', 'productId', 'flavorId', 'sizeId', 'crustId'],
  },
  OrderItemTopping: { fields: { toppingId: 'opt' }, objectIds: ['orderItemId', 'toppingId'] },
  InventoryItem: {
    fields: {
      currentStock: { d: 0 },
      minStock: { d: 10 },
      costPerUnit: { d: 0 },
      supplier: 'opt',
      lastUpdated: 'touch',
      createdAt: 'now',
    },
    objectIds: [],
  },
  InventoryTransaction: {
    fields: { notes: 'opt', createdBy: 'opt', createdAt: 'now' },
    objectIds: ['inventoryItemId'],
  },
  Recipe: { fields: { sizeId: 'opt', ...ts }, objectIds: ['productId', 'sizeId'] },
  RecipeIngredient: { fields: {}, objectIds: ['recipeId', 'inventoryItemId'] },
  StoreSetting: { fields: { ...ts }, objectIds: [] },
  AuditLog: {
    fields: { userId: 'opt', ipAddress: 'opt', createdAt: 'now' },
    objectIds: ['userId'],
  },
};
