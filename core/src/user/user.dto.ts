import { z } from 'zod';
import { USER_ROLES, type UserPositionCode } from './user.constants.js';

const positionSchema = z.coerce
  .number()
  .int()
  .refine((value): value is UserPositionCode => value === 1 || value === 2 || value === 3, {
    message: 'Position must be 1 (superadmin), 2 (admin), or 3 (user).',
  });

const imageSchema = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' ||
      value.startsWith('data:image/') ||
      value.startsWith('http://') ||
      value.startsWith('https://'),
    {
      message: 'Image must be a valid Base64 image data URL or HTTP(S) URL.',
    },
  )
  .transform((value) => (value === '' ? null : value));

export const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  username: z.string().trim().min(2, 'Username must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  image: imageSchema.nullable().optional(),
  role: z.enum(USER_ROLES).default('client'),
  position: positionSchema.default(3),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  username: z.string().trim().min(2, 'Username must be at least 2 characters').max(80).optional(),
  email: z.string().trim().email('Please enter a valid email address').max(150).optional(),
  password: z
    .string()
    .refine((value) => value === '' || value.length >= 6, {
      message: 'Password must be at least 6 characters',
    })
    .optional(),
  image: imageSchema.nullable().optional(),
  role: z.enum(USER_ROLES).optional(),
  position: positionSchema.optional(),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;
