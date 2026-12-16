import { z } from 'zod';
import { isValidObjectId } from '@/lib/utils';
import { whenMissing } from '@/lib/schemas/fields';

/* Request body of POST /api/public/orders (the customer website checkout). */

/** '' and null from the cart mean "not chosen". */
const optionalId = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().refine(isValidObjectId, 'Invalid id').optional(),
);

const publicOrderItemSchema = z.object({
  productId: z
    .string(whenMissing('One or more menu items are no longer available.'))
    .refine(isValidObjectId, 'One or more menu items are no longer available.'),
  flavorId: optionalId,
  sizeId: optionalId,
  crustId: optionalId,
  quantity: z.coerce
    .number()
    .int()
    .min(1, 'Quantity must be at least 1.')
    .max(20, 'You can order at most 20 of one item.'),
  toppingIds: z
    .array(z.string().refine(isValidObjectId, 'A selected topping is unavailable.'))
    .max(10, 'Too many toppings on one item.')
    .default([]),
  extraTopping: z.boolean().optional(),
  specialInstructions: z.string().max(300).optional(),
});

export const publicOrderSchema = z.object({
  customer: z.object(
    {
      name: z
        .string(whenMissing('Please enter a valid name and contact number.'))
        .trim()
        .min(2, 'Please enter a valid name and contact number.')
        .max(80, 'Name is too long.'),
      phone: z
        .string(whenMissing('Please enter a valid name and contact number.'))
        .trim()
        .min(5, 'Please enter a valid name and contact number.')
        .max(20, 'Contact number is too long.')
        .regex(/^[0-9+\-\s()]+$/, 'Please enter a valid contact number.'),
      address: z.string().trim().max(300, 'Address is too long.').optional().default(''),
    },
    whenMissing('Please enter a valid name and contact number.'),
  ),
  orderType: z.enum(['DELIVERY', 'TAKEAWAY']).default('TAKEAWAY'),
  paymentMethod: z.enum(['CASH', 'CARD', 'ONLINE']).default('CASH'),
  items: z
    .array(publicOrderItemSchema, whenMissing('Your cart is empty or contains too many items.'))
    .min(1, 'Your cart is empty or contains too many items.')
    .max(30, 'Your cart is empty or contains too many items.'),
  notes: z.string().max(300).optional(),
});

export type PublicOrderItem = z.infer<typeof publicOrderItemSchema>;
