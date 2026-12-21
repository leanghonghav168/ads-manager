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
import {
  type CreateFacebookPostDto,
  createFacebookPostSchema,
  type ReplyFacebookCommentDto,
  replyFacebookCommentSchema,
} from './facebook.dto.js';
import {
  type FacebookCommentReply,
  type FacebookPostDetailResponse,
  type FacebookPostEngagementResult,
  type FacebookPostResponse,
  FacebookPostService,
} from './facebook-post.service.js';

@Controller('posts/facebook')
@UseGuards(JwtAuthGuard)
export class FacebookPostController {
  constructor(private readonly facebookPostService: FacebookPostService) {}

  @Get()
  async findAll(): Promise<{ posts: FacebookPostResponse[] }> {
    const posts = await this.facebookPostService.findAll();
    return { posts };
  }

  @Post('sync-page')
  async syncFromPage(
    @Body() body?: { facebook_setting_id?: number },
  ): Promise<{ synced: number; imported: number; posts: FacebookPostResponse[] }> {
    return this.facebookPostService.syncFromPage(body?.facebook_setting_id);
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

  @Get(':id/engagement')
  async getEngagement(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<FacebookPostEngagementResult> {
    return this.facebookPostService.getEngagement(id);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ post: FacebookPostDetailResponse }> {
    const post = await this.facebookPostService.findById(id);
    return { post };
  }

  @Post(':id/comments')
  async commentOnPost(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: replyFacebookCommentSchema }) body: ReplyFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostResponse }> {
    return this.facebookPostService.commentOnPost(id, body);
  }

  @Post(':id/comments/:commentId/reply')
  async replyToComment(
    @Param('id', ParseIntPipe) id: number,
    @Param('commentId') commentId: string,
    @Body({ schema: replyFacebookCommentSchema }) body: ReplyFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostResponse }> {
    return this.facebookPostService.replyToComment(id, commentId, body);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.facebookPostService.remove(id);
  }
}
