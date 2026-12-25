import { BadRequestException } from '@nestjs/common';
import { FacebookChatService } from './facebook-chat.service.js';
import type { FacebookLiveGateway } from './facebook-live.gateway.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import type { FacebookService } from './facebook.service.js';

describe('FacebookChatService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function createService(overrides?: {
    settings?: FacebookSetting[];
    decryptionResult?: { setting: FacebookSetting; pageAccessToken: string };
  }) {
    const defaultSetting = {
      id: 1,
      name: 'Ads Manager Page',
      page_id: '123456789012345',
      page_name: 'Ads Manager',
      graph_api_version: 'v27.0',
    } as FacebookSetting;

    const getDecryptedConfig = vi.fn().mockResolvedValue(
      overrides?.decryptionResult ?? {
        setting: defaultSetting,
        pageAccessToken: 'EAAGm0PX4ZCpsBA1234567890abcdef',
      },
    );
    const findAll = vi.fn().mockResolvedValue(overrides?.settings ?? [defaultSetting]);

    const facebookService = {
      getDecryptedConfig,
      findAll,
    } as unknown as FacebookService;

    const registerChatHandlers = vi.fn();
    const emitChatMessage = vi.fn();
    const emitChatConversations = vi.fn();

    const gateway = {
      registerChatHandlers,
      emitChatMessage,
      emitChatConversations,
    } as unknown as FacebookLiveGateway;

    const service = new FacebookChatService(facebookService, gateway);

    return {
      service,
      mocks: {
        getDecryptedConfig,
        findAll,
        registerChatHandlers,
        emitChatMessage,
        emitChatConversations,
      },
    };
  }

  it('lists Messenger conversations and identifies non-page customer participant', async () => {
    const { service } = createService();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 't_conv_001',
              updated_time: '2026-12-25T10:00:00+0000',
              unread_count: 2,
              snippet: 'How much for 2 boxes?',
              participants: {
                data: [
                  { id: '123456789012345', name: 'Ads Manager' },
                  { id: '9988776655', name: 'Sokha Chan' },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await service.listConversations(1);

    expect(res.facebook_error).toBeNull();
    expect(res.conversations).toHaveLength(1);
    expect(res.conversations[0]).toMatchObject({
      id: 't_conv_001',
      unread_count: 2,
      snippet: 'How much for 2 boxes?',
      customer_id: '9988776655',
      customer_name: 'Sokha Chan',
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '123456789012345/conversations?platform=messenger',
    );
  });

  it('returns sorted chronological messages and detects page vs customer sender', async () => {
    const { service } = createService();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 't_conv_001',
          participants: {
            data: [
              { id: '123456789012345', name: 'Ads Manager' },
              { id: '9988776655', name: 'Sokha Chan' },
            ],
          },
          messages: {
            data: [
              {
                id: 'm_2',
                message: '1 box is $9.80',
                created_time: '2026-12-25T10:01:00+0000',
                from: { id: '123456789012345', name: 'Ads Manager' },
              },
              {
                id: 'm_1',
                message: 'Hi, how much is 1 box?',
                created_time: '2026-12-25T10:00:00+0000',
                from: { id: '9988776655', name: 'Sokha Chan' },
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await service.getMessages('t_conv_001', 1);

    expect(res.customer_id).toBe('9988776655');
    expect(res.customer_name).toBe('Sokha Chan');
    expect(res.messages.map((m) => m.id)).toEqual(['m_1', 'm_2']);
    expect(res.messages[0]?.is_from_page).toBe(false);
    expect(res.messages[1]?.is_from_page).toBe(true);
  });

  it('rejects invalid conversation IDs containing path or query characters', async () => {
    const { service } = createService();
    await expect(service.getMessages('../bad?id', 1)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('sends a Messenger reply via Graph API and emits fb:chat:message over WebSocket', async () => {
    const { service, mocks } = createService();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          recipient_id: '9988776655',
          message_id: 'm_sent_999',
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await service.sendMessage('t_conv_001', {
      facebook_setting_id: 1,
      recipient_id: '9988776655',
      message: 'Special VIP price is $9.50/box',
    });

    expect(res.message.id).toBe('m_sent_999');
    expect(res.message.is_from_page).toBe(true);
    expect(res.message.message).toBe('Special VIP price is $9.50/box');

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      recipient: { id: '9988776655' },
      messaging_type: 'RESPONSE',
      message: { text: 'Special VIP price is $9.50/box' },
    });

    expect(mocks.emitChatMessage).toHaveBeenCalledWith(
      1,
      't_conv_001',
      expect.objectContaining({
        setting_id: 1,
        page_id: '123456789012345',
        conversation_id: 't_conv_001',
        message: expect.objectContaining({
          id: 'm_sent_999',
          is_from_page: true,
        }),
      }),
    );
  });

  it('emits webhook incoming customer and echo messages to matching page watchers', async () => {
    const { service, mocks } = createService();

    await service.handleWebhookMessagingEvent('123456789012345', {
      sender: { id: '9988776655' },
      recipient: { id: '123456789012345' },
      timestamp: 1798173200000,
      message: {
        mid: 'm_in_001',
        text: 'Send me 3 boxes',
      },
    });

    expect(mocks.emitChatMessage).toHaveBeenCalledWith(
      1,
      undefined,
      expect.objectContaining({
        setting_id: 1,
        page_id: '123456789012345',
        customer_id: '9988776655',
        message: expect.objectContaining({
          id: 'm_in_001',
          message: 'Send me 3 boxes',
          is_from_page: false,
        }),
      }),
    );

    await service.handleWebhookMessagingEvent('123456789012345', {
      sender: { id: '123456789012345' },
      recipient: { id: '9988776655' },
      timestamp: 1798173205000,
      message: {
        mid: 'm_echo_002',
        text: 'Order confirmed!',
        is_echo: true,
      },
    });

    expect(mocks.emitChatMessage).toHaveBeenLastCalledWith(
      1,
      undefined,
      expect.objectContaining({
        setting_id: 1,
        customer_id: '9988776655',
        message: expect.objectContaining({
          id: 'm_echo_002',
          is_from_page: true,
        }),
      }),
    );
  });
});
