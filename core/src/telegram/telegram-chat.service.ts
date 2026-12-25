import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { callTelegramApi } from './telegram-api.util.js';
import {
  TelegramChatConversation,
  type TelegramChatSourceType,
} from './telegram-chat-conversation.entity.js';
import {
  TelegramChatMessage,
  type TelegramChatMediaType,
} from './telegram-chat-message.entity.js';
import { TelegramChatGateway } from './telegram-chat.gateway.js';
import type { SendTelegramChatMessageDto } from './telegram.dto.js';
import { TelegramPersonalService } from './telegram-personal.service.js';
import { TelegramSetting } from './telegram-setting.entity.js';
import { TelegramService } from './telegram.service.js';

export interface TelegramChatConversationItem {
  id: number;
  telegram_setting_id: number | null;
  personal_account_id: number | null;
  chat_id: string;
  chat_type: TelegramChatSourceType;
  customer_name: string;
  customer_username: string | null;
  is_business_chat: boolean;
  is_personal_account: boolean;
  business_connection_id: string | null;
  snippet: string;
  unread_count: number;
  updated_time: string;
}

export interface TelegramChatMessageItem {
  id: number;
  conversation_id: number;
  telegram_message_id: number | null;
  message: string;
  sender_id: string | null;
  sender_name: string;
  is_from_bot: boolean;
  media_type: TelegramChatMediaType | null;
  has_media: boolean;
  media_file_name: string | null;
  created_time: string;
}

interface TelegramApiUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramApiChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

interface TelegramApiPhotoSize {
  file_id: string;
  width: number;
  height: number;
  file_size?: number;
}

interface TelegramApiMessage {
  message_id: number;
  date: number;
  chat: TelegramApiChat;
  from?: TelegramApiUser;
  business_connection_id?: string;
  is_automatic_forward?: boolean;
  text?: string;
  caption?: string;
  photo?: TelegramApiPhotoSize[];
  video?: { file_id: string; file_name?: string; mime_type?: string };
  document?: { file_id: string; file_name?: string; mime_type?: string };
  sticker?: { file_id: string; emoji?: string; is_animated?: boolean; is_video?: boolean };
  voice?: { file_id: string; mime_type?: string };
  audio?: { file_id: string; file_name?: string; title?: string };
}

interface TelegramApiUpdate {
  update_id: number;
  message?: TelegramApiMessage;
  edited_message?: TelegramApiMessage;
  business_message?: TelegramApiMessage;
  edited_business_message?: TelegramApiMessage;
}

interface TelegramGetMeResult {
  id: number;
  is_bot: boolean;
  first_name: string;
  username: string;
}

interface TelegramGetFileResult {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  file_path?: string;
}

interface WatchedSettingPoller {
  settingId: number;
  timer: ReturnType<typeof setInterval>;
}

const MAX_MEDIA_PREVIEW_BYTES = 10 * 1024 * 1024;

