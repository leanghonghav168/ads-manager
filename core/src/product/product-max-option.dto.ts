import { z } from 'zod';
import { COST_INPUT_MODES, CUSTOMER_TIERS } from '../common/numeric.util.js';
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

const optionalMoneySchema = z
  .union([z.coerce.number().min(0, 'Price cannot be negative.'), z.literal(''), z.null()])
  .transform((value) => (value === '' || value === null ? null : Number(value)))
  .optional();

const optionalSupplierSchema = z
  .string()
  .trim()
  .max(180, 'Supplier name must be 180 characters or fewer.')
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

const selectionInputSchema = z.object({
  variant_id: z.coerce.number().int().positive().optional(),
  option_name: z.string().trim().min(1, 'Option name is required.').max(120),
  variant_name: z.string().trim().min(1, 'Variant name is required.').max(120),
});

export const priceTierEntrySchema = z.object({
  customer_tier: z.enum(CUSTOMER_TIERS),
  box_price: optionalMoneySchema,
  item_price: optionalMoneySchema,
});

export const updatePriceTiersSchema = z.object({
  tiers: z.array(priceTierEntrySchema).min(1, 'At least one price tier entry is required.'),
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
    price_tiers: z.array(priceTierEntrySchema).optional(),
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
  total_price: z
    .union([z.coerce.number().min(0, 'Total price cannot be negative.'), z.null()])
    .optional(),
  use_auto_price: z.boolean().optional(),
  price_tiers: z.array(priceTierEntrySchema).optional(),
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
    unit_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
    qty: z.coerce.number().int().min(0, 'Stock-in quantity cannot be negative.').optional(),
    unit_qty: z.coerce.number().int().min(0, 'Unit quantity cannot be negative.').default(0),
    item_qty: z.coerce.number().int().min(0, 'Item quantity cannot be negative.').default(0),
    items_per_unit: z.coerce.number().int().min(1).optional(),
    free_qty: z.coerce.number().int().min(0, 'Free quantity cannot be negative.').default(0),
    cost_input_mode: z.enum(COST_INPUT_MODES).default('total'),
    cost_amount: z.coerce.number().min(0, 'Cost cannot be negative.').optional(),
    total_cost: z.coerce.number().min(0, 'Total cost cannot be negative.').optional(),
    extra_fee: z.coerce.number().min(0, 'Extra fee cannot be negative.').default(0),
    supplier_discount: z.coerce.number().min(0, 'Supplier discount cannot be negative.').default(0),
    supplier_name: optionalSupplierSchema,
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
    (item) =>
      (item.qty !== undefined && item.qty > 0) ||
      item.unit_qty > 0 ||
      item.item_qty > 0 ||
      item.free_qty > 0,
    {
      message: 'Stock-in quantity must be at least 1.',
    },
  )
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
    gross_cost: z.coerce.number().min(0, 'Goods cost cannot be negative.').optional(),
    extra_fee: z.coerce.number().min(0, 'Extra fee cannot be negative.').optional(),
    supplier_discount: z.coerce.number().min(0, 'Discount cannot be negative.').optional(),
    total_cost: z.coerce.number().min(0, 'Total cost cannot be negative.').optional(),
    supplier_name: optionalSupplierSchema,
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

export const removeStockSchema = z
  .object({
    product_max_option_id: z.coerce
      .number()
      .int()
      .positive('Product max option is required.'),
    stock_batch_id: z
      .union([z.coerce.number().int().positive(), z.null()])
      .optional(),
    qty: z.coerce.number().int().min(0, 'Quantity cannot be negative.').optional(),
    unit_qty: z.coerce.number().int().min(0, 'Unit quantity cannot be negative.').default(0),
    item_qty: z.coerce.number().int().min(0, 'Item quantity cannot be negative.').default(0),
    items_per_unit: z.coerce.number().int().min(1).optional(),
    reason: z
      .string()
      .trim()
      .max(255, 'Reason must be 255 characters or fewer.')
      .transform((value) => (value === '' ? null : value))
      .nullable()
      .optional(),
  })
  .refine(
    (item) =>
      (item.qty !== undefined && item.qty > 0) ||
      item.unit_qty > 0 ||
      item.item_qty > 0,
    {
      message: 'Remove quantity must be at least 1.',
    },
  );

export type ProductMaxOptionSelectionInputDto = z.infer<typeof selectionInputSchema>;
export type PriceTierEntryDto = z.infer<typeof priceTierEntrySchema>;
export type UpdatePriceTiersDto = z.infer<typeof updatePriceTiersSchema>;
export type CreateProductMaxOptionDto = z.infer<typeof createProductMaxOptionSchema>;
export type UpdateProductMaxOptionDto = z.infer<typeof updateProductMaxOptionSchema>;
export type GenerateProductMaxOptionsDto = z.infer<typeof generateProductMaxOptionsSchema>;
export type StockInItemDto = z.infer<typeof stockInItemSchema>;
export type StockInDto = z.infer<typeof stockInSchema>;
export type UpdateStockBatchDto = z.infer<typeof updateStockBatchSchema>;
export type RemoveStockDto = z.infer<typeof removeStockSchema>;
