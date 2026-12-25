import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type SendFacebookChatMessageDto,
  sendFacebookChatMessageSchema,
} from './facebook.dto.js';
import {
  type FacebookChatConversationItem,
  type FacebookChatMessageItem,
  FacebookChatService,
} from './facebook-chat.service.js';

@Controller('posts/facebook/chat')
@UseGuards(JwtAuthGuard)
export class FacebookChatController {
  constructor(private readonly chatService: FacebookChatService) {}

  @Get('conversations')
  async listConversations(@Query('setting_id') rawSettingId?: string): Promise<{
    setting_id: number;
    page_id: string;
    page_name: string | null;
    conversations: FacebookChatConversationItem[];
    facebook_error: string | null;
  }> {
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    return this.chatService.listConversations(
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
    );
  }

  @Get('conversations/:conversationId/messages')
  async getMessages(
    @Param('conversationId') conversationId: string,
    @Query('setting_id') rawSettingId?: string,
  ): Promise<{
    conversation_id: string;
    setting_id: number;
    page_id: string;
    customer_id: string | null;
    customer_name: string;
    messages: FacebookChatMessageItem[];
    facebook_error: string | null;
  }> {
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    return this.chatService.getMessages(
      conversationId,
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
    );
  }

  @Post('conversations/:conversationId/send')
  async sendMessage(
    @Param('conversationId') conversationId: string,
    @Body({ schema: sendFacebookChatMessageSchema }) body: SendFacebookChatMessageDto,
  ): Promise<{ message: FacebookChatMessageItem }> {
    return this.chatService.sendMessage(conversationId, body);
  }
}
