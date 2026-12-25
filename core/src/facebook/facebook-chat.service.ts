import {
  BadRequestException,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { callFacebookGraphApi } from './facebook-api.util.js';
import type { SendFacebookChatMessageDto } from './facebook.dto.js';
import { FacebookLiveGateway } from './facebook-live.gateway.js';
import { FacebookService } from './facebook.service.js';

export interface FacebookChatAttachment {
  id: string;
  mime_type: string | null;
  name: string | null;
  image_url: string | null;
  video_url: string | null;
  file_url: string | null;
}

export interface FacebookChatMessageItem {
  id: string;
  conversation_id: string | null;
  message: string;
  sender_id: string | null;
  sender_name: string;
  recipient_id: string | null;
  is_from_page: boolean;
  created_time: string;
  sticker_url: string | null;
  attachments: FacebookChatAttachment[];
}

export interface FacebookChatConversationItem {
  id: string;
  updated_time: string;
  unread_count: number;
  snippet: string;
  customer_id: string | null;
  customer_name: string;
  participants: Array<{ id: string; name: string; email?: string | null }>;
}

export interface FacebookWebhookMessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    attachments?: Array<{
      type?: string;
      payload?: { url?: string; sticker_id?: number };
    }>;
  };
}

interface GraphParticipant {
  id: string;
  name?: string;
  email?: string;
}

interface GraphConversationsResponse {
  data?: Array<{
    id: string;
    updated_time?: string;
    unread_count?: number;
    snippet?: string;
    participants?: { data?: GraphParticipant[] };
  }>;
}

interface GraphRawMessage {
  id: string;
  message?: string;
  created_time?: string;
  from?: { id?: string; name?: string };
  to?: { data?: Array<{ id?: string; name?: string }> };
  sticker?: string;
  attachments?: {
    data?: Array<{
      id?: string;
      mime_type?: string;
      name?: string;
      file_url?: string;
      image_data?: { url?: string; preview_url?: string };
      video_data?: { url?: string };
    }>;
  };
}

interface GraphConversationMessagesResponse {
  id?: string;
  updated_time?: string;
  participants?: { data?: GraphParticipant[] };
  messages?: { data?: GraphRawMessage[] };
}

interface ChatWatchState {
  timer: ReturnType<typeof setInterval>;
  seenMessageIds: Set<string>;
  lastConversationFingerprints: string;
  inFlight: boolean;
}

