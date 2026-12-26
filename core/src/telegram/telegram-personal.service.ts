import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger as NestLogger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Api, Logger as GramLogger, TelegramClient, password, sessions } from 'telegram';
import { NewMessage, type NewMessageEvent } from 'telegram/events/index.js';
import { LogLevel } from 'telegram/extensions/Logger.js';
import type { Repository } from 'typeorm';
import { decryptSecret, encryptSecret } from '../common/utils/secret-crypto.util.js';
import { TelegramChatConversation } from './telegram-chat-conversation.entity.js';
import {
  TelegramChatMessage,
  type TelegramChatMediaType,
} from './telegram-chat-message.entity.js';
import { TelegramChatGateway } from './telegram-chat.gateway.js';
import type {
  TelegramChatConversationItem,
  TelegramChatMessageItem,
} from './telegram-chat.service.js';
import type {
  SendPersonalTelegramCodeDto,
  VerifyPersonalTelegramCodeDto,
} from './telegram.dto.js';
import { TelegramPersonalAccount } from './telegram-personal-account.entity.js';

export interface TelegramPersonalAccountResponse {
  id: number;
  label: string;
  phone_number_masked: string;
  telegram_user_id: string | null;
  username: string | null;
  display_name: string | null;
  is_active: boolean;
  is_connected: boolean;
  created_at: Date;
}

interface PendingPersonalAuth {
  authId: string;
  client: TelegramClient;
  apiId: number;
  apiHash: string;
  phoneNumber: string;
  phoneCodeHash: string;
  label?: string;
  awaitingPassword: boolean;
  expiresAt: number;
}

const PENDING_LOGIN_TTL_MS = 10 * 60 * 1000;
const MAX_MEDIA_PREVIEW_BYTES = 10 * 1024 * 1024;

