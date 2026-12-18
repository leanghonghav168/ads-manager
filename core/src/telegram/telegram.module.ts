import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../product/product.entity.js';
import { TelegramPostController } from './telegram-post.controller.js';
import { TelegramPost } from './telegram-post.entity.js';
import { TelegramPostService } from './telegram-post.service.js';
import { TelegramController } from './telegram.controller.js';
import { TelegramSetting } from './telegram-setting.entity.js';
import { TelegramService } from './telegram.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([TelegramSetting, TelegramPost, Product])],
  controllers: [TelegramController, TelegramPostController],
  providers: [TelegramService, TelegramPostService],
  exports: [TelegramService, TelegramPostService],
})
export class TelegramModule {}
