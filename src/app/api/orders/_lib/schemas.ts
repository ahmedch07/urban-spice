import { z } from 'zod';
import { count, flag, optionalMoney } from '@/lib/validation';
import { ORDER_STATUSES } from '@/lib/schemas/forms';

/*
 * Request bodies of the staff order routes (POS checkout, edits, kitchen status).
 * Ids stay loose on purpose: an unknown or malformed id is stored as null by the
 * routes (custom pizzas, the POS "Extra Topping"), so only their type is checked here.
 */

const looseId = z.string().max(64).nullish();
const label = (max: number) => z.string().trim().max(max).nullish();

export const orderItemToppingSchema = z.object({
  toppingId: looseId,
  name: label(100),
  toppingName: label(100),
  price: optionalMoney('Topping price'),
});

export const orderItemSchema = z.object({
  productId: looseId,
  flavorId: looseId,
  sizeId: looseId,
  crustId: looseId,
  isPizza: flag.optional(),
  productName: label(200),
  flavorName: label(100),
  sizeName: label(100),
  crustName: label(100),
  specialInstructions: label(500),
  quantity: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    count('Quantity', 1, 999).optional(),
  ),
  unitPrice: optionalMoney('Unit price'),
  itemDiscount: optionalMoney('Item discount'),
  totalPrice: optionalMoney('Item total'),
  toppings: z.array(orderItemToppingSchema).max(30, 'Too many toppings on one item').optional(),
});
export type OrderItemInput = z.output<typeof orderItemSchema>;
export type OrderItemToppingInput = z.output<typeof orderItemToppingSchema>;

const orderType = z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);
const paymentMethod = z.enum(['CASH', 'CARD', 'BANK', 'ONLINE']);
const paymentStatus = z.enum(['UNPAID', 'PAID', 'PARTIAL']);
const orderItems = z
  .array(orderItemSchema, { required_error: 'Cart cannot be empty' })
  .min(1, 'Cart cannot be empty')
  .max(100, 'Too many items in one order');

/** POST /api/orders — a new POS order. */
export const createOrderSchema = z
  .object({
    customerId: looseId,
    riderId: looseId,
    tableId: looseId,
    tableNo: z
      .union([z.string(), z.number()])
      .nullish()
      .transform((v) => (v === null || v === undefined ? v : String(v).trim().slice(0, 40))),
    orderType: orderType.optional(),
    items: orderItems,
    discount: optionalMoney('Discount'),
    discountType: z.enum(['FIXED', 'PERCENTAGE']).optional(),
    tax: optionalMoney('Tax rate').refine((v) => v === undefined || v <= 100, {
      message: 'Tax rate cannot be more than 100%',
    }),
    deliveryFee: optionalMoney('Delivery fee'),
    paymentMethod: paymentMethod.optional(),
    amountPaid: optionalMoney('Amount paid'),
    notes: label(500),
    isPendingPayment: flag.optional(),
    paymentStatus: paymentStatus.optional(),
  })
  .refine((v) => v.discountType !== 'PERCENTAGE' || (v.discount ?? 0) <= 100, {
    path: ['discount'],
    message: 'A percentage discount cannot be more than 100%',
  });

/** PUT /api/orders/[id] — any subset: status change, edit, settlement. */
export const updateOrderSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: paymentStatus.optional(),
  orderType: orderType.optional(),
  tableId: looseId,
  tableNo: label(40),
  riderId: looseId,
  riderName: label(80),
  riderPhone: label(20),
  deliveryFee: optionalMoney('Delivery fee'),
  paymentMethod: paymentMethod.optional(),
  amountPaid: optionalMoney('Amount paid'),
  items: z
    .array(orderItemSchema)
    .min(1, 'An order must contain at least one item')
    .max(100, 'Too many items in one order')
    .optional(),
  notes: label(500),
});
