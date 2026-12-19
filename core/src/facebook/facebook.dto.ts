import { z } from 'zod';

const FACEBOOK_PAGE_ID_REGEX = /^\d{5,32}$/;
const FACEBOOK_GRAPH_VERSION_REGEX = /^v\d+\.\d+$/;

export const facebookPageIdSchema = z
  .string()
  .trim()
  .min(5, 'Facebook Page ID is required.')
  .max(120)
  .regex(FACEBOOK_PAGE_ID_REGEX, 'Facebook Page ID must be a numeric ID (e.g. 123456789012345).');

export const facebookAccessTokenSchema = z
  .string()
  .trim()
  .min(20, 'Page Access Token looks too short.')
  .max(2048);

export const facebookGraphVersionSchema = z
  .string()
  .trim()
  .regex(FACEBOOK_GRAPH_VERSION_REGEX, 'Graph API version must look like v22.0.')
  .default('v22.0');

export const createFacebookSettingSchema = z.object({
  name: z.string().trim().min(1, 'Configuration name is required.').max(120),
  page_id: facebookPageIdSchema,
  page_access_token: facebookAccessTokenSchema,
  app_id: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  app_secret: z
    .string()
    .trim()
    .max(256)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  graph_api_version: facebookGraphVersionSchema.optional().default('v22.0'),
  default_footer: z.string().trim().max(1000).nullable().optional(),
  is_active: z.boolean().optional().default(true),
  is_default: z.boolean().optional().default(false),
});

export const updateFacebookSettingSchema = z.object({
  name: z.string().trim().min(1, 'Configuration name is required.').max(120).optional(),
  page_id: facebookPageIdSchema.optional(),
  page_access_token: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => val === undefined || val === '' || val.length >= 20,
      'Page Access Token looks too short.',
    ),
  app_id: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((value) => (value === undefined ? undefined : value ? value : null)),
  app_secret: z
    .string()
    .trim()
    .max(256)
    .optional()
    .nullable(),
  graph_api_version: facebookGraphVersionSchema.optional(),
  default_footer: z.string().trim().max(1000).nullable().optional(),
  is_active: z.boolean().optional(),
  is_default: z.boolean().optional(),
});

export const testFacebookConnectionSchema = z.object({
  page_id: facebookPageIdSchema,
  page_access_token: facebookAccessTokenSchema,
  graph_api_version: facebookGraphVersionSchema.optional().default('v22.0'),
});

export const discoverFacebookPagesSchema = z.object({
  access_token: facebookAccessTokenSchema,
  graph_api_version: facebookGraphVersionSchema.optional().default('v22.0'),
});

export const sendFacebookTestPostSchema = z.object({
  message: z.string().trim().min(1).max(2000).optional(),
  link: z
    .string()
    .trim()
    .url('Link must be a valid http/https URL.')
    .nullable()
    .optional()
    .or(z.literal('')),
});

const postImageSchema = z.string().trim().min(1);

export const createFacebookPostSchema = z
  .object({
    product_id: z.coerce.number().int().positive('Product is required.').optional(),
    product_ids: z
      .array(z.coerce.number().int().positive())
      .min(1, 'Select at least one product.')
      .max(20, 'You can select up to 20 products per post.')
      .optional(),
    facebook_setting_id: z.coerce.number().int().positive().optional(),
    message: z.string().trim().min(1, 'Post message is required.').max(63206),
    images: z.array(postImageSchema).max(10, 'Supports up to 10 photos per Facebook post.').optional(),
    link: z
      .string()
      .trim()
      .url('Link must be a valid http/https URL.')
      .nullable()
      .optional()
      .or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (!data.product_id && (!data.product_ids || data.product_ids.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['product_ids'],
        message: 'Select at least one product.',
      });
    }
  });

export type CreateFacebookSettingDto = z.infer<typeof createFacebookSettingSchema>;
export type UpdateFacebookSettingDto = z.infer<typeof updateFacebookSettingSchema>;
export type TestFacebookConnectionDto = z.infer<typeof testFacebookConnectionSchema>;
export type DiscoverFacebookPagesDto = z.infer<typeof discoverFacebookPagesSchema>;
export type SendFacebookTestPostDto = z.infer<typeof sendFacebookTestPostSchema>;
export type CreateFacebookPostDto = z.infer<typeof createFacebookPostSchema>;
