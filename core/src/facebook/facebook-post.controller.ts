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
import { type CreateFacebookPostDto, createFacebookPostSchema } from './facebook.dto.js';
import { type FacebookPostResponse, FacebookPostService } from './facebook-post.service.js';

@Controller('posts/facebook')
@UseGuards(JwtAuthGuard)
export class FacebookPostController {
  constructor(private readonly facebookPostService: FacebookPostService) {}

  @Get()
  async findAll(): Promise<{ posts: FacebookPostResponse[] }> {
    const posts = await this.facebookPostService.findAll();
    return { posts };
  }

  @Post()
  async publish(
    @Body({ schema: createFacebookPostSchema }) body: CreateFacebookPostDto,
  ): Promise<{ post: FacebookPostResponse }> {
    const post = await this.facebookPostService.publish(body);
    return { post };
  }

  @Post(':id/retry')
  async retry(@Param('id', ParseIntPipe) id: number): Promise<{ post: FacebookPostResponse }> {
    const post = await this.facebookPostService.retry(id);
    return { post };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.facebookPostService.remove(id);
  }
}
