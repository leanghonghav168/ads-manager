import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { Product } from '../product/product.entity.js';
import { callTelegramApi } from './telegram-api.util.js';
import type { CreateTelegramPostDto } from './telegram.dto.js';
import { TelegramPost, type TelegramPostStatus } from './telegram-post.entity.js';
import type { TelegramParseMode } from './telegram-setting.entity.js';
import { TelegramService } from './telegram.service.js';

export interface TelegramPostResponse {
  id: number;
  telegram_setting_id: number | null;
  product_id: number | null;
  product_ids: number[];
  product_names: string[];
  product_name: string;
  channel_id: string;
  channel_title: string | null;
  caption: string;
  parse_mode: TelegramParseMode;
  image_count: number;
  button_text: string | null;
  button_url: string | null;
  status: TelegramPostStatus;
  telegram_message_id: number | null;
  error_message: string | null;
  sent_at: Date | null;
  created_at: Date;
}

export interface TelegramPostDetailResponse extends TelegramPostResponse {
  images: string[];
}

type TelegramMediaKind = 'photo' | 'video';

interface ParsedBase64Media {
  kind: TelegramMediaKind;
  mimeType: string;
  ext: string;
  buffer: Buffer;
}

interface TelegramMessageResult {
  message_id: number;
}

function normalizeMediaExtension(kind: TelegramMediaKind, rawSubtype: string): string {
  const clean = rawSubtype.toLowerCase();
  if (kind === 'photo') {
    if (clean === 'jpeg') return 'jpg';
    return clean.replace(/[^a-z0-9]/g, '') || 'jpg';
  }
  if (clean === 'quicktime') return 'mov';
  if (clean === 'x-m4v') return 'm4v';
  if (clean === 'x-matroska') return 'mkv';
  return clean.replace(/[^a-z0-9]/g, '') || 'mp4';
}

function parseBase64MediaDataUrl(value: string): ParsedBase64Media | null {
  const match =
    /^data:((image|video)\/([a-zA-Z0-9.+-]+))(?:;[^;,]+)*;base64,([A-Za-z0-9+/=]+)$/.exec(
      value.trim(),
    );
  if (!match) return null;

  const mimeType = match[1]!;
  const kind: TelegramMediaKind = match[2] === 'video' ? 'video' : 'photo';
  const rawSubtype = match[3]!;
  const base64Data = match[4]!;
  const ext = normalizeMediaExtension(kind, rawSubtype);

  return {
    kind,
    mimeType,
    ext,
    buffer: Buffer.from(base64Data, 'base64'),
  };
}

