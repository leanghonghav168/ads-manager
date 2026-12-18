import { z } from 'zod';

const BASE64_IMAGE_REGEX = /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/;

const categoryImageSchema = z
  .string()
  .trim()
  .min(1, 'Category image is required.')
  .regex(BASE64_IMAGE_REGEX, 'Image must be a valid Base64 image data URL.');

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.').max(120),
  image: categoryImageSchema,
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.').max(120).optional(),
  image: categoryImageSchema.nullable().optional(),
});

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
