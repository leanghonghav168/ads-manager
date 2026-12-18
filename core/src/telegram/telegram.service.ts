import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { decryptSecret, encryptSecret, maskSecret } from '../common/utils/secret-crypto.util.js';
import { callTelegramApi } from './telegram-api.util.js';
import type {
  CreateTelegramSettingDto,
  UpdateTelegramSettingDto,
} from './telegram.dto.js';
import {
  TelegramSetting,
  type TelegramParseMode,
  type TelegramTestStatus,
} from './telegram-setting.entity.js';

export interface TelegramSettingResponse {
  id: number;
  name: string;
  bot_token_masked: string;
  has_token: boolean;
  channel_id: string;
  channel_title: string | null;
  bot_username: string | null;
  parse_mode: TelegramParseMode;
  default_footer: string | null;
  is_active: boolean;
  is_default: boolean;
  last_tested_at: Date | null;
  last_test_status: TelegramTestStatus | null;
  last_test_error: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TelegramVerificationResult {
  ok: true;
  bot_username: string;
  bot_name: string;
  channel_id: string;
  channel_title: string | null;
  channel_type: string;
}

interface TelegramGetMeResult {
  id: number;
  is_bot: boolean;
  first_name: string;
  username: string;
}

interface TelegramGetChatResult {
  id: number;
  type: string;
  title?: string;
  username?: string;
}

interface TelegramSendMessageResult {
  message_id: number;
}

@Injectable()
export class TelegramService {
  constructor(
    @InjectRepository(TelegramSetting)
    private readonly telegramRepository: Repository<TelegramSetting>,
  ) {}

  async findAll(): Promise<TelegramSettingResponse[]> {
    const rows = await this.telegramRepository.find({
      order: { is_default: 'DESC', id: 'ASC' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findById(id: number): Promise<TelegramSettingResponse | null> {
    const row = await this.telegramRepository.findOne({ where: { id } });
    return row ? this.toResponse(row) : null;
  }

  async getDecryptedConfig(id?: number): Promise<{ setting: TelegramSetting; botToken: string }> {
    const row =
      id !== undefined
        ? await this.telegramRepository.findOne({ where: { id } })
        : ((await this.telegramRepository.findOne({
            where: { is_active: true, is_default: true },
          })) ??
          (await this.telegramRepository.findOne({
            where: { is_active: true },
            order: { id: 'ASC' },
          })));

    if (!row) {
      throw new NotFoundException('No active Telegram bot configuration found.');
    }

    return {
      setting: row,
      botToken: decryptSecret(row.bot_token_encrypted),
    };
  }

  async create(dto: CreateTelegramSettingDto): Promise<TelegramSettingResponse> {
    const name = dto.name.trim();
    await this.ensureUniqueName(name);

    const existingCount = await this.telegramRepository.count();
    const shouldBeDefault = dto.is_default || existingCount === 0;
    if (shouldBeDefault) {
      await this.clearDefaultFlag();
    }

    const entity = this.telegramRepository.create({
      name,
      bot_token_encrypted: encryptSecret(dto.bot_token.trim()),
      channel_id: dto.channel_id.trim(),
      channel_title: null,
      bot_username: null,
      parse_mode: dto.parse_mode ?? 'HTML',
      default_footer: dto.default_footer?.trim() || null,
      is_active: dto.is_active ?? true,
      is_default: shouldBeDefault,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
    });

    const saved = await this.telegramRepository.save(entity);
    return this.toResponse(saved);
  }

  async update(id: number, dto: UpdateTelegramSettingDto): Promise<TelegramSettingResponse> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    if (dto.name !== undefined) {
      const nextName = dto.name.trim();
      await this.ensureUniqueName(nextName, id);
      existing.name = nextName;
    }

    let credentialsChanged = false;
    const nextToken = dto.bot_token?.trim();
    if (nextToken) {
      existing.bot_token_encrypted = encryptSecret(nextToken);
      credentialsChanged = true;
    }

    if (dto.channel_id !== undefined && dto.channel_id.trim() !== existing.channel_id) {
      existing.channel_id = dto.channel_id.trim();
      credentialsChanged = true;
    }

    if (credentialsChanged) {
      existing.bot_username = null;
      existing.channel_title = null;
      existing.last_test_status = null;
      existing.last_test_error = null;
      existing.last_tested_at = null;
    }

    if (dto.parse_mode !== undefined) {
      existing.parse_mode = dto.parse_mode;
    }

    if (dto.default_footer !== undefined) {
      existing.default_footer = dto.default_footer ? dto.default_footer.trim() : null;
    }

    if (dto.is_active !== undefined) {
      existing.is_active = dto.is_active;
    }

    if (dto.is_default === true) {
      await this.clearDefaultFlag(id);
      existing.is_default = true;
    } else if (dto.is_default === false) {
      existing.is_default = false;
    }

    const saved = await this.telegramRepository.save(existing);
    return this.toResponse(saved);
  }

  async toggleActive(id: number): Promise<TelegramSettingResponse> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    existing.is_active = !existing.is_active;
    const saved = await this.telegramRepository.save(existing);
    return this.toResponse(saved);
  }

  async setDefault(id: number): Promise<TelegramSettingResponse> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    await this.clearDefaultFlag(id);
    existing.is_default = true;
    const saved = await this.telegramRepository.save(existing);
    return this.toResponse(saved);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    await this.telegramRepository.remove(existing);
    return { success: true };
  }

  async verifyCredentials(botToken: string, channelId: string): Promise<TelegramVerificationResult> {
    const token = botToken.trim();
    const targetChannel = channelId.trim();

    const me = await callTelegramApi<TelegramGetMeResult>(token, 'getMe');
    const chat = await callTelegramApi<TelegramGetChatResult>(
      token,
      `getChat?chat_id=${encodeURIComponent(targetChannel)}`,
    );

    return {
      ok: true,
      bot_username: me.username.startsWith('@') ? me.username : `@${me.username}`,
      bot_name: me.first_name,
      channel_id: targetChannel,
      channel_title: chat.title ?? (chat.username ? `@${chat.username}` : null),
      channel_type: chat.type,
    };
  }

  async testSavedConnection(
    id: number,
  ): Promise<{ setting: TelegramSettingResponse; verification: TelegramVerificationResult }> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    const botToken = decryptSecret(existing.bot_token_encrypted);

    try {
      const verification = await this.verifyCredentials(botToken, existing.channel_id);
      existing.bot_username = verification.bot_username;
      existing.channel_title = verification.channel_title;
      existing.last_tested_at = new Date();
      existing.last_test_status = 'connected';
      existing.last_test_error = null;

      const saved = await this.telegramRepository.save(existing);
      return {
        setting: this.toResponse(saved),
        verification,
      };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to connect to Telegram Bot API.';
      existing.last_tested_at = new Date();
      existing.last_test_status = 'failed';
      existing.last_test_error = message;
      await this.telegramRepository.save(existing);
      throw new BadRequestException(message);
    }
  }

