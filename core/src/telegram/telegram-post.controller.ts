import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { type CreateTelegramPostDto, createTelegramPostSchema } from './telegram.dto.js';
import {
  type TelegramPostDetailResponse,
  type TelegramPostResponse,
  TelegramPostService,
} from './telegram-post.service.js';

@Controller('posts/telegram')
@UseGuards(JwtAuthGuard)
export class TelegramPostController {
  constructor(private readonly telegramPostService: TelegramPostService) {}

  @Get()
  async findAll(): Promise<{ posts: TelegramPostResponse[] }> {
    const posts = await this.telegramPostService.findAll();
    return { posts };
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ post: TelegramPostDetailResponse }> {
    const post = await this.telegramPostService.findById(id);
    return { post };
  }

  @Post()
  async publish(
    @Body({ schema: createTelegramPostSchema }) body: CreateTelegramPostDto,
  ): Promise<{ post: TelegramPostResponse }> {
    const post = await this.telegramPostService.publish(body);
    return { post };
  }

  @Post(':id/retry')
  async retry(@Param('id', ParseIntPipe) id: number): Promise<{ post: TelegramPostResponse }> {
    const post = await this.telegramPostService.retry(id);
    return { post };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.telegramPostService.remove(id);
  }
}
