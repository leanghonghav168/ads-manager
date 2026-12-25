import { z } from 'zod';
import { CUSTOMER_TIERS } from '../common/numeric.util.js';

export const PAYMENT_METHODS = ['Cash', 'Card', 'QR / Bank'] as const;

const orderItemInputSchema = z
  .object({
    product_max_option_id: z.coerce.number().int().positive('Option combination is required.'),
    unit_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
    qty: z.coerce.number().int().min(0, 'Quantity cannot be negative.').optional(),
    unit_qty: z.coerce.number().int().min(0, 'Unit quantity cannot be negative.').default(0),
    item_qty: z.coerce.number().int().min(0, 'Item quantity cannot be negative.').default(0),
    manual_unit_price: z
      .union([z.coerce.number().min(0, 'Price cannot be negative.'), z.null()])
      .optional(),
    override_reason: z
      .string()
      .trim()
      .max(255)
      .transform((value) => (value === '' ? null : value))
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      (data.qty !== undefined && data.qty > 0) || data.unit_qty > 0 || data.item_qty > 0,
    {
      message: 'Quantity (units or items) must be at least 1.',
    },
  );

export const createOrderSchema = z.object({
  customer_id: z.coerce.number().int().positive().nullable().optional(),
  customer_name: z
    .string()
    .trim()
    .max(180, 'Customer name must be 180 characters or fewer.')
    .optional()
    .transform((value) => (!value ? 'Walk-in Customer' : value)),
  customer_tier: z.enum(CUSTOMER_TIERS).optional(),
  price_list_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  payment_method: z.enum(PAYMENT_METHODS).default('Cash'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative.').default(0),
  allow_below_cost: z.boolean().default(true),
  allow_negative_stock: z.boolean().default(false),
  note: z
    .string()
    .trim()
    .max(500, 'Note must be 500 characters or fewer.')
    .optional()
    .transform((value) => (!value ? null : value))
    .nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item.'),
});

export type CreateOrderItemDto = z.infer<typeof orderItemInputSchema>;
export type CreateOrderDto = z.infer<typeof createOrderSchema>;