@Injectable()
export class TelegramPersonalService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new NestLogger(TelegramPersonalService.name);
  private readonly pendingLogins = new Map<string, PendingPersonalAuth>();
  private readonly activeClients = new Map<number, TelegramClient>();
  private readonly clientConnectLocks = new Map<number, Promise<TelegramClient>>();
  private readonly syncLocks = new Map<number, Promise<string | null>>();

  /**
   * Overridable client factory for unit testing without live MTProto sockets.
   */
  clientFactory: (sessionStr: string, apiId: number, apiHash: string) => TelegramClient = (
    sessionStr,
    apiId,
    apiHash,
  ) =>
    new TelegramClient(new sessions.StringSession(sessionStr), apiId, apiHash, {
      connectionRetries: 3,
      baseLogger: new GramLogger(LogLevel.NONE),
    });

  constructor(
    @InjectRepository(TelegramPersonalAccount)
    private readonly accountRepository: Repository<TelegramPersonalAccount>,
    @InjectRepository(TelegramChatConversation)
    private readonly conversationRepository: Repository<TelegramChatConversation>,
    @InjectRepository(TelegramChatMessage)
    private readonly messageRepository: Repository<TelegramChatMessage>,
    private readonly gateway: TelegramChatGateway,
  ) {}

  onModuleInit(): void {
    if (process.env.VITEST) return;
    void this.warmSavedAccounts();
  }

  async onModuleDestroy(): Promise<void> {
    for (const pending of this.pendingLogins.values()) {
      await pending.client.disconnect().catch(() => {});
    }
    this.pendingLogins.clear();

    for (const client of this.activeClients.values()) {
      await client.disconnect().catch(() => {});
    }
    this.activeClients.clear();
  }

  async listAccounts(): Promise<TelegramPersonalAccountResponse[]> {
    const rows = await this.accountRepository.find({
      order: { id: 'ASC' },
    });
    return rows.map((row) => this.toAccountResponse(row));
  }

  async sendLoginCode(dto: SendPersonalTelegramCodeDto): Promise<{
    auth_id: string;
    phone_number: string;
    is_code_via_app: boolean;
  }> {
    this.cleanupExpiredLogins();

    const phoneNumber = this.normalizePhone(dto.phone_number);
    const apiHash = dto.api_hash.trim();
    const client = this.clientFactory('', dto.api_id, apiHash);

    try {
      await client.connect();
      const { phoneCodeHash, isCodeViaApp } = await client.sendCode(
        { apiId: dto.api_id, apiHash },
        phoneNumber,
      );

      const authId = randomUUID();
      this.pendingLogins.set(authId, {
        authId,
        client,
        apiId: dto.api_id,
        apiHash,
        phoneNumber,
        phoneCodeHash,
        label: dto.label?.trim() || undefined,
        awaitingPassword: false,
        expiresAt: Date.now() + PENDING_LOGIN_TTL_MS,
      });

      return {
        auth_id: authId,
        phone_number: phoneNumber,
        is_code_via_app: Boolean(isCodeViaApp),
      };
    } catch (err: unknown) {
      await client.disconnect().catch(() => {});
      throw new BadRequestException(this.extractMtprotoError(err));
    }
  }

  async verifyLoginCode(dto: VerifyPersonalTelegramCodeDto): Promise<{
    requires_password: boolean;
    password_hint: string | null;
    account: TelegramPersonalAccountResponse | null;
  }> {
    this.cleanupExpiredLogins();
    const pending = this.pendingLogins.get(dto.auth_id);
    if (!pending) {
      throw new BadRequestException(
        'Login session expired or not found. Please request a new login code.',
      );
    }

    const { client } = pending;

    if (!pending.awaitingPassword) {
      const code = dto.phone_code?.trim();
      if (!code) {
        throw new BadRequestException('Enter the Telegram verification code sent to your phone.');
      }

      try {
        const result = await client.invoke(
          new Api.auth.SignIn({
            phoneNumber: pending.phoneNumber,
            phoneCodeHash: pending.phoneCodeHash,
            phoneCode: code,
          }),
        );
        if (result instanceof Api.auth.AuthorizationSignUpRequired) {
          throw new BadRequestException(
            'This phone number is not registered to an existing Telegram account yet.',
          );
        }
      } catch (err: unknown) {
        if (this.isSessionPasswordNeeded(err)) {
          pending.awaitingPassword = true;
          pending.expiresAt = Date.now() + PENDING_LOGIN_TTL_MS;

          if (!dto.password) {
            let hint: string | null = null;
            try {
              const pwdInfo = await client.invoke(new Api.account.GetPassword());
              hint = pwdInfo.hint ?? null;
            } catch {
              hint = null;
            }
            return {
              requires_password: true,
              password_hint: hint,
              account: null,
            };
          }
        } else {
          throw new BadRequestException(this.extractMtprotoError(err));
        }
      }
    }

    if (pending.awaitingPassword) {
      if (!dto.password) {
        throw new BadRequestException(
          'Your Telegram account has Two-Step Verification (2FA) enabled. Enter your 2FA password.',
        );
      }

      try {
        const pwdInfo = await client.invoke(new Api.account.GetPassword());
        const srpCheck = await password.computeCheck(pwdInfo, dto.password);
        await client.invoke(new Api.auth.CheckPassword({ password: srpCheck }));
      } catch (err: unknown) {
        throw new BadRequestException(this.extractMtprotoError(err));
      }
    }

    try {
      const me = await client.getMe();
      const userObj = me instanceof Api.User ? me : null;
      const telegramUserId = userObj?.id ? userObj.id.toString() : null;
      const username = userObj?.username ? `@${userObj.username.replace(/^@/, '')}` : null;
      const displayName =
        [userObj?.firstName, userObj?.lastName]
          .filter((p): p is string => Boolean(p?.trim()))
          .join(' ')
          .trim() ||
        username ||
        pending.phoneNumber;

      const rawSavedSession = client.session.save();
      const sessionString = typeof rawSavedSession === 'string' ? rawSavedSession : '';
      if (!sessionString) {
        throw new BadRequestException('Failed to export Telegram session key.');
      }

      let existing = telegramUserId
        ? await this.accountRepository.findOne({
            where: { telegram_user_id: telegramUserId },
          })
        : null;

      if (!existing) {
        existing = await this.accountRepository.findOne({
          where: { phone_number: pending.phoneNumber },
        });
      }

      if (existing) {
        existing.label = pending.label || displayName || existing.label;
        existing.phone_number = pending.phoneNumber;
        existing.api_id = pending.apiId;
        existing.api_hash_encrypted = encryptSecret(pending.apiHash);
        existing.session_encrypted = encryptSecret(sessionString);
        existing.telegram_user_id = telegramUserId;
        existing.username = username;
        existing.display_name = displayName;
        existing.is_active = true;
      } else {
        existing = this.accountRepository.create({
          label: pending.label || displayName,
          phone_number: pending.phoneNumber,
          api_id: pending.apiId,
          api_hash_encrypted: encryptSecret(pending.apiHash),
          session_encrypted: encryptSecret(sessionString),
          telegram_user_id: telegramUserId,
          username,
          display_name: displayName,
          is_active: true,
        });
      }

      const saved = await this.accountRepository.save(existing);

      const oldClient = this.activeClients.get(saved.id);
      if (oldClient && oldClient !== client) {
        await oldClient.disconnect().catch(() => {});
      }

      this.pendingLogins.delete(dto.auth_id);
      this.registerLiveClient(saved, client);
      void this.syncDialogs(saved.id);

      return {
        requires_password: false,
        password_hint: null,
        account: this.toAccountResponse(saved),
      };
    } catch (err: unknown) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(this.extractMtprotoError(err));
    }
  }

  async removeAccount(accountId: number): Promise<{ success: true }> {
    const existing = await this.accountRepository.findOne({ where: { id: accountId } });
    if (!existing) {
      throw new NotFoundException(`Personal Telegram account #${accountId} not found.`);
    }

    const active = this.activeClients.get(accountId);
    this.activeClients.delete(accountId);
    if (active) {
      try {
        await active.invoke(new Api.auth.LogOut());
      } catch {
        // Ignore logout errors if token already revoked
      }
      await active.disconnect().catch(() => {});
    }

    await this.accountRepository.remove(existing);
    return { success: true };
  }

  async listConversations(personalAccountId: number): Promise<{
    setting_id: null;
    personal_account_id: number;
    bot_username: string | null;
    channel_title: string | null;
    conversations: TelegramChatConversationItem[];
    telegram_error: string | null;
  }> {
    const account = await this.accountRepository.findOne({
      where: { id: personalAccountId },
    });
    if (!account) {
      throw new NotFoundException(`Personal Telegram account #${personalAccountId} not found.`);
    }

    const telegramError = await this.syncDialogs(account.id);

    const rows = await this.conversationRepository.find({
      where: { personal_account_id: account.id },
      order: { last_message_at: 'DESC', id: 'DESC' },
      take: 100,
    });

    return {
      setting_id: null,
      personal_account_id: account.id,
      bot_username: account.username ?? account.display_name,
      channel_title: account.display_name,
      conversations: rows.map((r) => this.toConversationItem(r)),
      telegram_error: telegramError,
    };
  }

  async syncDialogs(accountId: number): Promise<string | null> {
    const inFlight = this.syncLocks.get(accountId);
    if (inFlight) return inFlight;

    const task = this.performSyncDialogs(accountId).finally(() => {
      this.syncLocks.delete(accountId);
    });
    this.syncLocks.set(accountId, task);
    return task;
  }

  async syncConversationHistory(conversation: TelegramChatConversation): Promise<string | null> {
    if (!conversation.personal_account_id) return null;

    try {
      const account = await this.accountRepository.findOne({
        where: { id: conversation.personal_account_id },
      });
      if (!account) return 'Personal Telegram account not found.';

      const client = await this.ensureConnectedClient(account);
      const peerId = await this.resolvePeerTarget(client, conversation);
      const history = await client.getMessages(peerId, { limit: 40 });

      // Oldest first
      const chronological = [...history].reverse();
      for (const item of chronological) {
        if (!(item instanceof Api.Message)) continue;
        await this.upsertMtprotoMessage(account, conversation, item, false);
      }

      return null;
    } catch (err: unknown) {
      return this.extractMtprotoError(err);
    }
  }

  async sendPersonalMessage(
    conversation: TelegramChatConversation,
    text: string,
  ): Promise<{ message: TelegramChatMessageItem }> {
    if (!conversation.personal_account_id) {
      throw new BadRequestException('Conversation is not linked to a personal Telegram account.');
    }

    const account = await this.accountRepository.findOne({
      where: { id: conversation.personal_account_id },
    });
    if (!account) {
      throw new NotFoundException('Personal Telegram account not found.');
    }

    let client: TelegramClient;
    try {
      client = await this.ensureConnectedClient(account);
    } catch (err: unknown) {
      throw new BadRequestException(this.extractMtprotoError(err));
    }

    const trimmed = text.trim();
    let sent: Api.Message;
    try {
      const peerId = await this.resolvePeerTarget(client, conversation);
      sent = await client.sendMessage(peerId, { message: trimmed });
    } catch (err: unknown) {
      throw new BadRequestException(this.extractMtprotoError(err));
    }

    const sentDate = sent.date ? new Date(sent.date * 1000) : new Date();
    const senderLabel = account.display_name || account.username || account.label;

    let savedMsg = sent.id
      ? await this.messageRepository.findOne({
          where: {
            conversation_id: conversation.id,
            telegram_message_id: sent.id,
          },
        })
      : null;

    if (!savedMsg) {
      savedMsg = await this.messageRepository.save(
        this.messageRepository.create({
          conversation_id: conversation.id,
          telegram_message_id: sent.id ?? null,
          text: trimmed,
          sender_id: account.telegram_user_id,
          sender_name: senderLabel,
          is_from_bot: true,
          media_type: null,
          media_file_id: null,
          media_file_name: null,
          created_at: sentDate,
        }),
      );
    }

    conversation.snippet = trimmed;
    conversation.last_message_at = sentDate;
    conversation.unread_count = 0;
    await this.conversationRepository.save(conversation);

    const msgItem = this.toMessageItem(savedMsg);
    this.gateway.emitPersonalChatMessage(account.id, conversation.id, {
      setting_id: null,
      personal_account_id: account.id,
      conversation_id: conversation.id,
      chat_id: conversation.chat_id,
      conversation: this.toConversationItem(conversation),
      message: msgItem,
    });

    return { message: msgItem };
  }

  async downloadMessageMedia(
    conversation: TelegramChatConversation,
    msg: TelegramChatMessage,
  ): Promise<{
    data_url: string;
    mime_type: string;
    file_name: string | null;
  }> {
    if (!conversation.personal_account_id || !msg.telegram_message_id) {
      throw new NotFoundException('Personal Telegram media reference not found.');
    }

    const account = await this.accountRepository.findOne({
      where: { id: conversation.personal_account_id },
    });
    if (!account) {
      throw new NotFoundException('Personal Telegram account not found.');
    }

    const client = await this.ensureConnectedClient(account);
    const peerId = await this.resolvePeerTarget(client, conversation);
    const fetched = await client.getMessages(peerId, { ids: msg.telegram_message_id });
    const rawMsg = Array.isArray(fetched) ? fetched[0] : fetched;

    if (!rawMsg || !(rawMsg instanceof Api.Message) || !rawMsg.media) {
      throw new NotFoundException('Telegram media attachment is no longer available.');
    }

    const downloaded = await client.downloadMedia(rawMsg, {});
    if (!downloaded || typeof downloaded === 'string') {
      throw new BadRequestException('Unable to download personal Telegram media buffer.');
    }

    if (downloaded.byteLength > MAX_MEDIA_PREVIEW_BYTES) {
      throw new BadRequestException('Attachment exceeds the 10 MB inline preview limit.');
    }

    const mimeType = this.inferMtprotoMimeType(rawMsg, msg.media_type);
    return {
      data_url: `data:${mimeType};base64,${downloaded.toString('base64')}`,
      mime_type: mimeType,
      file_name: msg.media_file_name,
    };
  }

  private async warmSavedAccounts(): Promise<void> {
    try {
      const activeAccounts = await this.accountRepository.find({
        where: { is_active: true },
      });
      for (const account of activeAccounts) {
        this.ensureConnectedClient(account).catch((err: unknown) => {
          this.logger.warn(
            `Deferred personal Telegram connect for #${account.id}: ${this.extractMtprotoError(err)}`,
          );
        });
      }
    } catch {
      // Ignore startup warm errors if table isn't ready yet
    }
  }

  private async ensureConnectedClient(account: TelegramPersonalAccount): Promise<TelegramClient> {
    const existing = this.activeClients.get(account.id);
    if (existing?.connected) {
      return existing;
    }

    const existingLock = this.clientConnectLocks.get(account.id);
    if (existingLock) {
      return existingLock;
    }

    const connectTask = (async () => {
      const apiHash = decryptSecret(account.api_hash_encrypted);
      const sessionString = decryptSecret(account.session_encrypted);
      const client = this.clientFactory(sessionString, account.api_id, apiHash);

      await client.connect();
      const authorized = await client.checkAuthorization();
      if (!authorized) {
        await client.disconnect().catch(() => {});
        throw new BadRequestException(
          `Personal Telegram session for ${account.display_name || account.phone_number} is no longer authorized. Please reconnect it.`,
        );
      }

      this.registerLiveClient(account, client);
      return client;
    })().finally(() => {
      this.clientConnectLocks.delete(account.id);
    });

    this.clientConnectLocks.set(account.id, connectTask);
    return connectTask;
  }

  private registerLiveClient(account: TelegramPersonalAccount, client: TelegramClient): void {
    this.activeClients.set(account.id, client);

    client.addEventHandler((event: NewMessageEvent) => {
      void this.handleRealtimeEvent(account.id, event);
    }, new NewMessage({}));
  }

  private async handleRealtimeEvent(accountId: number, event: NewMessageEvent): Promise<void> {
    try {
      const rawMsg = event.message;
      if (!(rawMsg instanceof Api.Message)) return;
      if (!event.isPrivate) return;

      const account = await this.accountRepository.findOne({ where: { id: accountId } });
      if (!account || !account.is_active) return;

      const sender = await rawMsg.getChat();
      if (!(sender instanceof Api.User) || sender.bot || sender.self || sender.deleted) {
        return;
      }

      const chatIdStr = sender.id.toString();
      const threadKey = `mtproto:${account.id}:${chatIdStr}`;
      const customerName = this.formatApiUserName(sender);
      const customerUsername = sender.username ? `@${sender.username.replace(/^@/, '')}` : null;
      const msgDate = rawMsg.date ? new Date(rawMsg.date * 1000) : new Date();
      const extracted = this.extractMtprotoContent(rawMsg);
      if (!extracted.text && !extracted.mediaType) return;

      const isOutgoing = Boolean(rawMsg.out);

      let conversation = await this.conversationRepository.findOne({
        where: {
          personal_account_id: account.id,
          thread_key: threadKey,
        },
      });

      if (!conversation) {
        conversation = await this.conversationRepository.save(
          this.conversationRepository.create({
            telegram_setting_id: null,
            personal_account_id: account.id,
            thread_key: threadKey,
            chat_id: chatIdStr,
            chat_type: 'personal',
            customer_name: customerName,
            customer_username: customerUsername,
            business_connection_id: null,
            snippet: extracted.snippet,
            unread_count: isOutgoing ? 0 : 1,
            last_message_at: msgDate,
          }),
        );
      } else {
        conversation.customer_name = customerName || conversation.customer_name;
        conversation.customer_username = customerUsername ?? conversation.customer_username;
        conversation.snippet = extracted.snippet;
        if (msgDate >= conversation.last_message_at) {
          conversation.last_message_at = msgDate;
        }
        if (!isOutgoing) {
          conversation.unread_count += 1;
        }
        conversation = await this.conversationRepository.save(conversation);
      }

      const savedMsg = await this.upsertMtprotoMessage(account, conversation, rawMsg, true);
      if (savedMsg) {
        this.gateway.emitPersonalChatMessage(account.id, conversation.id, {
          setting_id: null,
          personal_account_id: account.id,
          conversation_id: conversation.id,
          chat_id: conversation.chat_id,
          conversation: this.toConversationItem(conversation),
          message: this.toMessageItem(savedMsg),
        });
      }
    } catch (err: unknown) {
      this.logger.debug(`Personal MTProto event warning: ${this.extractMtprotoError(err)}`);
    }
  }

  private async performSyncDialogs(accountId: number): Promise<string | null> {
    const account = await this.accountRepository.findOne({ where: { id: accountId } });
    if (!account) return 'Personal Telegram account not found.';

    try {
      const client = await this.ensureConnectedClient(account);
      const dialogs = await client.getDialogs({ limit: 35 });

      for (const dialog of dialogs) {
        if (!dialog.isUser) continue;
        const entity = dialog.entity;
        if (!(entity instanceof Api.User) || entity.bot || entity.self || entity.deleted) {
          continue;
        }

        const chatIdStr = entity.id.toString();
        const threadKey = `mtproto:${account.id}:${chatIdStr}`;
        const customerName = this.formatApiUserName(entity) || dialog.title || dialog.name || chatIdStr;
        const customerUsername = entity.username ? `@${entity.username.replace(/^@/, '')}` : null;
        const lastMsg = dialog.message instanceof Api.Message ? dialog.message : undefined;
        const extracted = lastMsg
          ? this.extractMtprotoContent(lastMsg)
          : { text: '', snippet: '', mediaType: null, mediaFileName: null };
        const msgDate = dialog.date ? new Date(dialog.date * 1000) : new Date();

        let conversation = await this.conversationRepository.findOne({
          where: {
            personal_account_id: account.id,
            thread_key: threadKey,
          },
        });

        if (!conversation) {
          conversation = await this.conversationRepository.save(
            this.conversationRepository.create({
              telegram_setting_id: null,
              personal_account_id: account.id,
              thread_key: threadKey,
              chat_id: chatIdStr,
              chat_type: 'personal',
              customer_name: customerName,
              customer_username: customerUsername,
              business_connection_id: null,
              snippet: extracted.snippet,
              unread_count: dialog.unreadCount ?? 0,
              last_message_at: msgDate,
            }),
          );
        } else {
          conversation.customer_name = customerName || conversation.customer_name;
          conversation.customer_username = customerUsername ?? conversation.customer_username;
          if (extracted.snippet) {
            conversation.snippet = extracted.snippet;
          }
          if (msgDate >= conversation.last_message_at) {
            conversation.last_message_at = msgDate;
          }
          conversation.unread_count = dialog.unreadCount ?? conversation.unread_count;
          conversation = await this.conversationRepository.save(conversation);
        }

        if (lastMsg) {
          await this.upsertMtprotoMessage(account, conversation, lastMsg, false);
        }
      }

      return null;
    } catch (err: unknown) {
      return this.extractMtprotoError(err);
    }
  }

  private async upsertMtprotoMessage(
    account: TelegramPersonalAccount,
    conversation: TelegramChatConversation,
    rawMsg: Api.Message,
    skipIfExists: boolean,
  ): Promise<TelegramChatMessage | null> {
    const extracted = this.extractMtprotoContent(rawMsg);
    if (!extracted.text && !extracted.mediaType) {
      return null;
    }

    const existing = await this.messageRepository.findOne({
      where: {
        conversation_id: conversation.id,
        telegram_message_id: rawMsg.id,
      },
    });

    if (existing) {
      return skipIfExists ? null : existing;
    }

    const isOutgoing = Boolean(rawMsg.out);
    const msgDate = rawMsg.date ? new Date(rawMsg.date * 1000) : new Date();
    const senderName = isOutgoing
      ? account.display_name || account.username || account.label
      : conversation.customer_name;

    return this.messageRepository.save(
      this.messageRepository.create({
        conversation_id: conversation.id,
        telegram_message_id: rawMsg.id,
        text: extracted.text,
        sender_id: isOutgoing ? account.telegram_user_id : conversation.chat_id,
        sender_name: senderName,
        is_from_bot: isOutgoing,
        media_type: extracted.mediaType,
        media_file_id: extracted.mediaType ? `mtproto:${rawMsg.id}` : null,
        media_file_name: extracted.mediaFileName,
        created_at: msgDate,
      }),
    );
  }

  private extractMtprotoContent(msg: Api.Message): {
    text: string;
    snippet: string;
    mediaType: TelegramChatMediaType | null;
    mediaFileName: string | null;
  } {
    const rawText = (msg.message ?? '').trim();

    if (msg.media instanceof Api.MessageMediaPhoto) {
      return {
        text: rawText,
        snippet: rawText || '[Photo]',
        mediaType: 'photo',
        mediaFileName: 'photo.jpg',
      };
    }

    if (msg.media instanceof Api.MessageMediaDocument && msg.media.document instanceof Api.Document) {
      const doc = msg.media.document;
      const mime = (doc.mimeType || '').toLowerCase();
      let fileName: string | null = null;
      let isSticker = false;
      let isVoice = false;

      for (const attr of doc.attributes) {
        if (attr instanceof Api.DocumentAttributeFilename) {
          fileName = attr.fileName;
        } else if (attr instanceof Api.DocumentAttributeSticker) {
          isSticker = true;
        } else if (attr instanceof Api.DocumentAttributeAudio && attr.voice) {
          isVoice = true;
        }
      }

      if (isSticker || mime === 'image/webp') {
        return {
          text: rawText,
          snippet: rawText || '[Sticker]',
          mediaType: 'sticker',
          mediaFileName: fileName ?? 'sticker.webp',
        };
      }
      if (isVoice) {
        return {
          text: rawText || '[Voice message]',
          snippet: rawText || '[Voice message]',
          mediaType: 'voice',
          mediaFileName: fileName ?? 'voice.ogg',
        };
      }
      if (mime.startsWith('video/')) {
        return {
          text: rawText,
          snippet: rawText || `[Video${fileName ? `: ${fileName}` : ''}]`,
          mediaType: 'video',
          mediaFileName: fileName ?? 'video.mp4',
        };
      }
      if (mime.startsWith('audio/')) {
        return {
          text: rawText,
          snippet: rawText || `[Audio${fileName ? `: ${fileName}` : ''}]`,
          mediaType: 'audio',
          mediaFileName: fileName ?? 'audio.mp3',
        };
      }

      return {
        text: rawText,
        snippet: rawText || `[Document${fileName ? `: ${fileName}` : ''}]`,
        mediaType: 'document',
        mediaFileName: fileName ?? 'document',
      };
    }

    return {
      text: rawText,
      snippet: rawText,
      mediaType: null,
      mediaFileName: null,
    };
  }

  private inferMtprotoMimeType(
    rawMsg: Api.Message,
    mediaType: TelegramChatMediaType | null,
  ): string {
    if (rawMsg.media instanceof Api.MessageMediaPhoto) {
      return 'image/jpeg';
    }
    if (
      rawMsg.media instanceof Api.MessageMediaDocument &&
      rawMsg.media.document instanceof Api.Document &&
      rawMsg.media.document.mimeType
    ) {
      return rawMsg.media.document.mimeType;
    }
    if (mediaType === 'photo') return 'image/jpeg';
    if (mediaType === 'sticker') return 'image/webp';
    return 'application/octet-stream';
  }

  private async resolvePeerTarget(
    client: TelegramClient,
    conversation: TelegramChatConversation,
  ): Promise<string | number> {
    const primary = this.parsePeerEntity(conversation.chat_id);
    if (typeof primary === 'string' || typeof client.getInputEntity !== 'function') {
      return primary;
    }

    try {
      await client.getInputEntity(primary);
      return primary;
    } catch {
      if (conversation.customer_username) {
        return conversation.customer_username.replace(/^@/, '');
      }
      await client.getDialogs({ limit: 35 }).catch(() => {});
      return primary;
    }
  }

  private parsePeerEntity(chatId: string): string | number {
    const trimmed = chatId.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const asNum = Number(trimmed);
      if (Number.isSafeInteger(asNum)) {
        return asNum;
      }
    }
    return trimmed;
  }

  private formatApiUserName(user: Api.User): string {
    const full = [user.firstName, user.lastName]
      .filter((p): p is string => Boolean(p?.trim()))
      .join(' ')
      .trim();
    if (full) return full;
    if (user.username) return `@${user.username.replace(/^@/, '')}`;
    if (user.phone) return `+${user.phone}`;
    return user.id.toString();
  }

  private normalizePhone(phone: string): string {
    const cleaned = phone.replace(/[\s()-]/g, '').trim();
    return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
  }

  private maskPhone(phone: string): string {
    const trimmed = phone.trim();
    if (trimmed.length <= 6) return trimmed;
    return `${trimmed.slice(0, 4)}••••${trimmed.slice(-3)}`;
  }

  private isSessionPasswordNeeded(err: unknown): boolean {
    const e = err as { errorMessage?: string; message?: string };
    return (
      e?.errorMessage === 'SESSION_PASSWORD_NEEDED' ||
      Boolean(e?.message?.includes('SESSION_PASSWORD_NEEDED'))
    );
  }

  private extractMtprotoError(err: unknown): string {
    const e = err as { errorMessage?: string; message?: string };
    const code = e?.errorMessage || e?.message || 'Telegram personal account request failed.';
    if (code.includes('PHONE_NUMBER_INVALID')) {
      return 'Invalid phone number format. Include country code (e.g. +85512345678).';
    }
    if (code.includes('API_ID_INVALID')) {
      return 'Invalid API ID or API Hash. Check your credentials from https://my.telegram.org.';
    }
    if (code.includes('PHONE_CODE_INVALID')) {
      return 'Invalid verification code. Please check the 5-digit code from Telegram.';
    }
    if (code.includes('PHONE_CODE_EXPIRED')) {
      return 'Verification code expired. Please request a new login code.';
    }
    if (code.includes('PASSWORD_HASH_INVALID')) {
      return 'Incorrect Two-Step Verification (2FA) password.';
    }
    return code;
  }

  private cleanupExpiredLogins(): void {
    const now = Date.now();
    for (const [key, item] of this.pendingLogins.entries()) {
      if (item.expiresAt <= now) {
        this.pendingLogins.delete(key);
        void item.client.disconnect().catch(() => {});
      }
    }
  }

  private toAccountResponse(entity: TelegramPersonalAccount): TelegramPersonalAccountResponse {
    const activeClient = this.activeClients.get(entity.id);
    return {
      id: entity.id,
      label: entity.label,
      phone_number_masked: this.maskPhone(entity.phone_number),
      telegram_user_id: entity.telegram_user_id,
      username: entity.username,
      display_name: entity.display_name,
      is_active: entity.is_active,
      is_connected: Boolean(activeClient?.connected),
      created_at: entity.created_at,
    };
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
}
