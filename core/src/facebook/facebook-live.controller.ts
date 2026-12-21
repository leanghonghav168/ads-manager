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
  type HideFacebookCommentDto,
  hideFacebookCommentSchema,
  type LiveFacebookCommentDto,
  liveFacebookCommentSchema,
} from './facebook.dto.js';
import {
  type FacebookLiveCommentsSnapshot,
  type FacebookLiveVideoItem,
  FacebookLiveService,
} from './facebook-live.service.js';
import type { FacebookCommentReply } from './facebook-post.service.js';

@Controller('posts/facebook/live')
@UseGuards(JwtAuthGuard)
export class FacebookLiveController {
  constructor(private readonly liveService: FacebookLiveService) {}

  @Get('webhook-config')
  getWebhookConfig(): { webhook_path: string; verify_token: string } {
    return this.liveService.getWebhookConfig();
  }

  @Get('videos')
  async listLiveVideos(@Query('setting_id') rawSettingId?: string): Promise<{
    setting_id: number;
    page_id: string;
    page_name: string | null;
    live_videos: FacebookLiveVideoItem[];
  }> {
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    return this.liveService.listLiveVideos(
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
    );
  }

  @Get(':liveVideoId/comments')
  async getLiveComments(
    @Param('liveVideoId') liveVideoId: string,
    @Query('setting_id') rawSettingId?: string,
  ): Promise<FacebookLiveCommentsSnapshot> {
    const settingId = rawSettingId ? Number(rawSettingId) : undefined;
    return this.liveService.getLiveVideoComments(
      liveVideoId,
      settingId && Number.isInteger(settingId) && settingId > 0 ? settingId : undefined,
    );
  }

  @Post(':liveVideoId/comment')
  async commentOnLive(
    @Param('liveVideoId') liveVideoId: string,
    @Body({ schema: liveFacebookCommentSchema }) body: LiveFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply }> {
    return this.liveService.commentOnLiveVideo(liveVideoId, body);
  }

  @Post('comments/:commentId/reply')
  async replyToComment(
    @Param('commentId') commentId: string,
    @Body({ schema: liveFacebookCommentSchema }) body: LiveFacebookCommentDto,
    @Query('live_video_id') liveVideoId?: string,
  ): Promise<{ comment: FacebookCommentReply }> {
    return this.liveService.replyToLiveComment(commentId, body, liveVideoId);
  }

  @Post('comments/:commentId/hide')
  async hideComment(
    @Param('commentId') commentId: string,
    @Body({ schema: hideFacebookCommentSchema }) body: HideFacebookCommentDto,
  ): Promise<{ ok: true; comment_id: string; is_hidden: boolean }> {
    return this.liveService.hideComment(commentId, body);
  }
}
