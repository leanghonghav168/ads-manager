import { z } from 'zod';
import { PRICE_LIST_GROUPS } from '../common/numeric.util.js';
import { isValidDateOnly } from '../product/stock-expiry.util.js';

const dateOnlySchema = z
  .string()
  .trim()
  .refine((v) => isValidDateOnly(v), {
    message: 'Date must be YYYY-MM-DD.',
  });

const optionalDateOnlySchema = z
  .union([dateOnlySchema, z.literal(''), z.null()])
  .transform((v) => (v === '' || v === null ? null : v))
  .optional();

export const createPriceListSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Code is required.')
    .max(40)
    .transform((v) => v.toUpperCase().replace(/\s+/g, '_')),
  name: z.string().trim().min(1, 'Name is required.').max(100),
  customer_group: z.enum(PRICE_LIST_GROUPS).default('custom'),
  description: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  is_default: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const updatePriceListSchema = createPriceListSchema.partial();

export const upsertPriceListItemSchema = z
  .object({
    product_max_option_id: z.coerce.number().int().positive('Product combination is required.'),
    unit_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
    selling_price: z.coerce.number().min(0, 'Selling price cannot be negative.'),
    effective_from: dateOnlySchema.optional(),
    effective_to: optionalDateOnlySchema,
    reason: z
      .string()
      .trim()
      .max(255)
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.effective_from || !data.effective_to) return true;
      return data.effective_to >= data.effective_from;
    },
    {
      message: 'Effective To date must be on or after Effective From date.',
      path: ['effective_to'],
    },
  );

export const upsertCustomerProductPriceSchema = z
  .object({
    customer_id: z.coerce.number().int().positive('Customer is required.'),
    product_max_option_id: z.coerce.number().int().positive('Product combination is required.'),
    unit_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
    selling_price: z.coerce.number().min(0, 'Selling price cannot be negative.'),
    effective_from: dateOnlySchema.optional(),
    effective_to: optionalDateOnlySchema,
    note: z
      .string()
      .trim()
      .max(255)
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.effective_from || !data.effective_to) return true;
      return data.effective_to >= data.effective_from;
    },
    {
      message: 'Effective To date must be on or after Effective From date.',
      path: ['effective_to'],
    },
  );

export const resolveCatalogPricesSchema = z.object({
  product_max_option_ids: z.array(z.coerce.number().int().positive()).optional(),
  customer_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  price_list_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  unit_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  date: dateOnlySchema.optional(),
});

export type CreatePriceListDto = z.infer<typeof createPriceListSchema>;
export type UpdatePriceListDto = z.infer<typeof updatePriceListSchema>;
export type UpsertPriceListItemDto = z.infer<typeof upsertPriceListItemSchema>;
export type UpsertCustomerProductPriceDto = z.infer<typeof upsertCustomerProductPriceSchema>;
export type ResolveCatalogPricesDto = z.infer<typeof resolveCatalogPricesSchema>;
