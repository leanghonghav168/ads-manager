import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderItem } from '../order/order-item.entity.js';
import { Product } from '../product/product.entity.js';
import { FacebookChatController } from './facebook-chat.controller.js';
import { FacebookChatService } from './facebook-chat.service.js';
import { FacebookLiveController } from './facebook-live.controller.js';
import { FacebookLiveGateway } from './facebook-live.gateway.js';
import { FacebookLiveService } from './facebook-live.service.js';
import { FacebookPostController } from './facebook-post.controller.js';
import { FacebookPost } from './facebook-post.entity.js';
import { FacebookPostService } from './facebook-post.service.js';
import { FacebookWebhookController } from './facebook-webhook.controller.js';
import { FacebookController } from './facebook.controller.js';
import { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([FacebookSetting, FacebookPost, Product, OrderItem])],
  controllers: [
    FacebookController,
    FacebookLiveController,
    FacebookChatController,
    FacebookPostController,
    FacebookWebhookController,
  ],
  providers: [
    FacebookService,
    FacebookPostService,
    FacebookLiveGateway,
    FacebookLiveService,
    FacebookChatService,
  ],
  exports: [FacebookService, FacebookPostService, FacebookLiveService, FacebookChatService],
})
export class FacebookModule {}
