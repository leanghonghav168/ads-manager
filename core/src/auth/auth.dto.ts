import { z } from 'zod';

export const loginSchema = z
  .object({
    username: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.username || data.email), {
    message: 'Username or email is required',
    path: ['username'],
  });

export type LoginDto = z.infer<typeof loginSchema>;

export interface JwtPayload {
  sub: number;
  username: string;
  email: string;
  role: string;
}
