import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  decryptSecret,
  encryptSecret,
  maskSecret,
} from '../common/utils/secret-crypto.util.js';
import { createTelegramSettingSchema, updateTelegramSettingSchema } from './telegram.dto.js';
import type { TelegramSetting } from './telegram-setting.entity.js';
import { TelegramService } from './telegram.service.js';

describe('TelegramService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const createQbMock = () => ({
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({ affected: 1 }),
    getOne: vi.fn().mockResolvedValue(null),
  });

  it('validates Telegram bot token and channel ID formats', () => {
    expect(
      createTelegramSettingSchema.safeParse({
        name: 'Main Store Channel',
        bot_token: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345',
        channel_id: '@my_store_channel',
      }).success,
    ).toBe(true);

    expect(
      createTelegramSettingSchema.safeParse({
        name: 'Private Store Channel',
        bot_token: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345',
        channel_id: '-1001234567890',
      }).success,
    ).toBe(true);

    expect(
      createTelegramSettingSchema.safeParse({
        name: 'Bad Token',
        bot_token: 'invalid-token',
        channel_id: '@my_store_channel',
      }).success,
    ).toBe(false);

    expect(
      createTelegramSettingSchema.safeParse({
        name: 'Bad Channel',
        bot_token: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345',
        channel_id: 'not_a_channel',
      }).success,
    ).toBe(false);

    expect(
      updateTelegramSettingSchema.safeParse({
        name: 'Updated Name',
        bot_token: '',
      }).success,
    ).toBe(true);
  });

  it('encrypts, decrypts, and masks bot tokens', () => {
    const raw = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345';
    const encrypted = encryptSecret(raw);
    expect(encrypted).not.toContain(raw);
    expect(decryptSecret(encrypted)).toBe(raw);
    expect(maskSecret(raw)).toBe('123456••••••2345');
  });

  it('creates a Telegram setting with encrypted token and masked response, rejecting duplicate names', async () => {
    const qb = createQbMock();
    const now = new Date();
    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((data: Partial<TelegramSetting>) => data as TelegramSetting),
      save: vi.fn(async (entity: TelegramSetting) =>
        Object.assign(entity, { id: 1, created_at: now, updated_at: now }),
      ),
    } as unknown as Repository<TelegramSetting>;

    const service = new TelegramService(repo);
    const created = await service.create({
      name: 'Main Store',
      bot_token: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345',
      channel_id: '@main_store',
      parse_mode: 'HTML',
      is_active: true,
      is_default: false,
    });

    expect(created.id).toBe(1);
    expect(created.is_default).toBe(true);
    expect(created.has_token).toBe(true);
    expect(created.bot_token_masked).toBe('123456••••••2345');
    expect((created as unknown as Record<string, unknown>).bot_token_encrypted).toBeUndefined();

    qb.getOne.mockResolvedValue({ id: 1, name: 'Main Store' });
    await expect(
      service.create({
        name: 'main store',
        bot_token: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345',
        channel_id: '@other_store',
        parse_mode: 'HTML',
        is_active: true,
        is_default: false,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates, toggles active, sets default, and removes settings', async () => {
    const qb = createQbMock();
    const stored: TelegramSetting = {
      id: 2,
      name: 'Promo Bot',
      bot_token_encrypted: encryptSecret('987654321:XYZdefGHIjklMNOpqrsTUVwxyz99999'),
      channel_id: '@promo_channel',
      channel_title: 'Promo Channel',
      bot_username: '@promo_bot',
      parse_mode: 'HTML',
      default_footer: null,
      is_active: true,
      is_default: false,
      last_tested_at: new Date(),
      last_test_status: 'connected',
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const findOne = vi.fn().mockResolvedValue(stored);
    const remove = vi.fn(async (entity: TelegramSetting) => entity);
    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      findOne,
      save: vi.fn(async (entity: TelegramSetting) => entity),
      remove,
    } as unknown as Repository<TelegramSetting>;

    const service = new TelegramService(repo);
    const updated = await service.update(2, {
      name: 'Promo Bot v2',
      default_footer: 'Order via @admin',
    });
    expect(updated.name).toBe('Promo Bot v2');
    expect(updated.default_footer).toBe('Order via @admin');
    expect(updated.bot_token_masked).toBe('987654••••••9999');

    const toggled = await service.toggleActive(2);
    expect(toggled.is_active).toBe(false);

    const defaulted = await service.setDefault(2);
    expect(defaulted.is_default).toBe(true);

    await expect(service.remove(2)).resolves.toEqual({ success: true });
    expect(remove).toHaveBeenCalledOnce();

    findOne.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });

  it('tests saved Telegram connection and sends test message', async () => {
    const stored: TelegramSetting = {
      id: 1,
      name: 'Main Store',
      bot_token_encrypted: encryptSecret('123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345'),
      channel_id: '@main_store',
      channel_title: null,
      bot_username: null,
      parse_mode: 'HTML',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (entity: TelegramSetting) => entity),
    } as unknown as Repository<TelegramSetting>;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: { id: 123, is_bot: true, first_name: 'Store Bot', username: 'store_bot' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: { id: -1001234567890, type: 'channel', title: 'Main Store Channel' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: { message_id: 42 },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const service = new TelegramService(repo);
    const tested = await service.testSavedConnection(1);

    expect(tested.verification.bot_username).toBe('@store_bot');
    expect(tested.verification.channel_title).toBe('Main Store Channel');
    expect(tested.setting.last_test_status).toBe('connected');

    const sent = await service.sendTestMessage(1, 'Hello Channel');
    expect(sent.ok).toBe(true);
    expect(sent.message_id).toBe(42);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ ok: false, description: 'Unauthorized' }),
      }),
    );

    await expect(service.testSavedConnection(1)).rejects.toThrow(BadRequestException);
    expect(stored.last_test_status).toBe('failed');
    expect(stored.last_test_error).toBe('Unauthorized');
  });

  it('sends plain-text test messages without MarkdownV2 parse_mode so numeric -100 channel IDs succeed', async () => {
    const stored: TelegramSetting = {
      id: 3,
      name: 'MarkdownV2 Channel',
      bot_token_encrypted: encryptSecret('123456789:ABCdefGHIjklMNOpqrsTUVwxyz12345'),
      channel_id: '-1001234567890',
      channel_title: null,
      bot_username: '@store_bot',
      parse_mode: 'MarkdownV2',
      default_footer: null,
      is_active: true,
      is_default: false,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (entity: TelegramSetting) => entity),
    } as unknown as Repository<TelegramSetting>;

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        result: { message_id: 99 },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new TelegramService(repo);
    const result = await service.sendTestMessage(3);

    expect(result.ok).toBe(true);
    expect(result.message_id).toBe(99);
    expect(stored.last_test_status).toBe('connected');

    const requestInit = fetchMock.mock.calls[0]?.[1] as { body?: string };
    const sentPayload = JSON.parse(requestInit?.body ?? '{}') as Record<string, unknown>;
    expect(sentPayload.chat_id).toBe('-1001234567890');
    expect(sentPayload.parse_mode).toBeUndefined();
    expect(sentPayload.text).toBe('✅ Ads Manager connected to -1001234567890.');
  });
});
