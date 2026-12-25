import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { TelegramChatSourceType } from './telegram-chat-conversation.entity.js';
import {
  type TelegramChatConversationItem,
  type TelegramChatMessageItem,
  TelegramChatService,
} from './telegram-chat.service.js';
import {
  type SendPersonalTelegramCodeDto,
  type SendTelegramChatMessageDto,
  type VerifyPersonalTelegramCodeDto,
  sendPersonalTelegramCodeSchema,
  sendTelegramChatMessageSchema,
  verifyPersonalTelegramCodeSchema,
} from './telegram.dto.js';
import {
  type TelegramPersonalAccountResponse,
  TelegramPersonalService,
} from './telegram-personal.service.js';

@Controller('posts/telegram/chat')
@UseGuards(JwtAuthGuard)
export class TelegramChatController {
  constructor(
    private readonly chatService: TelegramChatService,
    private readonly personalService: TelegramPersonalService,
  ) {}

  @Get('personal/accounts')
  async listPersonalAccounts(): Promise<{
    accounts: TelegramPersonalAccountResponse[];
  }> {
    const accounts = await this.personalService.listAccounts();
    return { accounts };
  }

  @Post('personal/send-code')
  async sendPersonalLoginCode(
    @Body({ schema: sendPersonalTelegramCodeSchema }) body: SendPersonalTelegramCodeDto,
  ): Promise<{
    auth_id: string;
    phone_number: string;
    is_code_via_app: boolean;
  }> {
    return this.personalService.sendLoginCode(body);
  }

  @Post('personal/verify-code')
  async verifyPersonalLoginCode(
    @Body({ schema: verifyPersonalTelegramCodeSchema }) body: VerifyPersonalTelegramCodeDto,
  ): Promise<{
    requires_password: boolean;
    password_hint: string | null;
    account: TelegramPersonalAccountResponse | null;
  }> {
    return this.personalService.verifyLoginCode(body);
  }

  @Delete('personal/accounts/:accountId')
  async removePersonalAccount(
    @Param('accountId', ParseIntPipe) accountId: number,
  ): Promise<{ success: true }> {
    return this.personalService.removeAccount(accountId);
  }

  @Get('conversations')
  async listConversations(
    @Query('setting_id') rawSettingId?: string,
    @Query('personal_account_id') rawPersonalId?: string,
  ): Promise<{
    setting_id: number | null;
    personal_account_id: number | null;
    bot_username: string | null;
    channel_title: string | null;
    conversations: TelegramChatConversationItem[];
    telegram_error: string | null;
  }> {
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    const personalAccountId = rawPersonalId ? Number(rawPersonalId) : undefined;
    return this.chatService.listConversations(
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
      personalAccountId && Number.isInteger(personalAccountId) && personalAccountId > 0
        ? personalAccountId
        : undefined,
    );
  }

  @Get('conversations/:conversationId/messages')
  async getMessages(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @Query('setting_id') rawSettingId?: string,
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
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    return this.chatService.getMessages(
      conversationId,
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
    );
  }

  @Get('messages/:messageId/media')
  async getMessageMedia(
    @Param('messageId', ParseIntPipe) messageId: number,
  ): Promise<{
    data_url: string;
    mime_type: string;
    file_name: string | null;
  }> {
    return this.chatService.getMessageMedia(messageId);
  }

  @Post('conversations/:conversationId/send')
  async sendMessage(
    @Param('conversationId', ParseIntPipe) conversationId: number,
    @Body({ schema: sendTelegramChatMessageSchema }) body: SendTelegramChatMessageDto,
  ): Promise<{ message: TelegramChatMessageItem }> {
    return this.chatService.sendMessage(conversationId, body);
  }
}