  async sendTestMessage(
    id: number,
    message?: string,
  ): Promise<{ ok: true; message_id: number; setting: TelegramSettingResponse }> {
    const existing = await this.telegramRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }

    const botToken = decryptSecret(existing.bot_token_encrypted);
    const text =
      message?.trim() ||
      `✅ Ads Manager connected to ${existing.channel_title || existing.channel_id}.`;

    try {
      const sent = await callTelegramApi<TelegramSendMessageResult>(
        botToken,
        'sendMessage',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: existing.channel_id,
            text,
            parse_mode: existing.parse_mode,
          }),
        },
      );

      existing.last_tested_at = new Date();
      existing.last_test_status = 'connected';
      existing.last_test_error = null;
      const saved = await this.telegramRepository.save(existing);

      return {
        ok: true,
        message_id: sent.message_id,
        setting: this.toResponse(saved),
      };
    } catch (err: unknown) {
      const errMessage =
        err instanceof Error ? err.message : 'Failed to send test message to Telegram channel.';
      existing.last_tested_at = new Date();
      existing.last_test_status = 'failed';
      existing.last_test_error = errMessage;
      await this.telegramRepository.save(existing);
      throw new BadRequestException(errMessage);
    }
  }

  private toResponse(entity: TelegramSetting): TelegramSettingResponse {
    let masked = '••••••';
    try {
      masked = maskSecret(decryptSecret(entity.bot_token_encrypted));
    } catch {
      masked = '••••••';
    }

    return {
      id: entity.id,
      name: entity.name,
      bot_token_masked: masked,
      has_token: Boolean(entity.bot_token_encrypted),
      channel_id: entity.channel_id,
      channel_title: entity.channel_title,
      bot_username: entity.bot_username,
      parse_mode: entity.parse_mode,
      default_footer: entity.default_footer,
      is_active: entity.is_active,
      is_default: entity.is_default,
      last_tested_at: entity.last_tested_at,
      last_test_status: entity.last_test_status,
      last_test_error: entity.last_test_error,
      created_at: entity.created_at,
      updated_at: entity.updated_at,
    };
  }

  private async ensureUniqueName(name: string, excludeId?: number): Promise<void> {
    const qb = this.telegramRepository
      .createQueryBuilder('telegram_setting')
      .where('LOWER(telegram_setting.name) = LOWER(:name)', { name });

    if (excludeId !== undefined) {
      qb.andWhere('telegram_setting.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`Telegram setting "${duplicate.name}" already exists.`);
    }
  }

  private async clearDefaultFlag(excludeId?: number): Promise<void> {
    const qb = this.telegramRepository
      .createQueryBuilder()
      .update(TelegramSetting)
      .set({ is_default: false })
      .where('is_default = :isDefault', { isDefault: true });

    if (excludeId !== undefined) {
      qb.andWhere('id != :excludeId', { excludeId });
    }

    await qb.execute();
  }
}
