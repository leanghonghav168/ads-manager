import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Product } from '../product/product.entity.js';
import { createTelegramPostSchema } from './telegram.dto.js';
import type { TelegramPost } from './telegram-post.entity.js';
import { TelegramPostService } from './telegram-post.service.js';
import type { TelegramSetting } from './telegram-setting.entity.js';
import type { TelegramService } from './telegram.service.js';

describe('TelegramPostService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates single/multi-product DTOs, photo caption length, and inline button constraints', () => {
    expect(
      createTelegramPostSchema.safeParse({
        product_id: 1,
        caption: '<b>Headphones</b> - $199',
        images: ['https://example.com/a.jpg'],
        button_text: 'Order Now',
        button_url: 'https://t.me/admin',
      }).success,
    ).toBe(true);

    expect(
      createTelegramPostSchema.safeParse({
        product_ids: [1, 2, 3],
        caption: '<b>Catalog</b>',
        images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      }).success,
    ).toBe(true);

    // Neither product_id nor product_ids
    expect(
      createTelegramPostSchema.safeParse({
        caption: 'Missing product',
      }).success,
    ).toBe(false);

    // > 1024 chars with image is rejected
    expect(
      createTelegramPostSchema.safeParse({
        product_ids: [1],
        caption: 'a'.repeat(1025),
        images: ['https://example.com/a.jpg'],
      }).success,
    ).toBe(false);

    // button with > 1 image is rejected
    expect(
      createTelegramPostSchema.safeParse({
        product_ids: [1, 2],
        caption: 'Album post',
        images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
        button_text: 'Order',
        button_url: 'https://t.me/admin',
      }).success,
    ).toBe(false);
  });

  it('publishes a single Base64 product image via sendPhoto FormData and saves sent log', async () => {
    const product = {
      id: 1,
      name: 'Headphones',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    } as Product;

    const setting = {
      id: 2,
      name: 'Main Channel',
      channel_id: '@main_store',
      channel_title: 'Main Store',
      parse_mode: 'HTML',
      is_active: true,
    } as TelegramSetting;

    const postRepo = {
      create: vi.fn((data: Partial<TelegramPost>) => data as TelegramPost),
      save: vi.fn(async (entity: TelegramPost) =>
        Object.assign(entity, { id: 10, created_at: new Date() }),
      ),
    } as unknown as Repository<TelegramPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([product]),
    } as unknown as Repository<Product>;

    const telegramService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({ setting, botToken: '123:abc' }),
    } as unknown as TelegramService;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, result: { message_id: 77 } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new TelegramPostService(postRepo, productRepo, telegramService);
    const result = await service.publish({
      product_id: 1,
      telegram_setting_id: 2,
      caption: '<b>Headphones</b>',
      button_text: 'Buy Now',
      button_url: 'https://t.me/shop',
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.telegram.org/bot123:abc/sendPhoto');
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBeInstanceOf(FormData);
    expect(result.status).toBe('sent');
    expect(result.telegram_message_id).toBe(77);
    expect(result.product_ids).toEqual([1]);
    expect(result.product_names).toEqual(['Headphones']);
    expect(result.image_count).toBe(1);
  });

  it('publishes multiple products as a sendMediaGroup album and retries failed posts', async () => {
    const prodA = { id: 3, name: 'Sneakers', image: 'https://example.com/1.jpg' } as Product;
    const prodB = {
      id: 4,
      name: 'Beef Rice',
      image: 'data:image/jpeg;base64,/9j/4AAQ=',
    } as Product;

    const setting = {
      id: 1,
      name: 'Channel',
      channel_id: '-1001234567890',
      channel_title: 'Store',
      parse_mode: 'HTML',
      is_active: true,
    } as TelegramSetting;

    const savedRow = {
      id: 12,
      telegram_setting_id: 1,
      product_id: 3,
      product_ids: [3, 4],
      product_names: ['Sneakers', 'Beef Rice'],
      product_name: 'Sneakers (+1 more)',
      channel_id: '-1001234567890',
      channel_title: 'Store',
      caption: 'Multi-product promo',
      parse_mode: 'HTML',
      image_count: 2,
      images: [prodA.image, prodB.image],
      button_text: null,
      button_url: null,
      status: 'failed',
      telegram_message_id: null,
      error_message: null,
      sent_at: null,
      created_at: new Date(),
    } as TelegramPost;

    const findPostOne = vi.fn().mockResolvedValue(savedRow);
    const postRepo = {
      create: vi.fn((data: Partial<TelegramPost>) => Object.assign(savedRow, data)),
      save: vi.fn(async (entity: TelegramPost) => entity),
      findOne: findPostOne,
    } as unknown as Repository<TelegramPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([prodA, prodB]),
    } as unknown as Repository<Product>;

    const telegramService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({ setting, botToken: '123:abc' }),
    } as unknown as TelegramService;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ ok: false, description: 'Bad Request: chat not found' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: [{ message_id: 91 }, { message_id: 92 }] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const service = new TelegramPostService(postRepo, productRepo, telegramService);

    await expect(
      service.publish({
        product_ids: [3, 4],
        caption: 'Multi-product promo',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(savedRow.status).toBe('failed');
    expect(savedRow.product_name).toBe('Sneakers (+1 more)');

    const retried = await service.retry(12);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://api.telegram.org/bot123:abc/sendMediaGroup',
    );
    expect(retried.status).toBe('sent');
    expect(retried.telegram_message_id).toBe(91);
    expect(retried.product_ids).toEqual([3, 4]);

    findPostOne.mockResolvedValue(null);
    await expect(service.retry(999)).rejects.toThrow(NotFoundException);
  });

  it('publishes a single Base64 video via sendVideo and mixed photo+video via sendMediaGroup', async () => {
    const product = {
      id: 1,
      name: 'Beef Rice',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    } as Product;

    const setting = {
      id: 2,
      name: 'Main Channel',
      channel_id: '@main_store',
      channel_title: 'Main Store',
      parse_mode: 'HTML',
      is_active: true,
    } as TelegramSetting;

    const postRepo = {
      create: vi.fn((data: Partial<TelegramPost>) => data as TelegramPost),
      save: vi.fn(async (entity: TelegramPost) =>
        Object.assign(entity, { id: 25, created_at: new Date() }),
      ),
    } as unknown as Repository<TelegramPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([product]),
    } as unknown as Repository<Product>;

    const telegramService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({ setting, botToken: '123:abc' }),
    } as unknown as TelegramService;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { message_id: 201 } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: [{ message_id: 202 }, { message_id: 203 }] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const service = new TelegramPostService(postRepo, productRepo, telegramService);

    // 1. Single video
    const singleVideo = await service.publish({
      product_id: 1,
      telegram_setting_id: 2,
      caption: '<b>Beef Rice Promo Video</b>',
      images: ['data:video/mp4;base64,AAAAIGZ0eXBpc29t'],
      button_text: 'Order',
      button_url: 'https://t.me/shop',
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.telegram.org/bot123:abc/sendVideo');
    const videoForm = fetchMock.mock.calls[0]?.[1]?.body as FormData;
    expect(videoForm).toBeInstanceOf(FormData);
    expect(videoForm.get('supports_streaming')).toBe('true');
    expect(videoForm.get('video')).toBeTruthy();
    expect(singleVideo.telegram_message_id).toBe(201);

    // 2. Mixed photo + video album
    const mixedAlbum = await service.publish({
      product_id: 1,
      telegram_setting_id: 2,
      caption: '<b>Photo + Video</b>',
      images: [
        'data:image/png;base64,iVBORw0KGgo=',
        'data:video/mp4;base64,AAAAIGZ0eXBpc29t',
      ],
    });

    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://api.telegram.org/bot123:abc/sendMediaGroup',
    );
    const groupForm = fetchMock.mock.calls[1]?.[1]?.body as FormData;
    const rawMedia = groupForm.get('media');
    expect(typeof rawMedia).toBe('string');
    const mediaJson = JSON.parse(rawMedia as string) as Array<{
      type: string;
      media: string;
      supports_streaming?: boolean;
    }>;
    expect(mediaJson).toEqual([
      expect.objectContaining({ type: 'photo', media: 'attach://photo_0' }),
      expect.objectContaining({
        type: 'video',
        media: 'attach://video_1',
        supports_streaming: true,
      }),
    ]);
    expect(mixedAlbum.telegram_message_id).toBe(202);
  });
});
