import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../product/product.entity.js';
import { FacebookPostController } from './facebook-post.controller.js';
import { FacebookPost } from './facebook-post.entity.js';
import { FacebookPostService } from './facebook-post.service.js';
import { FacebookController } from './facebook.controller.js';
import { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([FacebookSetting, FacebookPost, Product])],
  controllers: [FacebookController, FacebookPostController],
  providers: [FacebookService, FacebookPostService],
  exports: [FacebookService, FacebookPostService],
})
export class FacebookModule {}
