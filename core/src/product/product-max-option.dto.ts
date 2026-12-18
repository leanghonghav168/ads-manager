import { z } from 'zod';

const optionalSkuSchema = z
  .string()
  .trim()
  .max(120, 'SKU must be 120 characters or fewer.')
  .transform((value) => (value === '' ? null : value))
  .nullable()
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
  })
  .refine(
    (data) =>
      (data.variant_ids !== undefined && data.variant_ids.length > 0) ||
      (data.selections !== undefined && data.selections.length > 0),
    {
      message: 'Select at least one option variant for this combination.',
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

export type ProductMaxOptionSelectionInputDto = z.infer<typeof selectionInputSchema>;
export type CreateProductMaxOptionDto = z.infer<typeof createProductMaxOptionSchema>;
export type UpdateProductMaxOptionDto = z.infer<typeof updateProductMaxOptionSchema>;
export type GenerateProductMaxOptionsDto = z.infer<typeof generateProductMaxOptionsSchema>;
