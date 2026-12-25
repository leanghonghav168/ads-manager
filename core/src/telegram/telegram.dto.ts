import { z } from 'zod';

const TELEGRAM_BOT_TOKEN_REGEX = /^\d+:[A-Za-z0-9_-]{20,}$/;
const TELEGRAM_CHANNEL_ID_REGEX = /^(@[A-Za-z0-9_]{4,}|-100\d{5,}|-\d{5,})$/;

export const telegramBotTokenSchema = z
  .string()
  .trim()
  .min(1, 'Bot token is required.')
  .regex(
    TELEGRAM_BOT_TOKEN_REGEX,
    'Bot token must match Telegram BotFather format (e.g. 123456789:ABC...).',
  );

export const telegramChannelIdSchema = z
  .string()
  .trim()
  .min(2, 'Channel ID is required.')
  .max(180)
  .regex(
    TELEGRAM_CHANNEL_ID_REGEX,
    'Channel ID must be @channel_username or a numeric channel ID (e.g. -1001234567890).',
  );

export const telegramParseModeSchema = z.enum(['HTML', 'MarkdownV2']);

export const createTelegramSettingSchema = z.object({
  name: z.string().trim().min(1, 'Configuration name is required.').max(120),
  bot_token: telegramBotTokenSchema,
  channel_id: telegramChannelIdSchema,
  parse_mode: telegramParseModeSchema.optional().default('HTML'),
  default_footer: z.string().trim().max(1000).nullable().optional(),
  is_active: z.boolean().optional().default(true),
  is_default: z.boolean().optional().default(false),
});

export const updateTelegramSettingSchema = z.object({
  name: z.string().trim().min(1, 'Configuration name is required.').max(120).optional(),
  bot_token: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => val === undefined || val === '' || TELEGRAM_BOT_TOKEN_REGEX.test(val),
      'Bot token must match Telegram BotFather format (e.g. 123456789:ABC...).',
    ),
  channel_id: telegramChannelIdSchema.optional(),
  parse_mode: telegramParseModeSchema.optional(),
  default_footer: z.string().trim().max(1000).nullable().optional(),
  is_active: z.boolean().optional(),
  is_default: z.boolean().optional(),
});

export const testTelegramConnectionSchema = z.object({
  bot_token: telegramBotTokenSchema,
  channel_id: telegramChannelIdSchema,
});

export const sendTelegramTestMessageSchema = z.object({
  message: z.string().trim().min(1).max(1000).optional(),
});

const postImageSchema = z.string().trim().min(1);

export const createTelegramPostSchema = z
  .object({
    product_id: z.coerce.number().int().positive('Product is required.').optional(),
    product_ids: z
      .array(z.coerce.number().int().positive())
      .min(1, 'Select at least one product.')
      .max(20, 'You can select up to 20 products per post.')
      .optional(),
    telegram_setting_id: z.coerce.number().int().positive().optional(),
    caption: z.string().trim().min(1, 'Caption is required.').max(4096),
    parse_mode: telegramParseModeSchema.optional(),
    images: z
      .array(postImageSchema)
      .max(10, 'Telegram supports up to 10 media items (photos/videos) per post.')
      .optional(),
    button_text: z.string().trim().max(120).nullable().optional(),
    button_url: z
      .string()
      .trim()
      .url('Button URL must be a valid http/https URL.')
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

    const mediaCount = data.images?.length ?? 0;
    if (mediaCount > 0 && data.caption.length > 1024) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['caption'],
        message: 'Telegram media captions cannot exceed 1024 characters.',
      });
    }

    const hasBtnText = Boolean(data.button_text?.trim());
    const hasBtnUrl = Boolean(data.button_url?.trim());
    if (hasBtnText !== hasBtnUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasBtnText ? 'button_url' : 'button_text'],
        message: 'Both button label and button URL are required together.',
      });
    }
    if (mediaCount > 1 && (hasBtnText || hasBtnUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['button_text'],
        message: 'Telegram inline buttons are only supported with 0 or 1 photo/video.',
      });
    }
  });

export const sendTelegramChatMessageSchema = z.object({
  telegram_setting_id: z.coerce.number().int().positive().optional(),
  personal_account_id: z.coerce.number().int().positive().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4096),
});

export const sendPersonalTelegramCodeSchema = z.object({
  api_id: z.coerce.number().int().positive('Telegram API ID (from my.telegram.org) is required.'),
  api_hash: z
    .string()
    .trim()
    .min(16, 'Telegram API Hash (from my.telegram.org) is required.')
    .max(128),
  phone_number: z
    .string()
    .trim()
    .min(6, 'Phone number with country code (e.g. +85512345678) is required.')
    .max(40),
  label: z.string().trim().max(120).optional(),
});

export const verifyPersonalTelegramCodeSchema = z.object({
  auth_id: z.string().trim().min(1, 'Login session ID is required.'),
  phone_code: z.string().trim().max(20).optional(),
  password: z.string().max(200).optional(),
});

export type CreateTelegramSettingDto = z.infer<typeof createTelegramSettingSchema>;
export type UpdateTelegramSettingDto = z.infer<typeof updateTelegramSettingSchema>;
export type TestTelegramConnectionDto = z.infer<typeof testTelegramConnectionSchema>;
export type SendTelegramTestMessageDto = z.infer<typeof sendTelegramTestMessageSchema>;
export type CreateTelegramPostDto = z.infer<typeof createTelegramPostSchema>;
export type SendTelegramChatMessageDto = z.infer<typeof sendTelegramChatMessageSchema>;
export type SendPersonalTelegramCodeDto = z.infer<typeof sendPersonalTelegramCodeSchema>;
export type VerifyPersonalTelegramCodeDto = z.infer<typeof verifyPersonalTelegramCodeSchema>;
