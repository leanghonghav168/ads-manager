import { z } from 'zod';

export const createUnitNameSchema = z.object({
  name: z.string().trim().min(1, 'Unit name is required.').max(80),
  active: z.boolean().default(true),
});

export const updateUnitNameSchema = z.object({
  name: z.string().trim().min(1, 'Unit name is required.').max(80).optional(),
  active: z.boolean().optional(),
});

export type CreateUnitNameDto = z.infer<typeof createUnitNameSchema>;
export type UpdateUnitNameDto = z.infer<typeof updateUnitNameSchema>;

const optionalIdSchema = z.union([z.coerce.number().int().positive(), z.null()]).optional();

export const createUnitTypeSchema = z.object({
  unit_name_id: optionalIdSchema,
  name: z.string().trim().max(80).optional(),
  item_unit_id: optionalIdSchema,
  item_name: z.string().trim().max(80).nullable().optional(),
  item: z.coerce.number().int().min(1, 'Items per unit must be at least 1.'),
  active: z.boolean().default(true),
});

export const updateUnitTypeSchema = z.object({
  unit_name_id: optionalIdSchema,
  name: z.string().trim().max(80).optional(),
  item_unit_id: optionalIdSchema,
  item_name: z.string().trim().max(80).nullable().optional(),
  item: z.coerce.number().int().min(1, 'Items per unit must be at least 1.').optional(),
  active: z.boolean().optional(),
});

export type CreateUnitTypeDto = z.infer<typeof createUnitTypeSchema>;
export type UpdateUnitTypeDto = z.infer<typeof updateUnitTypeSchema>;