function detectMediaKind(value: string): TelegramMediaKind {
  const parsed = parseBase64MediaDataUrl(value);
  if (parsed) return parsed.kind;
  return /\.(mp4|mov|webm|m4v|mkv)(\?|#|$)/i.test(value.trim()) ? 'video' : 'photo';
}

@Injectable()
export class TelegramPostService {
  constructor(
    @InjectRepository(TelegramPost)
    private readonly postRepository: Repository<TelegramPost>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly telegramService: TelegramService,
  ) {}

  async findAll(): Promise<TelegramPostResponse[]> {
    const rows = await this.postRepository.find({
      order: { id: 'DESC' },
      take: 100,
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findById(id: number): Promise<TelegramPostDetailResponse> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram post #${id} not found.`);
    }
    return {
      ...this.toResponse(existing),
      images: existing.images ?? [],
    };
  }

  async publish(dto: CreateTelegramPostDto): Promise<TelegramPostResponse> {
    const rawIds = [
      ...(dto.product_ids ?? []),
      ...(dto.product_id !== undefined ? [dto.product_id] : []),
    ];
    const uniqueIds = Array.from(new Set(rawIds));
    if (uniqueIds.length === 0) {
      throw new BadRequestException('Select at least one product.');
    }

    const foundProducts = await this.productRepository.find({
      where: { id: In(uniqueIds) },
    });
    const byId = new Map(foundProducts.map((item) => [item.id, item]));
    const orderedProducts: Product[] = [];
    for (const id of uniqueIds) {
      const prod = byId.get(id);
      if (!prod) {
        throw new NotFoundException(`Product #${id} not found.`);
      }
      orderedProducts.push(prod);
    }

    const { setting, botToken } = await this.telegramService.getDecryptedConfig(
      dto.telegram_setting_id,
    );
    if (!setting.is_active) {
      throw new BadRequestException(
        `Telegram bot "${setting.name}" is inactive. Activate it in Settings → Telegram Bot first.`,
      );
    }

    const images =
      dto.images !== undefined
        ? dto.images.map((item) => item.trim()).filter(Boolean).slice(0, 10)
        : orderedProducts
            .map((item) => item.image?.trim())
            .filter((img): img is string => Boolean(img))
            .slice(0, 10);

    const parseMode = dto.parse_mode ?? setting.parse_mode;
    const buttonText = dto.button_text?.trim() || null;
    const buttonUrl = dto.button_url?.trim() || null;

    if (images.length > 0 && dto.caption.length > 1024) {
      throw new BadRequestException('Telegram media captions cannot exceed 1024 characters.');
    }

    const productNames = orderedProducts.map((p) => p.name);
    const primaryProduct = orderedProducts[0]!;
    const summaryName =
      orderedProducts.length === 1
        ? primaryProduct.name
        : `${primaryProduct.name} (+${orderedProducts.length - 1} more)`.slice(0, 180);

    const record = this.postRepository.create({
      telegram_setting_id: setting.id,
      product_id: primaryProduct.id,
      product_ids: orderedProducts.map((p) => p.id),
      product_names: productNames,
      product_name: summaryName,
      channel_id: setting.channel_id,
      channel_title: setting.channel_title,
      caption: dto.caption,
      parse_mode: parseMode,
      image_count: images.length,
      images,
      button_text: buttonText,
      button_url: buttonUrl,
      status: 'failed',
      telegram_message_id: null,
      error_message: null,
      sent_at: null,
    });

    return this.executeAndPersist(record, botToken);
  }

  async retry(id: number): Promise<TelegramPostResponse> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram post #${id} not found.`);
    }

    const { setting, botToken } = await this.telegramService.getDecryptedConfig(
      existing.telegram_setting_id ?? undefined,
    );
    if (!setting.is_active) {
      throw new BadRequestException(
        `Telegram bot "${setting.name}" is inactive. Activate it in Settings → Telegram Bot first.`,
      );
    }

    existing.telegram_setting_id = setting.id;
    existing.channel_id = setting.channel_id;
    existing.channel_title = setting.channel_title;

    return this.executeAndPersist(existing, botToken);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram post #${id} not found.`);
    }

    await this.postRepository.remove(existing);
    return { success: true };
  }

  private async executeAndPersist(
    record: TelegramPost,
    botToken: string,
  ): Promise<TelegramPostResponse> {
    try {
      const messageId = await this.dispatchToTelegram({
        botToken,
        channelId: record.channel_id,
        caption: record.caption,
        parseMode: record.parse_mode,
        images: record.images ?? [],
        buttonText: record.button_text,
        buttonUrl: record.button_url,
      });

      record.status = 'sent';
      record.telegram_message_id = messageId;
      record.error_message = null;
      record.sent_at = new Date();
      const saved = await this.postRepository.save(record);
      return this.toResponse(saved);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to send product post to Telegram.';
      record.status = 'failed';
      record.error_message = message;
      await this.postRepository.save(record);
      throw new BadRequestException(message);
    }
  }

  private async dispatchToTelegram(params: {
    botToken: string;
    channelId: string;
    caption: string;
    parseMode: TelegramParseMode;
    images: string[];
    buttonText: string | null;
    buttonUrl: string | null;
  }): Promise<number | null> {
    const { botToken, channelId, caption, parseMode, images, buttonText, buttonUrl } = params;
    const replyMarkup =
      buttonText && buttonUrl
        ? { inline_keyboard: [[{ text: buttonText, url: buttonUrl }]] }
        : undefined;

    if (images.length === 0) {
      const sent = await callTelegramApi<TelegramMessageResult>(botToken, 'sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: channelId,
          text: caption,
          parse_mode: parseMode,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      });
      return sent.message_id;
    }

    if (images.length === 1) {
      const mediaItem = images[0]!;
      const parsed = parseBase64MediaDataUrl(mediaItem);
      const kind = parsed?.kind ?? detectMediaKind(mediaItem);
      const endpoint = kind === 'video' ? 'sendVideo' : 'sendPhoto';
      const fieldName = kind === 'video' ? 'video' : 'photo';
      const timeoutMs = kind === 'video' ? 120_000 : 15_000;

      if (parsed) {
        const formData = new FormData();
        formData.append('chat_id', channelId);
        formData.append('caption', caption);
        formData.append('parse_mode', parseMode);
        formData.append(
          fieldName,
          new Blob([new Uint8Array(parsed.buffer)], { type: parsed.mimeType }),
          `product.${parsed.ext}`,
        );
        if (kind === 'video') {
          formData.append('supports_streaming', 'true');
        }
        if (replyMarkup) {
          formData.append('reply_markup', JSON.stringify(replyMarkup));
        }

        const sent = await callTelegramApi<TelegramMessageResult>(
          botToken,
          endpoint,
          {
            method: 'POST',
            body: formData,
          },
          timeoutMs,
        );
        return sent.message_id;
      }

      const sent = await callTelegramApi<TelegramMessageResult>(
        botToken,
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: channelId,
            [fieldName]: mediaItem,
            caption,
            parse_mode: parseMode,
            ...(kind === 'video' ? { supports_streaming: true } : {}),
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          }),
        },
        timeoutMs,
      );
      return sent.message_id;
    }

    const formData = new FormData();
    formData.append('chat_id', channelId);
    let hasVideo = false;

    const media = images.slice(0, 10).map((mediaItem, idx) => {
      const parsed = parseBase64MediaDataUrl(mediaItem);
      const kind = parsed?.kind ?? detectMediaKind(mediaItem);
      if (kind === 'video') hasVideo = true;
      let mediaRef = mediaItem;

      if (parsed) {
        const fieldName = `${kind}_${idx}`;
        formData.append(
          fieldName,
          new Blob([new Uint8Array(parsed.buffer)], { type: parsed.mimeType }),
          `product_${idx}.${parsed.ext}`,
        );
        mediaRef = `attach://${fieldName}`;
      }

      return {
        type: kind,
        media: mediaRef,
        ...(kind === 'video' ? { supports_streaming: true } : {}),
        ...(idx === 0 ? { caption, parse_mode: parseMode } : {}),
      };
    });

    formData.append('media', JSON.stringify(media));

    const sentGroup = await callTelegramApi<TelegramMessageResult[]>(
      botToken,
      'sendMediaGroup',
      {
        method: 'POST',
        body: formData,
      },
      hasVideo ? 120_000 : 15_000,
    );
    return sentGroup[0]?.message_id ?? null;
  }

  private toResponse(entity: TelegramPost): TelegramPostResponse {
    const fallbackIds =
      entity.product_ids?.length
        ? entity.product_ids
        : entity.product_id !== null
          ? [entity.product_id]
          : [];
    const fallbackNames =
      entity.product_names?.length
        ? entity.product_names
        : entity.product_name
          ? [entity.product_name]
          : [];

    return {
      id: entity.id,
      telegram_setting_id: entity.telegram_setting_id,
      product_id: entity.product_id,
      product_ids: fallbackIds,
      product_names: fallbackNames,
      product_name: entity.product_name,
      channel_id: entity.channel_id,
      channel_title: entity.channel_title,
      caption: entity.caption,
      parse_mode: entity.parse_mode,
      image_count: entity.image_count,
      button_text: entity.button_text,
      button_url: entity.button_url,
      status: entity.status,
      telegram_message_id: entity.telegram_message_id,
      error_message: entity.error_message,
      sent_at: entity.sent_at,
      created_at: entity.created_at,
    };
  }
}
