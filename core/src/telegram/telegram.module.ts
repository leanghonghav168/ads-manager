import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../product/product.entity.js';
import { TelegramChatConversation } from './telegram-chat-conversation.entity.js';
import { TelegramChatMessage } from './telegram-chat-message.entity.js';
import { TelegramChatController } from './telegram-chat.controller.js';
import { TelegramChatGateway } from './telegram-chat.gateway.js';
import { TelegramChatService } from './telegram-chat.service.js';
import { TelegramPersonalAccount } from './telegram-personal-account.entity.js';
import { TelegramPersonalService } from './telegram-personal.service.js';
import { TelegramPostController } from './telegram-post.controller.js';
import { TelegramPost } from './telegram-post.entity.js';
import { TelegramPostService } from './telegram-post.service.js';
import { TelegramController } from './telegram.controller.js';
import { TelegramSetting } from './telegram-setting.entity.js';
import { TelegramService } from './telegram.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TelegramSetting,
      TelegramPost,
      TelegramPersonalAccount,
      TelegramChatConversation,
      TelegramChatMessage,
      Product,
    ]),
  ],
  controllers: [TelegramController, TelegramChatController, TelegramPostController],
  providers: [
    TelegramService,
    TelegramPostService,
    TelegramChatGateway,
    TelegramPersonalService,
    TelegramChatService,
  ],
  exports: [
    TelegramService,
    TelegramPostService,
    TelegramPersonalService,
    TelegramChatService,
  ],
})
export class TelegramModule {}
