import { z } from 'zod';

export const optionItemInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Variant name is required.').max(120),
});

export const createOptionSchema = z.object({
  name: z.string().trim().min(1, 'Option name is required.').max(120),
  product_items: z.array(optionItemInputSchema).default([]),
});

export const updateOptionSchema = z.object({
  name: z.string().trim().min(1, 'Option name is required.').max(120).optional(),
  product_items: z.array(optionItemInputSchema).optional(),
});

export type OptionItemInputDto = z.infer<typeof optionItemInputSchema>;
export type CreateOptionDto = z.infer<typeof createOptionSchema>;
export type UpdateOptionDto = z.infer<typeof updateOptionSchema>;
