import { z } from 'zod';
import { CUSTOMER_TIERS } from '../common/numeric.util.js';

export const createCustomerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Customer name is required.')
    .max(180, 'Customer name must be 180 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .max(60, 'Phone number must be 60 characters or fewer.')
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
  tier: z.enum(CUSTOMER_TIERS).default('normal'),
  price_list_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  allow_negative_stock: z.boolean().default(false),
  note: z
    .string()
    .trim()
    .max(500, 'Note must be 500 characters or fewer.')
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
  is_active: z.boolean().default(true),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