@Injectable()
export class FacebookChatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FacebookChatService.name);
  private readonly watchers = new Map<string, ChatWatchState>();

  constructor(
    private readonly facebookService: FacebookService,
    private readonly gateway: FacebookLiveGateway,
  ) {}

  onModuleInit(): void {
    this.gateway.registerChatHandlers({
      onWatchChat: (settingId, conversationId) =>
        this.startChatWatch(settingId, conversationId),
      onUnwatchChat: (settingId, conversationId) =>
        this.stopChatWatch(settingId, conversationId),
    });
  }

  onModuleDestroy(): void {
    for (const key of Array.from(this.watchers.keys())) {
      const state = this.watchers.get(key);
      if (state) clearInterval(state.timer);
      this.watchers.delete(key);
    }
  }

  async listConversations(settingId?: number): Promise<{
    setting_id: number;
    page_id: string;
    page_name: string | null;
    conversations: FacebookChatConversationItem[];
    facebook_error: string | null;
  }> {
    const { setting, pageAccessToken } =
      await this.facebookService.getDecryptedConfig(settingId);
    const encodedPageId = encodeURIComponent(setting.page_id.trim());

    let conversations: FacebookChatConversationItem[] = [];
    let facebookError: string | null = null;

    try {
      const res = await callFacebookGraphApi<GraphConversationsResponse>(
        `${encodedPageId}/conversations?platform=messenger&fields=id,updated_time,unread_count,snippet,participants{id,name,email}&limit=30`,
        pageAccessToken,
        { method: 'GET' },
        setting.graph_api_version,
      );

      conversations = (res.data ?? []).map((conv) =>
        this.mapConversation(conv, setting.page_id.trim()),
      );
    } catch (err: unknown) {
      facebookError =
        err instanceof Error ? err.message : 'Unable to fetch Facebook Messenger conversations.';
    }

    return {
      setting_id: setting.id,
      page_id: setting.page_id,
      page_name: setting.page_name || setting.name,
      conversations,
      facebook_error: facebookError,
    };
  }

  async getMessages(
    conversationId: string,
    settingId?: number,
  ): Promise<{
    conversation_id: string;
    setting_id: number;
    page_id: string;
    customer_id: string | null;
    customer_name: string;
    messages: FacebookChatMessageItem[];
    facebook_error: string | null;
  }> {
    const cleanId = conversationId.trim();
    if (!cleanId || /[/\\?#\s]/.test(cleanId)) {
      throw new BadRequestException('Invalid Facebook conversation ID.');
    }

    const { setting, pageAccessToken } =
      await this.facebookService.getDecryptedConfig(settingId);
    const pageId = setting.page_id.trim();

    let messages: FacebookChatMessageItem[] = [];
    let customerId: string | null = null;
    let customerName = 'Facebook Customer';
    let facebookError: string | null = null;

    try {
      const res = await callFacebookGraphApi<GraphConversationMessagesResponse>(
        `${encodeURIComponent(cleanId)}?fields=id,updated_time,participants{id,name},messages.limit(50){id,message,created_time,from{id,name},to{data{id,name}},sticker,attachments{id,mime_type,name,file_url,image_data,video_data}}`,
        pageAccessToken,
        { method: 'GET' },
        setting.graph_api_version,
      );

      const participants = res.participants?.data ?? [];
      const customer =
        participants.find((p) => p.id !== pageId) ?? participants[0] ?? null;
      if (customer) {
        customerId = customer.id;
        customerName = customer.name || customer.id;
      }

      const rawMessages = res.messages?.data ?? [];
      messages = rawMessages
        .map((m) => this.mapGraphMessage(m, cleanId, pageId))
        .reverse();
    } catch (err: unknown) {
      facebookError =
        err instanceof Error ? err.message : 'Unable to load Facebook messages.';
    }

    return {
      conversation_id: cleanId,
      setting_id: setting.id,
      page_id: pageId,
      customer_id: customerId,
      customer_name: customerName,
      messages,
      facebook_error: facebookError,
    };
  }

  async sendMessage(
    conversationId: string,
    dto: SendFacebookChatMessageDto,
  ): Promise<{ message: FacebookChatMessageItem }> {
    const cleanConvId = conversationId.trim();
    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      dto.facebook_setting_id,
    );
    const pageId = setting.page_id.trim();

    const sent = await callFacebookGraphApi<{ recipient_id?: string; message_id: string }>(
      `${encodeURIComponent(pageId)}/messages`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { id: dto.recipient_id.trim() },
          messaging_type: 'RESPONSE',
          message: { text: dto.message.trim() },
        }),
      },
      setting.graph_api_version,
    );

    const chatMessage: FacebookChatMessageItem = {
      id: sent.message_id,
      conversation_id: cleanConvId || null,
      message: dto.message.trim(),
      sender_id: pageId,
      sender_name: setting.page_name || setting.name,
      recipient_id: sent.recipient_id ?? dto.recipient_id.trim(),
      is_from_page: true,
      created_time: new Date().toISOString(),
      sticker_url: null,
      attachments: [],
    };

    const watchKey = `${dto.facebook_setting_id ?? 'default'}:${cleanConvId}`;
    this.watchers.get(watchKey)?.seenMessageIds.add(chatMessage.id);

    this.gateway.emitChatMessage(dto.facebook_setting_id, cleanConvId || undefined, {
      setting_id: setting.id,
      page_id: pageId,
      conversation_id: cleanConvId || null,
      message: chatMessage,
    });

    return { message: chatMessage };
  }

  async handleWebhookMessagingEvent(
    pageId: string | undefined,
    event: FacebookWebhookMessagingEvent,
  ): Promise<void> {
    if (!event.message) return;

    const senderId = event.sender?.id?.trim() ?? null;
    const recipientId = event.recipient?.id?.trim() ?? null;
    const isFromPage = Boolean(
      event.message.is_echo || (pageId && senderId && senderId === pageId),
    );
    const customerId = isFromPage ? recipientId : senderId;

    const attachments: FacebookChatAttachment[] = (event.message.attachments ?? []).map(
      (att, idx) => ({
        id: `wh-${event.timestamp ?? Date.now()}-${idx}`,
        mime_type: att.type ?? null,
        name: null,
        image_url: att.type === 'image' ? (att.payload?.url ?? null) : null,
        video_url: att.type === 'video' ? (att.payload?.url ?? null) : null,
        file_url: att.payload?.url ?? null,
      }),
    );

    const chatMessage: FacebookChatMessageItem = {
      id: event.message.mid || `mid_${event.timestamp ?? Date.now()}`,
      conversation_id: null,
      message: event.message.text ?? '',
      sender_id: senderId,
      sender_name: isFromPage ? 'Facebook Page' : customerId ? `User ${customerId.slice(-4)}` : 'Facebook User',
      recipient_id: recipientId,
      is_from_page: isFromPage,
      created_time: event.timestamp
        ? new Date(event.timestamp).toISOString()
        : new Date().toISOString(),
      sticker_url: null,
      attachments,
    };

    const settings = await this.facebookService.findAll().catch(() => []);
    const matchedSettings = pageId
      ? settings.filter((s) => s.page_id.trim() === pageId.trim())
      : [];

    if (matchedSettings.length === 0) {
      this.gateway.emitChatMessage(undefined, undefined, {
        page_id: pageId ?? null,
        customer_id: customerId,
        message: chatMessage,
      });
    } else {
      for (const s of matchedSettings) {
        this.gateway.emitChatMessage(s.id, undefined, {
          setting_id: s.id,
          page_id: pageId ?? s.page_id,
          customer_id: customerId,
          message: chatMessage,
        });
      }
    }

    if (pageId) {
      this.logger.debug(`Webhook chat message processed for page ${pageId}: ${chatMessage.id}`);
    }
  }

  private startChatWatch(settingId: number | undefined, conversationId?: string): void {
    const key = `${settingId ?? 'default'}:${conversationId ?? ''}`;
    if (this.watchers.has(key)) return;

    const state: ChatWatchState = {
      seenMessageIds: new Set<string>(),
      lastConversationFingerprints: '',
      inFlight: false,
      timer: setInterval(() => {
        void this.pollChatUpdates(settingId, conversationId, state);
      }, 4_000),
    };
    this.watchers.set(key, state);

    // Seed seen IDs immediately so initial snapshot isn't re-emitted as duplicates
    void this.seedChatWatchState(settingId, conversationId, state);
  }

  private stopChatWatch(settingId: number | undefined, conversationId?: string): void {
    const key = `${settingId ?? 'default'}:${conversationId ?? ''}`;
    const state = this.watchers.get(key);
    if (!state) return;
    clearInterval(state.timer);
    this.watchers.delete(key);
  }

  private async seedChatWatchState(
    settingId: number | undefined,
    conversationId: string | undefined,
    state: ChatWatchState,
  ): Promise<void> {
    try {
      const convRes = await this.listConversations(settingId);
      state.lastConversationFingerprints = convRes.conversations
        .map((c) => `${c.id}:${c.updated_time}:${c.unread_count}`)
        .join('|');
      if (conversationId) {
        const msgRes = await this.getMessages(conversationId, settingId);
        for (const m of msgRes.messages) {
          state.seenMessageIds.add(m.id);
        }
      }
    } catch {
      // Transient polling seed failure
    }
  }

  private async pollChatUpdates(
    settingId: number | undefined,
    conversationId: string | undefined,
    state: ChatWatchState,
  ): Promise<void> {
    if (state.inFlight) return;
    state.inFlight = true;
    try {
      const convRes = await this.listConversations(settingId);
      if (!convRes.facebook_error) {
        const fingerprint = convRes.conversations
          .map((c) => `${c.id}:${c.updated_time}:${c.unread_count}`)
          .join('|');
        if (fingerprint !== state.lastConversationFingerprints) {
          state.lastConversationFingerprints = fingerprint;
          this.gateway.emitChatConversations(settingId, {
            setting_id: convRes.setting_id,
            page_id: convRes.page_id,
            conversations: convRes.conversations,
          });
        }
      }

      if (conversationId) {
        const msgRes = await this.getMessages(conversationId, settingId);
        if (!msgRes.facebook_error) {
          for (const m of msgRes.messages) {
            if (!state.seenMessageIds.has(m.id)) {
              state.seenMessageIds.add(m.id);
              this.gateway.emitChatMessage(settingId, conversationId, {
                setting_id: msgRes.setting_id,
                page_id: msgRes.page_id,
                conversation_id: conversationId,
                customer_id: msgRes.customer_id,
                message: m,
              });
            }
          }
        }
      }
    } catch {
      // Keep polling alive across transient Graph API blips
    } finally {
      state.inFlight = false;
    }
  }

  private mapConversation(
    raw: NonNullable<GraphConversationsResponse['data']>[number],
    pageId: string,
  ): FacebookChatConversationItem {
    const participants = (raw.participants?.data ?? []).map((p) => ({
      id: p.id,
      name: p.name || p.id,
      email: p.email ?? null,
    }));
    const customer = participants.find((p) => p.id !== pageId) ?? participants[0] ?? null;

    return {
      id: raw.id,
      updated_time: raw.updated_time ?? new Date().toISOString(),
      unread_count: typeof raw.unread_count === 'number' ? raw.unread_count : 0,
      snippet: raw.snippet ?? '',
      customer_id: customer?.id ?? null,
      customer_name: customer?.name || 'Facebook User',
      participants,
    };
  }

  private mapGraphMessage(
    raw: GraphRawMessage,
    conversationId: string,
    pageId: string,
  ): FacebookChatMessageItem {
    const senderId = raw.from?.id ?? null;
    const isFromPage = Boolean(senderId && senderId === pageId);
    const recipientId = raw.to?.data?.[0]?.id ?? null;

    const attachments: FacebookChatAttachment[] = (raw.attachments?.data ?? []).map(
      (att, idx) => ({
        id: att.id || `att-${raw.id}-${idx}`,
        mime_type: att.mime_type ?? null,
        name: att.name ?? null,
        image_url: att.image_data?.url ?? att.image_data?.preview_url ?? null,
        video_url: att.video_data?.url ?? null,
        file_url: att.file_url ?? att.image_data?.url ?? null,
      }),
    );

    return {
      id: raw.id,
      conversation_id: conversationId,
      message: raw.message ?? '',
      sender_id: senderId,
      sender_name: raw.from?.name || (isFromPage ? 'Facebook Page' : 'Facebook User'),
      recipient_id: recipientId,
      is_from_page: isFromPage,
      created_time: raw.created_time ?? new Date().toISOString(),
      sticker_url: raw.sticker ?? null,
      attachments,
    };
  }
}
