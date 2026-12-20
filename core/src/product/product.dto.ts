import { z } from 'zod';

const BASE64_IMAGE_REGEX = /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/;

const requiredBase64ImageSchema = z
  .string()
  .trim()
  .min(1, 'Product image is required.')
  .regex(BASE64_IMAGE_REGEX, 'Product image must be a valid Base64 image data URL.');

const optionalVariantImageSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || BASE64_IMAGE_REGEX.test(value), {
    message: 'Variant image must be a valid Base64 image data URL.',
  })
  .transform((value) => (value === '' ? null : value));

const productVariantItemInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Variant name is required.').max(120),
  image: optionalVariantImageSchema.nullable().optional(),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative.').optional(),
  price: z.coerce.number().min(0, 'Price cannot be negative.'),
});

const productOptionGroupInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Option name is required.').max(120),
  product_items: z.array(productVariantItemInputSchema).default([]),
});

const optionalIdSchema = z.union([z.coerce.number().int().positive(), z.null()]).optional();

const optionalBarcodeSchema = z
  .string()
  .trim()
  .max(120, 'Barcode must be 120 characters or fewer.')
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required.').max(180),
  barcode: optionalBarcodeSchema,
  image: requiredBase64ImageSchema,
  price: z.coerce.number().min(0, 'Base price cannot be negative.'),
  discount: z.coerce.number().int().min(0).max(100).default(0),
  on_sell: z.boolean().default(true),
  category_id: optionalIdSchema,
  unittype_id: optionalIdSchema,
  option: z.array(productOptionGroupInputSchema).default([]),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required.').max(180).optional(),
  barcode: optionalBarcodeSchema,
  image: requiredBase64ImageSchema.optional(),
  price: z.coerce.number().min(0, 'Base price cannot be negative.').optional(),
  discount: z.coerce.number().int().min(0).max(100).optional(),
  on_sell: z.boolean().optional(),
  category_id: optionalIdSchema,
  unittype_id: optionalIdSchema,
  option: z.array(productOptionGroupInputSchema).optional(),
});

export type ProductOptionGroupInputDto = z.infer<typeof productOptionGroupInputSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
