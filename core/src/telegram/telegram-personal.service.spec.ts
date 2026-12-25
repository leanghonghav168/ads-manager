import { Api, type TelegramClient } from 'telegram';
import type { Repository } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TelegramChatConversation } from './telegram-chat-conversation.entity.js';
import { TelegramChatMessage } from './telegram-chat-message.entity.js';
import type { TelegramChatGateway } from './telegram-chat.gateway.js';
import { TelegramPersonalAccount } from './telegram-personal-account.entity.js';
import { TelegramPersonalService } from './telegram-personal.service.js';

describe('TelegramPersonalService (Free Personal Account without Telegram Premium)', () => {
  let accountsStore: TelegramPersonalAccount[];
  let conversationsStore: TelegramChatConversation[];
  let messagesStore: TelegramChatMessage[];
  let nextAccId: number;
  let nextConvId: number;
  let nextMsgId: number;

  let accountRepo: Partial<Repository<TelegramPersonalAccount>>;
  let conversationRepo: Partial<Repository<TelegramChatConversation>>;
  let messageRepo: Partial<Repository<TelegramChatMessage>>;
  let gateway: Partial<TelegramChatGateway>;
  let service: TelegramPersonalService;

  beforeEach(() => {
    nextAccId = 1;
    nextConvId = 1;
    nextMsgId = 1;
    accountsStore = [];
    conversationsStore = [];
    messagesStore = [];

    accountRepo = {
      find: vi.fn(async () => [...accountsStore]),
      findOne: vi.fn(async (opts?: { where?: Record<string, unknown> }) => {
        const where = opts?.where ?? {};
        return (
          accountsStore.find((a) =>
            Object.entries(where).every(
              ([k, v]) => (a as unknown as Record<string, unknown>)[k] === v,
            ),
          ) ?? null
        );
      }),
      create: vi.fn((partial) =>
        Object.assign(new TelegramPersonalAccount(), partial, {
          created_at: new Date(),
          updated_at: new Date(),
        }),
      ),
      save: vi.fn(async (entity) => {
        const item = entity as TelegramPersonalAccount;
        if (!item.id) {
          item.id = nextAccId++;
          accountsStore.push(item);
        } else {
          const idx = accountsStore.findIndex((a) => a.id === item.id);
          if (idx >= 0) accountsStore[idx] = item;
        }
        return item;
      }),
      remove: vi.fn(async (entity) => {
        const item = entity as TelegramPersonalAccount;
        accountsStore = accountsStore.filter((a) => a.id !== item.id);
        return item;
      }),
    };

    conversationRepo = {
      find: vi.fn(async () => [...conversationsStore]),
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
      find: vi.fn(async () => [...messagesStore]),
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
      create: vi.fn((partial) => Object.assign(new TelegramChatMessage(), partial)),
      save: vi.fn(async (entity) => {
        const item = entity as TelegramChatMessage;
        if (!item.id) {
          item.id = nextMsgId++;
          messagesStore.push(item);
        }
        return item;
      }),
    };

    gateway = {
      emitPersonalChatMessage: vi.fn(),
      emitPersonalChatConversations: vi.fn(),
    };

    service = new TelegramPersonalService(
      accountRepo as Repository<TelegramPersonalAccount>,
      conversationRepo as Repository<TelegramChatConversation>,
      messageRepo as Repository<TelegramChatMessage>,
      gateway as TelegramChatGateway,
    );
  });

  afterEach(async () => {
    await service.onModuleDestroy();
    vi.restoreAllMocks();
  });

  it('completes 2-step phone login, syncs personal dialogs, and replies directly from the personal account', async () => {
    const meUser = new Api.User({
      id: 990011 as unknown as Api.long,
      firstName: 'Vannak',
      lastName: 'Shop',
      username: 'vannak_shop',
    });

    const customerEntity = new Api.User({
      id: 774411 as unknown as Api.long,
      firstName: 'Nary',
      lastName: 'Kem',
      username: 'nary_kem',
      bot: false,
      self: false,
      deleted: false,
    });

    const incomingMsg = new Api.Message({
      id: 301,
      date: 1735122000,
      message: 'Hi, do you deliver today?',
      out: false,
      peerId: new Api.PeerUser({ userId: 774411 as unknown as Api.long }),
    });

    const mockClient = {
      connected: true,
      connect: vi.fn(async () => {}),
      disconnect: vi.fn(async () => {}),
      checkAuthorization: vi.fn(async () => true),
      sendCode: vi.fn(async () => ({
        phoneCodeHash: 'hash_abc_123',
        isCodeViaApp: true,
      })),
      invoke: vi.fn(async () => ({ user: meUser })),
      getMe: vi.fn(async () => meUser),
      session: {
        save: vi.fn(() => '1BVtsOMockStringSessionTokenValue123456'),
      },
      addEventHandler: vi.fn(),
      getDialogs: vi.fn(async () => [
        {
          isUser: true,
          entity: customerEntity,
          message: incomingMsg,
          date: 1735122000,
          unreadCount: 1,
          title: 'Nary Kem',
        },
      ]),
      sendMessage: vi.fn(async () =>
        new Api.Message({
          id: 302,
          date: 1735122060,
          message: 'Yes! Delivery takes 30 minutes.',
          out: true,
          peerId: new Api.PeerUser({ userId: 774411 as unknown as Api.long }),
        }),
      ),
    } as unknown as TelegramClient;

    service.clientFactory = vi.fn(() => mockClient);

    const codeStep = await service.sendLoginCode({
      api_id: 1234567,
      api_hash: '0123456789abcdef0123456789abcdef',
      phone_number: '85512345678',
      label: 'My Personal Telegram',
    });

    expect(codeStep.phone_number).toBe('+85512345678');
    expect(codeStep.is_code_via_app).toBe(true);

    const verifyStep = await service.verifyLoginCode({
      auth_id: codeStep.auth_id,
      phone_code: '54321',
    });

    expect(verifyStep.requires_password).toBe(false);
    expect(verifyStep.account?.username).toBe('@vannak_shop');
    expect(accountsStore).toHaveLength(1);
    expect(accountsStore[0]?.session_encrypted).not.toContain('1BVtsOMockStringSessionTokenValue');

    const listResult = await service.listConversations(verifyStep.account!.id);
    expect(listResult.telegram_error).toBeNull();
    expect(listResult.conversations).toHaveLength(1);
    expect(listResult.conversations[0]?.is_personal_account).toBe(true);
    expect(listResult.conversations[0]?.customer_name).toBe('Nary Kem');
    expect(listResult.conversations[0]?.customer_username).toBe('@nary_kem');

    const sent = await service.sendPersonalMessage(
      conversationsStore[0]!,
      'Yes! Delivery takes 30 minutes.',
    );

    expect(sent.message.is_from_bot).toBe(true);
    expect(sent.message.message).toBe('Yes! Delivery takes 30 minutes.');
    expect(mockClient.sendMessage).toHaveBeenCalledWith(774411, {
      message: 'Yes! Delivery takes 30 minutes.',
    });
    expect(gateway.emitPersonalChatMessage).toHaveBeenCalled();
  });
});