@Injectable()
export class TelegramChatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramChatService.name);
  private readonly pollers = new Map<string, WatchedSettingPoller>();
  private readonly syncLocks = new Map<number, Promise<string | null>>();

  constructor(
    @InjectRepository(TelegramSetting)
    private readonly settingRepository: Repository<TelegramSetting>,
    @InjectRepository(TelegramChatConversation)
    private readonly conversationRepository: Repository<TelegramChatConversation>,
    @InjectRepository(TelegramChatMessage)
    private readonly messageRepository: Repository<TelegramChatMessage>,
    private readonly telegramService: TelegramService,
    private readonly gateway: TelegramChatGateway,
    @Optional()
    private readonly personalService?: TelegramPersonalService,
  ) {}

  onModuleInit(): void {
    this.gateway.registerChatHandlers({
      onWatchChat: (settingId, _conversationId, personalAccountId) => {
        if (personalAccountId) return;
        void this.ensurePoller(settingId);
      },
      onUnwatchChat: (settingId, _conversationId, personalAccountId) => {
        if (personalAccountId) return;
        this.cleanupPollerIfIdle(settingId);
      },
    });
  }

  onModuleDestroy(): void {
    for (const poller of this.pollers.values()) {
      clearInterval(poller.timer);
    }
    this.pollers.clear();
  }

  async listConversations(
    settingId?: number,
    personalAccountId?: number,
  ): Promise<{
    setting_id: number | null;
    personal_account_id: number | null;
    bot_username: string | null;
    channel_title: string | null;
    conversations: TelegramChatConversationItem[];
    telegram_error: string | null;
  }> {
    if (personalAccountId && this.personalService) {
      return this.personalService.listConversations(personalAccountId);
    }

    const { setting, botToken } = await this.telegramService.getDecryptedConfig(settingId);

    const telegramError = await this.syncSettingUpdates(setting.id, botToken);
    const refreshedSetting =
      (await this.settingRepository.findOne({ where: { id: setting.id } })) ?? setting;

    const rows = await this.conversationRepository.find({
      where: { telegram_setting_id: setting.id },
      order: { last_message_at: 'DESC', id: 'DESC' },
      take: 100,
    });

    return {
      setting_id: refreshedSetting.id,
      personal_account_id: null,
      bot_username: refreshedSetting.bot_username,
      channel_title: refreshedSetting.channel_title,
      conversations: rows.map((row) => this.toConversationItem(row)),
      telegram_error: telegramError,
    };
  }

  async getMessages(
    conversationId: number,
    settingId?: number,
  ): Promise<{
    conversation_id: number;
    setting_id: number | null;
    personal_account_id: number | null;
    chat_id: string;
    chat_type: TelegramChatSourceType;
    customer_name: string;
    customer_username: string | null;
    is_business_chat: boolean;
    is_personal_account: boolean;
    messages: TelegramChatMessageItem[];
    telegram_error: string | null;
  }> {
    const conversation = await this.conversationRepository.findOne({
      where: {
        id: conversationId,
        ...(settingId ? { telegram_setting_id: settingId } : {}),
      },
    });

    if (!conversation) {
      throw new NotFoundException(`Telegram conversation #${conversationId} not found.`);
    }

    let telegramError: string | null = null;
    if (conversation.personal_account_id && this.personalService) {
      telegramError = await this.personalService.syncConversationHistory(conversation);
    } else if (conversation.telegram_setting_id) {
      const { setting, botToken } = await this.telegramService.getDecryptedConfig(
        conversation.telegram_setting_id,
      );
      telegramError = await this.syncSettingUpdates(setting.id, botToken);
    }

    if (conversation.unread_count > 0) {
      conversation.unread_count = 0;
      await this.conversationRepository.save(conversation);
    }

    const rows = await this.messageRepository.find({
      where: { conversation_id: conversation.id },
      order: { created_at: 'ASC', id: 'ASC' },
      take: 200,
    });

    return {
      conversation_id: conversation.id,
      setting_id: conversation.telegram_setting_id,
      personal_account_id: conversation.personal_account_id,
      chat_id: conversation.chat_id,
      chat_type: conversation.chat_type,
      customer_name: conversation.customer_name,
      customer_username: conversation.customer_username,
      is_business_chat: Boolean(conversation.business_connection_id),
      is_personal_account: Boolean(conversation.personal_account_id),
      messages: rows.map((row) => this.toMessageItem(row)),
      telegram_error: telegramError,
    };
  }

  async sendMessage(
    conversationId: number,
    dto: SendTelegramChatMessageDto,
  ): Promise<{ message: TelegramChatMessageItem }> {
    const conversation = await this.conversationRepository.findOne({
      where: {
        id: conversationId,
        ...(dto.telegram_setting_id
          ? { telegram_setting_id: dto.telegram_setting_id }
          : {}),
        ...(dto.personal_account_id
          ? { personal_account_id: dto.personal_account_id }
          : {}),
      },
    });

    if (!conversation) {
      throw new NotFoundException(`Telegram conversation #${conversationId} not found.`);
    }

    if (conversation.personal_account_id && this.personalService) {
      return this.personalService.sendPersonalMessage(conversation, dto.message);
    }

    if (!conversation.telegram_setting_id) {
      throw new BadRequestException('Conversation has no active Telegram sender configured.');
    }

    const { setting, botToken } = await this.telegramService.getDecryptedConfig(
      conversation.telegram_setting_id,
    );

    const payload: Record<string, unknown> = {
      chat_id: conversation.chat_id,
      text: dto.message.trim(),
    };

    if (conversation.business_connection_id) {
      payload.business_connection_id = conversation.business_connection_id;
    }

    const sent = await callTelegramApi<TelegramApiMessage>(botToken, 'sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const sentDate = sent.date ? new Date(sent.date * 1000) : new Date();
    const senderLabel = conversation.business_connection_id
      ? `${setting.name} (Business)`
      : setting.bot_username || setting.name;

    const savedMsg = await this.messageRepository.save(
      this.messageRepository.create({
        conversation_id: conversation.id,
        telegram_message_id: sent.message_id ?? null,
        text: dto.message.trim(),
        sender_id: sent.from ? `${sent.from.id}` : null,
        sender_name: senderLabel,
        is_from_bot: true,
        media_type: null,
        media_file_id: null,
        media_file_name: null,
        created_at: sentDate,
      }),
    );

    conversation.snippet = dto.message.trim();
    conversation.last_message_at = sentDate;
    conversation.unread_count = 0;
    await this.conversationRepository.save(conversation);

    const msgItem = this.toMessageItem(savedMsg);
    this.gateway.emitChatMessage(setting.id, conversation.id, {
      setting_id: setting.id,
      personal_account_id: null,
      conversation_id: conversation.id,
      chat_id: conversation.chat_id,
      conversation: this.toConversationItem(conversation),
      message: msgItem,
    });

    return { message: msgItem };
  }

  async getMessageMedia(messageId: number): Promise<{
    data_url: string;
    mime_type: string;
    file_name: string | null;
  }> {
    const msg = await this.messageRepository.findOne({ where: { id: messageId } });
    if (!msg || !msg.media_file_id) {
      throw new NotFoundException(`Media for Telegram message #${messageId} not found.`);
    }

    const conversation = await this.conversationRepository.findOne({
      where: { id: msg.conversation_id },
    });
    if (!conversation) {
      throw new NotFoundException('Parent Telegram conversation not found.');
    }

    if (conversation.personal_account_id && this.personalService) {
      return this.personalService.downloadMessageMedia(conversation, msg);
    }

    if (!conversation.telegram_setting_id) {
      throw new BadRequestException('Parent Telegram bot configuration not found.');
    }

    const { botToken } = await this.telegramService.getDecryptedConfig(
      conversation.telegram_setting_id,
    );

    const fileInfo = await callTelegramApi<TelegramGetFileResult>(
      botToken,
      `getFile?file_id=${encodeURIComponent(msg.media_file_id)}`,
    );

    if (!fileInfo.file_path) {
      throw new BadRequestException('Telegram did not return a downloadable file path.');
    }
    if (fileInfo.file_size && fileInfo.file_size > MAX_MEDIA_PREVIEW_BYTES) {
      throw new BadRequestException('Attachment exceeds the 10 MB inline preview limit.');
    }

    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${fileInfo.file_path}`;
    let response: Response;
    try {
      response = await fetch(downloadUrl, { signal: AbortSignal.timeout(15000) });
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : 'Network error';
      throw new BadRequestException(`Failed to download Telegram attachment: ${reason}`);
    }

    if (!response.ok) {
      throw new BadRequestException(
        `Telegram file download failed (HTTP ${response.status}).`,
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_MEDIA_PREVIEW_BYTES) {
      throw new BadRequestException('Attachment exceeds the 10 MB inline preview limit.');
    }

    const mimeType = this.inferMimeType(
      fileInfo.file_path,
      response.headers.get('content-type'),
      msg.media_type,
    );
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return {
      data_url: `data:${mimeType};base64,${base64}`,
      mime_type: mimeType,
      file_name: msg.media_file_name ?? fileInfo.file_path.split('/').pop() ?? null,
    };
  }

  async syncSettingUpdates(settingId: number, botToken?: string): Promise<string | null> {
    const existingLock = this.syncLocks.get(settingId);
    if (existingLock) {
      return existingLock;
    }

    const task = this.performSync(settingId, botToken).finally(() => {
      this.syncLocks.delete(settingId);
    });
    this.syncLocks.set(settingId, task);
    return task;
  }

  private async performSync(
    settingId: number,
    providedBotToken?: string,
  ): Promise<string | null> {
    let setting: TelegramSetting;
    let botToken: string;

    try {
      if (providedBotToken) {
        const found = await this.settingRepository.findOne({ where: { id: settingId } });
        if (!found) return null;
        setting = found;
        botToken = providedBotToken;
      } else {
        const cfg = await this.telegramService.getDecryptedConfig(settingId);
        setting = cfg.setting;
        botToken = cfg.botToken;
      }
    } catch (err: unknown) {
      return err instanceof Error ? err.message : 'Unable to load Telegram bot configuration.';
    }

    if (!setting.bot_username) {
      try {
        const me = await callTelegramApi<TelegramGetMeResult>(botToken, 'getMe');
        if (me.username) {
          setting.bot_username = me.username.startsWith('@') ? me.username : `@${me.username}`;
          await this.settingRepository.save(setting);
        }
      } catch {
        // Non-fatal
      }
    }

    const nextOffset =
      Number(setting.last_update_id) > 0 ? Number(setting.last_update_id) + 1 : 0;

    let updates: TelegramApiUpdate[];
    try {
      updates = await callTelegramApi<TelegramApiUpdate[]>(
        botToken,
        'getUpdates',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(nextOffset > 0 ? { offset: nextOffset } : {}),
            limit: 100,
            timeout: 0,
            allowed_updates: [
              'message',
              'edited_message',
              'business_message',
              'edited_business_message',
            ],
          }),
        },
        10000,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch Telegram updates.';
      this.logger.debug(`Telegram getUpdates warning for setting #${setting.id}: ${msg}`);
      return msg;
    }

    if (!Array.isArray(updates) || updates.length === 0) {
      return null;
    }

    let highestUpdateId = Number(setting.last_update_id) || 0;
    let changedConversations = false;

    for (const update of updates) {
      if (typeof update.update_id === 'number' && update.update_id > highestUpdateId) {
        highestUpdateId = update.update_id;
      }

      const businessMsg = update.business_message ?? update.edited_business_message;
      if (businessMsg) {
        const ingested = await this.ingestTelegramMessage(setting, businessMsg, true);
        if (ingested) changedConversations = true;
        continue;
      }

      const directMsg = update.message ?? update.edited_message;
      if (directMsg) {
        const ingested = await this.ingestTelegramMessage(setting, directMsg, false);
        if (ingested) changedConversations = true;
      }
    }

    if (highestUpdateId > (Number(setting.last_update_id) || 0)) {
      setting.last_update_id = highestUpdateId;
      await this.settingRepository.save(setting);
    }

    if (changedConversations) {
      const allConversations = await this.conversationRepository.find({
        where: { telegram_setting_id: setting.id },
        order: { last_message_at: 'DESC', id: 'DESC' },
        take: 100,
      });
      this.gateway.emitChatConversations(setting.id, {
        setting_id: setting.id,
        personal_account_id: null,
        conversations: allConversations.map((c) => this.toConversationItem(c)),
      });
    }

    return null;
  }

  private async ingestTelegramMessage(
    setting: TelegramSetting,
    msg: TelegramApiMessage,
    isBusinessUpdate: boolean,
  ): Promise<boolean> {
    if (!msg.chat || msg.chat.type === 'channel') {
      return false;
    }

    if (msg.is_automatic_forward) {
      return false;
    }

    const chatIdStr = `${msg.chat.id}`;
    const normalizedChannel = setting.channel_id.trim().toLowerCase();
    if (
      chatIdStr === setting.channel_id.trim() ||
      (msg.chat.username && `@${msg.chat.username.toLowerCase()}` === normalizedChannel)
    ) {
      return false;
    }

    const extracted = this.extractMessageContent(msg);
    if (!extracted.text && !extracted.mediaType) {
      return false;
    }

    const businessConnectionId = isBusinessUpdate
      ? msg.business_connection_id ?? 'business'
      : null;

    const threadKey = businessConnectionId
      ? `biz:${businessConnectionId}:${chatIdStr}`
      : `bot:${chatIdStr}`;

    const chatType: TelegramChatSourceType = businessConnectionId
      ? 'business'
      : msg.chat.type === 'group' || msg.chat.type === 'supergroup'
        ? msg.chat.type
        : 'private';

    let isFromBot = false;
    if (businessConnectionId) {
      if (msg.from && msg.from.id !== msg.chat.id) {
        isFromBot = true;
      }
    } else if (msg.from?.is_bot) {
      const botHandle = setting.bot_username?.replace(/^@/, '').toLowerCase();
      if (botHandle && msg.from.username?.toLowerCase() === botHandle) {
        isFromBot = true;
      } else {
        return false;
      }
    }

    const customerName = this.resolveConversationTitle(msg.chat);
    const customerUsername = msg.chat.username ? `@${msg.chat.username.replace(/^@/, '')}` : null;
    const msgDate = msg.date ? new Date(msg.date * 1000) : new Date();

    let conversation = await this.conversationRepository.findOne({
      where: {
        telegram_setting_id: setting.id,
        thread_key: threadKey,
      },
    });

    if (!conversation) {
      conversation = this.conversationRepository.create({
        telegram_setting_id: setting.id,
        personal_account_id: null,
        thread_key: threadKey,
        chat_id: chatIdStr,
        chat_type: chatType,
        customer_name: customerName,
        customer_username: customerUsername,
        business_connection_id: businessConnectionId,
        snippet: extracted.snippet,
        unread_count: isFromBot ? 0 : 1,
        last_message_at: msgDate,
      });
      conversation = await this.conversationRepository.save(conversation);
    } else {
      const existingDup = await this.messageRepository.findOne({
        where: {
          conversation_id: conversation.id,
          telegram_message_id: msg.message_id,
        },
      });

      if (existingDup) {
        if (extracted.text && existingDup.text !== extracted.text) {
          existingDup.text = extracted.text;
          await this.messageRepository.save(existingDup);
        }
        return false;
      }

      conversation.customer_name = customerName || conversation.customer_name;
      conversation.customer_username = customerUsername ?? conversation.customer_username;
      conversation.chat_type = chatType;
      if (businessConnectionId) {
        conversation.business_connection_id = businessConnectionId;
      }
      conversation.snippet = extracted.snippet;
      if (msgDate >= conversation.last_message_at) {
        conversation.last_message_at = msgDate;
      }
      if (!isFromBot) {
        conversation.unread_count += 1;
      }
      conversation = await this.conversationRepository.save(conversation);
    }

    const senderName = isFromBot
      ? businessConnectionId
        ? `${this.resolveUserName(msg.from) || setting.name} (Owner)`
        : setting.bot_username || setting.name
      : this.resolveUserName(msg.from) || customerName;

    const savedMsg = await this.messageRepository.save(
      this.messageRepository.create({
        conversation_id: conversation.id,
        telegram_message_id: msg.message_id,
        text: extracted.text,
        sender_id: msg.from ? `${msg.from.id}` : null,
        sender_name: senderName,
        is_from_bot: isFromBot,
        media_type: extracted.mediaType,
        media_file_id: extracted.mediaFileId,
        media_file_name: extracted.mediaFileName,
        created_at: msgDate,
      }),
    );

    this.gateway.emitChatMessage(setting.id, conversation.id, {
      setting_id: setting.id,
      personal_account_id: null,
      conversation_id: conversation.id,
      chat_id: conversation.chat_id,
      conversation: this.toConversationItem(conversation),
      message: this.toMessageItem(savedMsg),
    });

    return true;
  }

  private extractMessageContent(msg: TelegramApiMessage): {
    text: string;
    snippet: string;
    mediaType: TelegramChatMediaType | null;
    mediaFileId: string | null;
    mediaFileName: string | null;
  } {
    const rawText = (msg.text ?? msg.caption ?? '').trim();

    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const chosen = msg.photo[msg.photo.length - 1]!;
      return {
        text: rawText,
        snippet: rawText || '[Photo]',
        mediaType: 'photo',
        mediaFileId: chosen.file_id,
        mediaFileName: 'photo.jpg',
      };
    }

    if (msg.sticker) {
      const label = msg.sticker.emoji ? `[Sticker ${msg.sticker.emoji}]` : '[Sticker]';
      const canPreviewImage = !msg.sticker.is_animated && !msg.sticker.is_video;
      return {
        text: rawText || (canPreviewImage ? '' : label),
        snippet: rawText || label,
        mediaType: 'sticker',
        mediaFileId: canPreviewImage ? msg.sticker.file_id : null,
        mediaFileName: 'sticker.webp',
      };
    }

    if (msg.video) {
      return {
        text: rawText,
        snippet: rawText || `[Video${msg.video.file_name ? `: ${msg.video.file_name}` : ''}]`,
        mediaType: 'video',
        mediaFileId: msg.video.file_id,
        mediaFileName: msg.video.file_name ?? 'video.mp4',
      };
    }

    if (msg.document) {
      return {
        text: rawText,
        snippet:
          rawText || `[Document${msg.document.file_name ? `: ${msg.document.file_name}` : ''}]`,
        mediaType: 'document',
        mediaFileId: msg.document.file_id,
        mediaFileName: msg.document.file_name ?? 'document',
      };
    }

    if (msg.voice) {
      return {
        text: rawText || '[Voice message]',
        snippet: rawText || '[Voice message]',
        mediaType: 'voice',
        mediaFileId: msg.voice.file_id,
        mediaFileName: 'voice.ogg',
      };
    }

    if (msg.audio) {
      const name = msg.audio.title || msg.audio.file_name || 'audio';
      return {
        text: rawText || `[Audio: ${name}]`,
        snippet: rawText || `[Audio: ${name}]`,
        mediaType: 'audio',
        mediaFileId: msg.audio.file_id,
        mediaFileName: msg.audio.file_name ?? 'audio.mp3',
      };
    }

    return {
      text: rawText,
      snippet: rawText,
      mediaType: null,
      mediaFileId: null,
      mediaFileName: null,
    };
  }

  private resolveConversationTitle(chat: TelegramApiChat): string {
    if (chat.title?.trim()) {
      return chat.title.trim();
    }
    const fullName = [chat.first_name, chat.last_name]
      .filter((p): p is string => Boolean(p?.trim()))
      .join(' ')
      .trim();
    if (fullName) {
      return fullName;
    }
    if (chat.username?.trim()) {
      return `@${chat.username.trim().replace(/^@/, '')}`;
    }
    return `Telegram User ${chat.id}`;
  }

  private resolveUserName(user?: TelegramApiUser): string {
    if (!user) return '';
    const fullName = [user.first_name, user.last_name]
      .filter((p): p is string => Boolean(p?.trim()))
      .join(' ')
      .trim();
    if (fullName) return fullName;
    if (user.username?.trim()) return `@${user.username.trim().replace(/^@/, '')}`;
    return `${user.id}`;
  }

  private inferMimeType(
    filePath: string,
    headerType: string | null,
    mediaType: TelegramChatMediaType | null,
  ): string {
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.gif')) return 'image/gif';
    if (lower.endsWith('.mp4')) return 'video/mp4';
    if (lower.endsWith('.webm')) return 'video/webm';
    if (lower.endsWith('.ogg') || lower.endsWith('.oga')) return 'audio/ogg';
    if (lower.endsWith('.mp3')) return 'audio/mpeg';
    if (lower.endsWith('.pdf')) return 'application/pdf';
    if (headerType && headerType !== 'application/octet-stream') {
      return headerType.split(';')[0]!.trim();
    }
    if (mediaType === 'photo') return 'image/jpeg';
    if (mediaType === 'sticker') return 'image/webp';
    return 'application/octet-stream';
  }

  private toConversationItem(entity: TelegramChatConversation): TelegramChatConversationItem {
    return {
      id: entity.id,
      telegram_setting_id: entity.telegram_setting_id,
      personal_account_id: entity.personal_account_id,
      chat_id: entity.chat_id,
      chat_type: entity.chat_type,
      customer_name: entity.customer_name,
      customer_username: entity.customer_username,
      is_business_chat: Boolean(entity.business_connection_id),
      is_personal_account: Boolean(entity.personal_account_id),
      business_connection_id: entity.business_connection_id,
      snippet: entity.snippet,
      unread_count: entity.unread_count,
      updated_time: entity.last_message_at.toISOString(),
    };
  }

  private toMessageItem(entity: TelegramChatMessage): TelegramChatMessageItem {
    return {
      id: entity.id,
      conversation_id: entity.conversation_id,
      telegram_message_id: entity.telegram_message_id,
      message: entity.text,
      sender_id: entity.sender_id,
      sender_name: entity.sender_name,
      is_from_bot: entity.is_from_bot,
      media_type: entity.media_type,
      has_media: Boolean(entity.media_file_id),
      media_file_name: entity.media_file_name,
      created_time: entity.created_at.toISOString(),
    };
  }

  private async ensurePoller(settingId: number | undefined): Promise<void> {
    const key = `chat:${settingId ?? 'default'}`;
    if (this.pollers.has(key)) return;

    let resolvedSettingId = settingId;
    if (!resolvedSettingId) {
      try {
        const cfg = await this.telegramService.getDecryptedConfig(undefined);
        resolvedSettingId = cfg.setting.id;
      } catch {
        return;
      }
    }

    const activeId = resolvedSettingId;
    const timer = setInterval(() => {
      void this.syncSettingUpdates(activeId);
    }, 3000);

    this.pollers.set(key, {
      settingId: activeId,
      timer,
    });

    void this.syncSettingUpdates(activeId);
  }

  private cleanupPollerIfIdle(settingId: number | undefined): void {
    const key = `chat:${settingId ?? 'default'}`;
    const baseSubscribers = this.gateway.getRoomSubscriberCount(key);
    if (baseSubscribers > 0) return;

    const poller = this.pollers.get(key);
    if (poller) {
      clearInterval(poller.timer);
      this.pollers.delete(key);
    }
  }
}
