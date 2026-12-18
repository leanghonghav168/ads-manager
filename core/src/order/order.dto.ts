import { z } from 'zod';

export const PAYMENT_METHODS = ['Cash', 'Card', 'QR / Bank'] as const;

const orderItemInputSchema = z
  .object({
    product_max_option_id: z.coerce.number().int().positive('Option combination is required.'),
    qty: z.coerce.number().int().min(0, 'Quantity cannot be negative.').optional(),
    unit_qty: z.coerce.number().int().min(0, 'Unit quantity cannot be negative.').default(0),
    item_qty: z.coerce.number().int().min(0, 'Item quantity cannot be negative.').default(0),
  })
  .refine(
    (data) =>
      (data.qty !== undefined && data.qty > 0) || data.unit_qty > 0 || data.item_qty > 0,
    {
      message: 'Quantity (units or items) must be at least 1.',
    },
  );

export const createOrderSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .max(180, 'Customer name must be 180 characters or fewer.')
    .optional()
    .transform((value) => (!value ? 'Walk-in Customer' : value)),
  payment_method: z.enum(PAYMENT_METHODS).default('Cash'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative.').default(0),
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
