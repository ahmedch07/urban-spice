import { z } from 'zod';
import { count, money, phoneNumber, requiredText } from './fields';

/*
 * Form schemas shared by react-hook-form (browser) and the API routes (server),
 * so both sides accept and reject the same input.
 */

export const riderFormSchema = z.object({
  name: requiredText('Name', 80).refine((v) => v.length >= 2, 'Name is too short'),
  phone: phoneNumber(),
  vehicleNo: z.string().trim().max(20, 'Vehicle number is too long').optional().default(''),
});
export type RiderFormInput = z.input<typeof riderFormSchema>;
export type RiderFormValues = z.output<typeof riderFormSchema>;

export const tableFormSchema = z.object({
  name: requiredText('Table name', 60),
  number: count('Table number', 1, 9999),
  capacity: count('Capacity', 1, 50),
});
export type TableFormInput = z.input<typeof tableFormSchema>;
export type TableFormValues = z.output<typeof tableFormSchema>;

export const checkoutFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name.').max(80, 'Name is too long.'),
    phone: phoneNumber('Contact number'),
    address: z.string().trim().max(300, 'Address is too long.'),
    orderType: z.enum(['DELIVERY', 'TAKEAWAY']),
    paymentMethod: z.enum(['CASH', 'CARD', 'ONLINE']),
  })
  .superRefine((value, ctx) => {
    if (value.orderType === 'DELIVERY' && value.address.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['address'],
        message: 'Please enter your complete delivery address.',
      });
    }
  });
export type CheckoutFormValues = z.output<typeof checkoutFormSchema>;

/** POS bill settlement. Cash must cover the bill; other methods are paid in full. */
export const paymentFormSchema = (grandTotal: number) =>
  z
    .object({
      paymentMethod: z.enum(['CASH', 'CARD', 'BANK', 'ONLINE']),
      amountPaid: money('Cash received'),
      notes: z.string().trim().max(300, 'Notes are too long'),
    })
    .superRefine((value, ctx) => {
      if (value.paymentMethod === 'CASH' && value.amountPaid < grandTotal) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amountPaid'],
          message: `Cash received is less than the bill (${grandTotal})`,
        });
      }
    })
    .transform((value) =>
      value.paymentMethod === 'CASH' ? value : { ...value, amountPaid: grandTotal },
    );
export type PaymentFormInput = z.input<ReturnType<typeof paymentFormSchema>>;
export type PaymentFormValues = z.output<ReturnType<typeof paymentFormSchema>>;

export const ORDER_STATUSES = [
  'PENDING',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
] as const;

const editableOrderItemSchema = z.object({
  productId: z.string().nullish(),
  productName: z.string().min(1),
  unitPrice: z.number().finite().min(0),
  quantity: z
    .number()
    .int()
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity must be at most 99'),
  // Toppings come from the saved order and are sent back unchanged.
  toppings: z.array(
    z.object({
      id: z.string().optional(),
      toppingId: z.string().nullish(),
      toppingName: z.string().optional(),
      name: z.string().optional(),
      price: z.number(),
    }),
  ),
});

/** Back-office order edit (orders and reports pages). */
export const orderEditFormSchema = z
  .object({
    status: z.enum(ORDER_STATUSES),
    paymentStatus: z.enum(['UNPAID', 'PAID', 'PARTIAL']),
    orderType: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
    paymentMethod: z.enum(['CASH', 'CARD', 'BANK', 'ONLINE']),
    tableNo: z.string().trim().max(40, 'Table name is too long'),
    riderId: z.string(),
    items: z.array(editableOrderItemSchema).min(1, 'Add at least one item before saving.'),
  })
  .transform((value) => ({
    ...value,
    tableNo: value.orderType === 'DINE_IN' ? value.tableNo || null : null,
    riderId: value.orderType === 'DELIVERY' ? value.riderId || null : null,
  }));
export type OrderEditFormInput = z.input<typeof orderEditFormSchema>;
export type OrderEditFormValues = z.output<typeof orderEditFormSchema>;

const optionalEmail = z
  .string()
  .trim()
  .max(254, 'Email is too long')
  .email('Invalid email address')
  .optional()
  .or(z.literal(''));
const optionalField = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is too long`).optional();

/** Quick-add customer at the POS (name, phone, address). */
export const customerQuickFormSchema = z.object({
  name: requiredText('Customer name', 80),
  phone: phoneNumber(),
  address: optionalField(300, 'Address'),
});
export type CustomerQuickFormValues = z.output<typeof customerQuickFormSchema>;

/** Full customer profile (customers page) — also what the API accepts. */
export const customerFormSchema = customerQuickFormSchema.extend({
  whatsapp: z
    .string()
    .trim()
    .max(20, 'WhatsApp number is too long')
    .regex(/^[0-9+\-\s()]*$/, 'WhatsApp number can only contain digits, +, - and spaces')
    .optional(),
  email: optionalEmail,
  city: optionalField(60, 'City'),
  notes: optionalField(500, 'Notes'),
});
export type CustomerFormValues = z.output<typeof customerFormSchema>;

export const STAFF_ROLES = ['CASHIER', 'ADMIN', 'MANAGER'] as const;
const employeeBase = {
  name: requiredText('Employee name', 80),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .max(254, 'Email is too long')
    .email('Invalid email address'),
  phone: optionalField(20, 'Phone'),
  role: z.enum(STAFF_ROLES),
};
const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const createEmployeeFormSchema = z.object({ ...employeeBase, password: newPassword });
export type CreateEmployeeFormValues = z.output<typeof createEmployeeFormSchema>;

/** Editing: leave the password empty to keep the current one. */
export const editEmployeeFormSchema = z.object({
  ...employeeBase,
  password: newPassword.optional().or(z.literal('')),
});
export type EditEmployeeFormInput = z.input<typeof editEmployeeFormSchema>;
export type EditEmployeeFormValues = z.output<typeof editEmployeeFormSchema>;
