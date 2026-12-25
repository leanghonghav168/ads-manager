import type { Repository } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TelegramChatConversation,
} from './telegram-chat-conversation.entity.js';
import { TelegramChatMessage } from './telegram-chat-message.entity.js';
import type { TelegramChatGateway } from './telegram-chat.gateway.js';
import { TelegramChatService } from './telegram-chat.service.js';
import type { TelegramSetting } from './telegram-setting.entity.js';
import type { TelegramService } from './telegram.service.js';

describe('TelegramChatService', () => {
  let setting: TelegramSetting;
  let conversationsStore: TelegramChatConversation[];
  let messagesStore: TelegramChatMessage[];
  let nextConvId: number;
  let nextMsgId: number;

  let settingRepo: Partial<Repository<TelegramSetting>>;
  let conversationRepo: Partial<Repository<TelegramChatConversation>>;
  let messageRepo: Partial<Repository<TelegramChatMessage>>;
  let telegramService: Partial<TelegramService>;
  let gateway: Partial<TelegramChatGateway>;
  let service: TelegramChatService;

  beforeEach(() => {
    nextConvId = 1;
    nextMsgId = 1;
    conversationsStore = [];
    messagesStore = [];

    setting = {
      id: 1,
      name: 'Main Store Bot',
      bot_token_encrypted: 'enc',
      channel_id: '-100999888777',
      channel_title: 'Main Store Channel',
      bot_username: '@main_store_bot',
      parse_mode: 'HTML',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: 'connected',
      last_test_error: null,
      last_update_id: 100,
      created_at: new Date('2026-12-25T00:00:00.000Z'),
      updated_at: new Date('2026-12-25T00:00:00.000Z'),
    };

    settingRepo = {
      findOne: vi.fn(async () => setting),
      save: vi.fn(async (entity) => {
        Object.assign(setting, entity);
        return setting;
      }),
    };

    conversationRepo = {
      find: vi.fn(async () =>
        [...conversationsStore].sort(
          (a, b) => b.last_message_at.getTime() - a.last_message_at.getTime(),
        ),
      ),
      findOne: vi.fn(async (opts?: { where?: Record<string, unknown> }) => {
        const where = opts?.where ?? {};
        return (
          conversationsStore.find((c) =>
            Object.entries(where).every(
              ([k, v]) => (c as unknown as Record<string, unknown>)[k] === v,
            ),
          ) ?? null
        );
      }),
      create: vi.fn((partial) =>
        Object.assign(new TelegramChatConversation(), partial, {
          created_at: new Date(),
          updated_at: new Date(),
        }),
      ),
      save: vi.fn(async (entity) => {
        const item = entity as TelegramChatConversation;
        if (!item.id) {
          item.id = nextConvId++;
          conversationsStore.push(item);
        } else {
          const idx = conversationsStore.findIndex((c) => c.id === item.id);
          if (idx >= 0) conversationsStore[idx] = item;
        }
        return item;
      }),
    };

    messageRepo = {
      find: vi.fn(async (opts?: { where?: Record<string, unknown> }) => {
        const convId = opts?.where?.conversation_id;
        return messagesStore
          .filter((m) => (convId ? m.conversation_id === convId : true))
          .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      }),
      findOne: vi.fn(async (opts?: { where?: Record<string, unknown> }) => {
        const where = opts?.where ?? {};
        return (
          messagesStore.find((m) =>
            Object.entries(where).every(
              ([k, v]) => (m as unknown as Record<string, unknown>)[k] === v,
            ),
          ) ?? null
        );
      }),
      create: vi.fn((partial) => partial as TelegramChatMessage),
      save: vi.fn(async (entity) => {
        const item = entity as TelegramChatMessage;
        if (!item.id) {
          item.id = nextMsgId++;
          messagesStore.push(item);
        } else {
          const idx = messagesStore.findIndex((m) => m.id === item.id);
          if (idx >= 0) messagesStore[idx] = item;
        }
        return item;
      }),
    };

    telegramService = {
      getDecryptedConfig: vi.fn(async () => ({
        setting,
        botToken: '123456:TEST_BOT_TOKEN_VALUE_1234567890',
      })),
    };

    gateway = {
      registerChatHandlers: vi.fn(),
      emitChatMessage: vi.fn(),
      emitChatConversations: vi.fn(),
      getRoomSubscriberCount: vi.fn(() => 0),
    };

    service = new TelegramChatService(
      settingRepo as Repository<TelegramSetting>,
      conversationRepo as Repository<TelegramChatConversation>,
      messageRepo as Repository<TelegramChatMessage>,
      telegramService as TelegramService,
      gateway as TelegramChatGateway,
    );
  });

  afterEach(() => {
    service.onModuleDestroy();
    vi.restoreAllMocks();
  });

  it('ingests direct bot messages and Telegram Business personal-account messages via getUpdates', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          result: [
            {
              update_id: 101,
              message: {
                message_id: 501,
                date: 1735100000,
                chat: {
                  id: 7001,
                  type: 'private',
                  first_name: 'Sokha',
                  last_name: 'Chan',
                  username: 'sokha_chan',
                },
                from: {
                  id: 7001,
                  is_bot: false,
                  first_name: 'Sokha',
                  last_name: 'Chan',
                  username: 'sokha_chan',
                },
                text: 'Hello, is Coca Cola in stock?',
              },
            },
            {
              update_id: 102,
              business_message: {
                message_id: 601,
                date: 1735100060,
                business_connection_id: 'bc_personal_owner_1',
                chat: {
                  id: 8002,
                  type: 'private',
                  first_name: 'Dara',
                  username: 'dara_kh',
                },
                from: {
                  id: 8002,
                  is_bot: false,
                  first_name: 'Dara',
                  username: 'dara_kh',
                },
                text: 'Can I order 2 boxes to Toul Kork?',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await service.listConversations(1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(setting.last_update_id).toBe(102);
    expect(result.telegram_error).toBeNull();
    expect(result.conversations).toHaveLength(2);

    const bizConv = result.conversations.find((c) => c.chat_id === '8002');
    expect(bizConv).toBeDefined();
    expect(bizConv?.is_business_chat).toBe(true);
    expect(bizConv?.business_connection_id).toBe('bc_personal_owner_1');
    expect(bizConv?.unread_count).toBe(1);

    const botConv = result.conversations.find((c) => c.chat_id === '7001');
    expect(botConv).toBeDefined();
    expect(botConv?.is_business_chat).toBe(false);
    expect(botConv?.customer_username).toBe('@sokha_chan');
    expect(botConv?.unread_count).toBe(1);
  });

  it('resets unread_count on getMessages and sends replies with business_connection_id when present', async () => {
    conversationsStore.push({
      id: 10,
      telegram_setting_id: 1,
      personal_account_id: null,
      thread_key: 'biz:bc_owner_99:8002',
      chat_id: '8002',
      chat_type: 'business',
      customer_name: 'Dara',
      customer_username: '@dara_kh',
      business_connection_id: 'bc_owner_99',
      snippet: 'How much for delivery?',
      unread_count: 2,
      last_message_at: new Date('2026-12-25T10:00:00.000Z'),
      created_at: new Date('2026-12-25T10:00:00.000Z'),
      updated_at: new Date('2026-12-25T10:00:00.000Z'),
    });
    messagesStore.push({
      id: 55,
      conversation_id: 10,
      telegram_message_id: 601,
      text: 'How much for delivery?',
      sender_id: '8002',
      sender_name: 'Dara',
      is_from_bot: false,
      media_type: null,
      media_file_id: null,
      media_file_name: null,
      created_at: new Date('2026-12-25T10:00:00.000Z'),
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, result: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            result: {
              message_id: 602,
              date: 1735121000,
              chat: { id: 8002, type: 'private' },
              text: 'Delivery to Toul Kork is $1.50!',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const thread = await service.getMessages(10, 1);
    expect(thread.messages).toHaveLength(1);
    expect(conversationsStore[0]?.unread_count).toBe(0);

    const sent = await service.sendMessage(10, {
      telegram_setting_id: 1,
      message: 'Delivery to Toul Kork is $1.50!',
    });

    expect(sent.message.is_from_bot).toBe(true);
    expect(sent.message.message).toBe('Delivery to Toul Kork is $1.50!');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [, sendInit] = fetchMock.mock.calls[1]!;
    const rawBody = (sendInit as { body?: unknown })?.body;
    const parsedBody = JSON.parse(typeof rawBody === 'string' ? rawBody : '{}') as Record<
      string,
      unknown
    >;
    expect(parsedBody).toEqual({
      chat_id: '8002',
      text: 'Delivery to Toul Kork is $1.50!',
      business_connection_id: 'bc_owner_99',
    });
    expect(gateway.emitChatMessage).toHaveBeenCalled();
  });
});
