import { z } from 'zod';
import { isValidDateOnly } from './stock-expiry.util.js';

const optionalSkuSchema = z
  .string()
  .trim()
  .max(120, 'SKU must be 120 characters or fewer.')
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

const dateOnlySchema = z
  .string()
  .trim()
  .refine((value) => isValidDateOnly(value), {
    message: 'Date must be a valid YYYY-MM-DD date.',
  });

const optionalDateOnlySchema = z
  .union([dateOnlySchema, z.literal(''), z.null()])
  .transform((value) => (value === '' || value === null ? null : value))
  .optional();

const selectionInputSchema = z.object({
  variant_id: z.coerce.number().int().positive().optional(),
  option_name: z.string().trim().min(1, 'Option name is required.').max(120),
  variant_name: z.string().trim().min(1, 'Variant name is required.').max(120),
});

export const createProductMaxOptionSchema = z
  .object({
    product_id: z.coerce.number().int().positive('Product is required.'),
    sku: optionalSkuSchema,
    variant_ids: z.array(z.coerce.number().int().positive()).optional(),
    selections: z.array(selectionInputSchema).optional(),
    stock: z.coerce.number().int().min(0, 'Stock cannot be negative.').default(0),
    total_price: z.coerce.number().min(0, 'Total price cannot be negative.').optional(),
    use_auto_price: z.boolean().optional(),
    stock_in_date: optionalDateOnlySchema,
    expired_date: optionalDateOnlySchema,
  })
  .refine(
    (data) =>
      (data.variant_ids !== undefined && data.variant_ids.length > 0) ||
      (data.selections !== undefined && data.selections.length > 0),
    {
      message: 'Select at least one option variant for this combination.',
    },
  )
  .refine(
    (data) => {
      if (!data.expired_date || !data.stock_in_date) return true;
      return data.expired_date >= data.stock_in_date;
    },
    {
      message: 'Expired date cannot be earlier than Stock In date.',
      path: ['expired_date'],
    },
  );

export const updateProductMaxOptionSchema = z.object({
  sku: optionalSkuSchema,
  variant_ids: z.array(z.coerce.number().int().positive()).optional(),
  selections: z.array(selectionInputSchema).optional(),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative.').optional(),
  total_price: z.union([z.coerce.number().min(0, 'Total price cannot be negative.'), z.null()]).optional(),
  use_auto_price: z.boolean().optional(),
});

export const generateProductMaxOptionsSchema = z.object({
  product_id: z.coerce.number().int().positive('Product is required.'),
  default_stock: z.coerce.number().int().min(0, 'Default stock cannot be negative.').default(0),
});

export const stockInItemSchema = z
  .object({
    product_max_option_id: z.coerce
      .number()
      .int()
      .positive('Product max option is required.'),
    qty: z.coerce.number().int().min(1, 'Stock-in quantity must be at least 1.'),
    stock_in_date: optionalDateOnlySchema,
    expired_date: optionalDateOnlySchema,
    note: z
      .string()
      .trim()
      .max(255, 'Note must be 255 characters or fewer.')
      .transform((value) => (value === '' ? null : value))
      .nullable()
      .optional(),
  })
  .refine(
    (item) => {
      if (!item.expired_date || !item.stock_in_date) return true;
      return item.expired_date >= item.stock_in_date;
    },
    {
      message: 'Expired date cannot be earlier than Stock In date.',
      path: ['expired_date'],
    },
  );

export const stockInSchema = z.object({
  items: z.array(stockInItemSchema).min(1, 'At least one stock-in item is required.'),
});

export const updateStockBatchSchema = z
  .object({
    qty_remaining: z.coerce
      .number()
      .int()
      .min(0, 'Remaining quantity cannot be negative.')
      .optional(),
    stock_in_date: dateOnlySchema.optional(),
    expired_date: optionalDateOnlySchema,
    note: z
      .string()
      .trim()
      .max(255, 'Note must be 255 characters or fewer.')
      .transform((value) => (value === '' ? null : value))
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.expired_date || !data.stock_in_date) return true;
      return data.expired_date >= data.stock_in_date;
    },
    {
      message: 'Expired date cannot be earlier than Stock In date.',
      path: ['expired_date'],
    },
  );

export type ProductMaxOptionSelectionInputDto = z.infer<typeof selectionInputSchema>;
export type CreateProductMaxOptionDto = z.infer<typeof createProductMaxOptionSchema>;
export type UpdateProductMaxOptionDto = z.infer<typeof updateProductMaxOptionSchema>;
export type GenerateProductMaxOptionsDto = z.infer<typeof generateProductMaxOptionsSchema>;
export type StockInItemDto = z.infer<typeof stockInItemSchema>;
export type StockInDto = z.infer<typeof stockInSchema>;
export type UpdateStockBatchDto = z.infer<typeof updateStockBatchSchema>;
