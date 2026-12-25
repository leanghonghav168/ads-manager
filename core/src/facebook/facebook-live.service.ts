import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Repository } from 'typeorm';
import { decryptSecret } from '../common/utils/secret-crypto.util.js';
import { callFacebookGraphApi } from './facebook-api.util.js';
import {
  FacebookChatService,
  type FacebookWebhookMessagingEvent,
} from './facebook-chat.service.js';
import type { HideFacebookCommentDto, LiveFacebookCommentDto } from './facebook.dto.js';
import { FacebookLiveGateway } from './facebook-live.gateway.js';
import { FacebookPost } from './facebook-post.entity.js';
import {
  type FacebookCommentItem,
  type FacebookCommentReply,
  FacebookPostService,
} from './facebook-post.service.js';
import { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

export interface FacebookLiveVideoItem {
  id: string;
  title: string | null;
  description: string | null;
  status: string;
  permalink_url: string | null;
  live_views: number | null;
  creation_time: string | null;
}

export interface FacebookLiveCommentsSnapshot {
  live_video_id: string;
  status: string | null;
  live_views: number | null;
  title: string | null;
  permalink_url: string | null;
  comments: FacebookCommentItem[];
  facebook_error: string | null;
}

interface GraphLiveVideosResponse {
  data?: Array<{
    id: string;
    title?: string;
    description?: string;
    status?: string;
    permalink_url?: string;
    live_views?: number;
    creation_time?: string;
  }>;
}

interface GraphLiveVideoNode {
  id?: string;
  status?: string;
  live_views?: number;
  title?: string;
  permalink_url?: string;
}

interface GraphRawComment {
  id: string;
  message?: string;
  from?: { id?: string; name?: string };
  created_time?: string;
  like_count?: number;
  comment_count?: number;
  comments?: { data?: GraphRawComment[] };
}

interface GraphCommentsResponse {
  data?: GraphRawComment[];
}

interface WebhookFeedChangeValue {
  item?: string;
  verb?: string;
  comment_id?: string;
  parent_id?: string;
  post_id?: string;
  video_id?: string;
  message?: string;
  created_time?: number;
  from?: { id?: string; name?: string };
}

export interface FacebookWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    changes?: Array<{
      field?: string;
      value?: WebhookFeedChangeValue;
    }>;
    messaging?: FacebookWebhookMessagingEvent[];
  }>;
}

interface PostWatchState {
  timer: ReturnType<typeof setInterval>;
  seenCommentIds: Set<string>;
  lastLikes: number;
  lastComments: number;
  lastShares: number;
  inFlight: boolean;
}

interface LiveWatchState {
  controller: AbortController;
  pollTimer: ReturnType<typeof setInterval>;
  seenCommentIds: Set<string>;
  stopped: boolean;
  inFlight: boolean;
}

@Injectable()
export class FacebookLiveService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FacebookLiveService.name);
  private readonly postWatchers = new Map<number, PostWatchState>();
  private readonly liveWatchers = new Map<string, LiveWatchState>();

  constructor(
    @InjectRepository(FacebookSetting)
    private readonly facebookRepository: Repository<FacebookSetting>,
    @InjectRepository(FacebookPost)
    private readonly postRepository: Repository<FacebookPost>,
    private readonly facebookService: FacebookService,
    private readonly facebookPostService: FacebookPostService,
    private readonly gateway: FacebookLiveGateway,
    @Optional()
    private readonly chatService?: FacebookChatService,
  ) {}

  onModuleInit(): void {
    this.gateway.registerHandlers({
      onWatchPost: (postId) => this.startPostWatch(postId),
      onUnwatchPost: (postId) => this.stopPostWatch(postId),
      onWatchLive: (settingId, liveVideoId) => void this.startLiveWatch(settingId, liveVideoId),
      onUnwatchLive: (settingId, liveVideoId) => this.stopLiveWatch(settingId, liveVideoId),
    });
  }

  onModuleDestroy(): void {
    for (const postId of Array.from(this.postWatchers.keys())) {
      this.stopPostWatch(postId);
    }
    for (const key of Array.from(this.liveWatchers.keys())) {
      const state = this.liveWatchers.get(key);
      if (state) {
        state.stopped = true;
        state.controller.abort();
        clearInterval(state.pollTimer);
      }
      this.liveWatchers.delete(key);
    }
  }

  getWebhookConfig(): { webhook_path: string; verify_token: string } {
    return {
      webhook_path: '/webhooks/facebook',
      verify_token: process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN || 'ads-manager-fb-webhook',
    };
  }

  verifyWebhookSubscription(
    mode: string | undefined,
    token: string | undefined,
    challenge: string | undefined,
  ): string {
    const expectedToken = this.getWebhookConfig().verify_token;
    if (mode === 'subscribe' && token === expectedToken && challenge) {
      return challenge;
    }
    throw new ForbiddenException('Invalid Facebook webhook verification token.');
  }

  async handleWebhookPayload(
    signatureHeader: string | undefined,
    rawBody: Buffer | undefined,
    payload: FacebookWebhookPayload,
  ): Promise<{ received: true; processed_events: number }> {
    await this.assertValidWebhookSignature(signatureHeader, rawBody, payload);

    if (payload.object !== 'page' || !Array.isArray(payload.entry)) {
      return { received: true, processed_events: 0 };
    }

    let processed = 0;

    for (const entry of payload.entry) {
      const pageId = entry.id?.trim();
      for (const change of entry.changes ?? []) {
        if (change.field !== 'feed' || !change.value) continue;
        const val = change.value;

        if (val.item === 'comment' && val.verb === 'add' && val.comment_id) {
          processed += 1;
          await this.processIncomingWebhookComment(pageId, val);
        } else if (val.item === 'reaction' || val.item === 'like') {
          processed += 1;
          await this.processIncomingWebhookReaction(val.post_id);
        }
      }

      if (this.chatService && Array.isArray(entry.messaging)) {
        for (const msgEvent of entry.messaging) {
          if (msgEvent.message) {
            processed += 1;
            await this.chatService.handleWebhookMessagingEvent(pageId, msgEvent);
          }
        }
      }
    }

    return { received: true, processed_events: processed };
  }

  async listLiveVideos(settingId?: number): Promise<{
    setting_id: number;
    page_id: string;
    page_name: string | null;
    live_videos: FacebookLiveVideoItem[];
  }> {
    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(settingId);
    const res = await callFacebookGraphApi<GraphLiveVideosResponse>(
      `${encodeURIComponent(setting.page_id)}/live_videos?fields=id,title,description,status,permalink_url,live_views,creation_time&limit=20`,
      pageAccessToken,
      { method: 'GET' },
      setting.graph_api_version,
    );

    const liveVideos: FacebookLiveVideoItem[] = (res.data ?? []).map((item) => ({
      id: item.id,
      title: item.title ?? null,
      description: item.description ?? null,
      status: item.status ?? 'UNKNOWN',
      permalink_url: item.permalink_url ?? null,
      live_views: typeof item.live_views === 'number' ? item.live_views : null,
      creation_time: item.creation_time ?? null,
    }));

    return {
      setting_id: setting.id,
      page_id: setting.page_id,
      page_name: setting.page_name || setting.name,
      live_videos: liveVideos,
    };
  }

  async getLiveVideoComments(
    liveVideoId: string,
    settingId?: number,
  ): Promise<FacebookLiveCommentsSnapshot> {
    const cleanId = liveVideoId.trim();
    if (!cleanId || /[/\\?#\s]/.test(cleanId)) {
      throw new BadRequestException('Invalid Facebook Live or Post ID.');
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(settingId);
    const encodedId = encodeURIComponent(cleanId);
    const version = setting.graph_api_version;

    let status: string | null = null;
    let liveViews: number | null = null;
    let title: string | null = null;
    let permalinkUrl: string | null = null;
    let comments: FacebookCommentItem[] = [];
    let facebookError: string | null = null;

    try {
      try {
        const meta = await callFacebookGraphApi<GraphLiveVideoNode>(
          `${encodedId}?fields=id,status,live_views,title,permalink_url`,
          pageAccessToken,
          { method: 'GET' },
          version,
        );
        status = meta.status ?? null;
        liveViews = typeof meta.live_views === 'number' ? meta.live_views : null;
        title = meta.title ?? null;
        permalinkUrl = meta.permalink_url ?? null;
      } catch {
        // Non-live feed/photo posts do not expose live_views/status; keep loading comments directly.
      }

      const res = await callFacebookGraphApi<GraphCommentsResponse>(
        `${encodedId}/comments?fields=id,message,from{id,name},created_time,like_count,comment_count,comments.limit(20){id,message,from{id,name},created_time,like_count}&order=reverse_chronological&limit=50`,
        pageAccessToken,
        { method: 'GET' },
        version,
      );

      comments = (res.data ?? []).map((item) => this.mapCommentItem(item));
    } catch (err: unknown) {
      facebookError =
        err instanceof Error ? err.message : 'Unable to fetch Facebook comments.';
    }

    return {
      live_video_id: cleanId,
      status,
      live_views: liveViews,
      title,
      permalink_url: permalinkUrl,
      comments,
      facebook_error: facebookError,
    };
  }

  async commentOnLiveVideo(
    liveVideoId: string,
    dto: LiveFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply }> {
    const cleanId = liveVideoId.trim();
    if (!cleanId || /[/\\?#\s]/.test(cleanId)) {
      throw new BadRequestException('Invalid Facebook Live or Post ID.');
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      dto.facebook_setting_id,
    );
    const created = await callFacebookGraphApi<{ id: string }>(
      `${encodeURIComponent(cleanId)}/comments`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: dto.message.trim() }),
      },
      setting.graph_api_version,
    );

    const comment: FacebookCommentReply = {
      id: created.id,
      message: dto.message.trim(),
      author_name: setting.page_name || setting.name,
      author_id: setting.page_id,
      created_time: new Date().toISOString(),
      like_count: 0,
    };

    this.gateway.emitLiveComment(dto.facebook_setting_id, cleanId, {
      ...comment,
      comment_count: 0,
      replies: [],
      targetObjectId: cleanId,
    });

    return { comment };
  }

  async replyToLiveComment(
    commentId: string,
    dto: LiveFacebookCommentDto,
    liveVideoId?: string,
  ): Promise<{ comment: FacebookCommentReply }> {
    const cleanCommentId = commentId.trim();
    if (!cleanCommentId || /[/\\?#\s]/.test(cleanCommentId)) {
      throw new BadRequestException('Invalid Facebook comment ID.');
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      dto.facebook_setting_id,
    );
    const created = await callFacebookGraphApi<{ id: string }>(
      `${encodeURIComponent(cleanCommentId)}/comments`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: dto.message.trim() }),
      },
      setting.graph_api_version,
    );

    const reply: FacebookCommentReply = {
      id: created.id,
      message: dto.message.trim(),
      author_name: setting.page_name || setting.name,
      author_id: setting.page_id,
      created_time: new Date().toISOString(),
      like_count: 0,
    };

    if (liveVideoId) {
      this.gateway.emitLiveReply(dto.facebook_setting_id, liveVideoId, {
        parentCommentId: cleanCommentId,
        reply,
      });
    }

    return { comment: reply };
  }

  async hideComment(
    commentId: string,
    dto: HideFacebookCommentDto,
  ): Promise<{ ok: true; comment_id: string; is_hidden: boolean }> {
    const cleanCommentId = commentId.trim();
    if (!cleanCommentId || /[/\\?#\s]/.test(cleanCommentId)) {
      throw new BadRequestException('Invalid Facebook comment ID.');
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      dto.facebook_setting_id,
    );

    await callFacebookGraphApi<{ success?: boolean }>(
      encodeURIComponent(cleanCommentId),
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_hidden: dto.is_hidden }),
      },
      setting.graph_api_version,
    );

    return {
      ok: true,
      comment_id: cleanCommentId,
      is_hidden: dto.is_hidden,
    };
  }

  private startPostWatch(postId: number): void {
    if (this.postWatchers.has(postId)) return;

    const state: PostWatchState = {
      seenCommentIds: new Set<string>(),
      lastLikes: -1,
      lastComments: -1,
      lastShares: -1,
      inFlight: false,
      timer: setInterval(() => {
        void this.pollPostEngagement(postId);
      }, 5_000),
    };
    this.postWatchers.set(postId, state);
  }

  private stopPostWatch(postId: number): void {
    const state = this.postWatchers.get(postId);
    if (!state) return;
    clearInterval(state.timer);
    this.postWatchers.delete(postId);
  }

  private async pollPostEngagement(postId: number): Promise<void> {
    const state = this.postWatchers.get(postId);
    if (!state || state.inFlight) return;
    state.inFlight = true;

    try {
      const engagement = await this.facebookPostService.getEngagement(postId);
      const isInitial = state.lastComments === -1;

      if (
        engagement.likes_count !== state.lastLikes ||
        engagement.comments_count !== state.lastComments ||
        engagement.shares_count !== state.lastShares
      ) {
        state.lastLikes = engagement.likes_count;
        state.lastComments = engagement.comments_count;
        state.lastShares = engagement.shares_count;
        this.gateway.emitPostEngagement(postId, {
          postId,
          likes_count: engagement.likes_count,
          comments_count: engagement.comments_count,
          shares_count: engagement.shares_count,
        });
      }

      for (const comment of engagement.comments) {
        if (!state.seenCommentIds.has(comment.id)) {
          state.seenCommentIds.add(comment.id);
          if (!isInitial) {
            this.gateway.emitPostComment(postId, {
              postId,
              type: 'comment',
              comment,
            });
          }
        }
        for (const reply of comment.replies) {
          if (!state.seenCommentIds.has(reply.id)) {
            state.seenCommentIds.add(reply.id);
            if (!isInitial) {
              this.gateway.emitPostComment(postId, {
                postId,
                type: 'reply',
                parentCommentId: comment.id,
                reply,
              });
            }
          }
        }
      }
    } catch {
      // Transient Graph API error; keep watcher alive for next tick
    } finally {
      state.inFlight = false;
    }
  }

  private async startLiveWatch(
    settingId: number | undefined,
    liveVideoId: string,
  ): Promise<void> {
    const key = `${settingId ?? 'default'}:${liveVideoId}`;
    if (this.liveWatchers.has(key)) return;

    const controller = new AbortController();
    const state: LiveWatchState = {
      controller,
      seenCommentIds: new Set<string>(),
      stopped: false,
      inFlight: false,
      pollTimer: setInterval(() => {
        void this.pollLiveCommentsFallback(settingId, liveVideoId, state);
      }, 6_000),
    };
    this.liveWatchers.set(key, state);

    // Seed initial seen comments so fallback poll only emits genuinely new items
    try {
      const snapshot = await this.getLiveVideoComments(liveVideoId, settingId);
      for (const c of snapshot.comments) {
        state.seenCommentIds.add(c.id);
        for (const r of c.replies) {
          state.seenCommentIds.add(r.id);
        }
      }

      if (snapshot.status === 'LIVE') {
        this.gateway.emitLiveStatus(settingId, liveVideoId, {
          liveVideoId,
          mode: 'sse',
          status: snapshot.status,
          live_views: snapshot.live_views,
          message: 'Connected to Facebook Live SSE stream.',
        });
        void this.consumeLiveSseStream(settingId, liveVideoId, state);
      } else {
        this.gateway.emitLiveStatus(settingId, liveVideoId, {
          liveVideoId,
          mode: 'polling',
          status: snapshot.status,
          live_views: snapshot.live_views,
          message: 'Real-time WebSocket polling active.',
        });
      }
    } catch (err: unknown) {
      this.gateway.emitLiveStatus(settingId, liveVideoId, {
        liveVideoId,
        mode: 'error',
        message: err instanceof Error ? err.message : 'Unable to start Facebook Live watcher.',
      });
    }
  }

  private stopLiveWatch(settingId: number | undefined, liveVideoId: string): void {
    const key = `${settingId ?? 'default'}:${liveVideoId}`;
    const state = this.liveWatchers.get(key);
    if (!state) return;
    state.stopped = true;
    state.controller.abort();
    clearInterval(state.pollTimer);
    this.liveWatchers.delete(key);
  }

  private async consumeLiveSseStream(
    settingId: number | undefined,
    liveVideoId: string,
    state: LiveWatchState,
  ): Promise<void> {
    try {
      const { setting, pageAccessToken } =
        await this.facebookService.getDecryptedConfig(settingId);
      const url = `https://streaming-graph.facebook.com/${setting.graph_api_version}/${encodeURIComponent(liveVideoId)}/live_comments?comment_rate=ten_per_second&fields=id,message,from{id,name},created_time`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${pageAccessToken.trim()}`,
          Accept: 'text/event-stream',
        },
        signal: state.controller.signal,
      });

      if (!response.ok || !response.body) {
        this.gateway.emitLiveStatus(settingId, liveVideoId, {
          liveVideoId,
          mode: 'polling',
          message: 'SSE stream unavailable; using WebSocket polling fallback.',
        });
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!state.stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIdx = buffer.indexOf('\n');
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          this.handleSseLine(line, settingId, liveVideoId, state);
          newlineIdx = buffer.indexOf('\n');
        }
      }
    } catch (err: unknown) {
      if (state.stopped) return;
      this.logger.debug(
        `Live SSE closed for ${liveVideoId}: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      this.gateway.emitLiveStatus(settingId, liveVideoId, {
        liveVideoId,
        mode: 'polling',
        message: 'Live SSE paused; WebSocket polling active.',
      });
    }
  }

  private handleSseLine(
    line: string,
    settingId: number | undefined,
    liveVideoId: string,
    state: LiveWatchState,
  ): void {
    if (!line.startsWith('data:')) return;
    const rawJson = line.slice('data:'.length).trim();
    if (!rawJson) return;

    try {
      const parsed = JSON.parse(rawJson) as GraphRawComment;
      if (!parsed.id || state.seenCommentIds.has(parsed.id)) return;
      state.seenCommentIds.add(parsed.id);
      this.gateway.emitLiveComment(settingId, liveVideoId, {
        ...this.mapCommentItem(parsed),
        targetObjectId: liveVideoId,
      });
    } catch {
      // Ignore heartbeat / malformed SSE chunks
    }
  }

  private async pollLiveCommentsFallback(
    settingId: number | undefined,
    liveVideoId: string,
    state: LiveWatchState,
  ): Promise<void> {
    if (state.stopped || state.inFlight) return;
    state.inFlight = true;
    try {
      const snapshot = await this.getLiveVideoComments(liveVideoId, settingId);
      if (snapshot.live_views !== null || snapshot.status !== null) {
        this.gateway.emitLiveStatus(settingId, liveVideoId, {
          liveVideoId,
          mode: snapshot.status === 'LIVE' ? 'sse' : 'polling',
          status: snapshot.status,
          live_views: snapshot.live_views,
        });
      }

      for (const comment of snapshot.comments) {
        if (!state.seenCommentIds.has(comment.id)) {
          state.seenCommentIds.add(comment.id);
          this.gateway.emitLiveComment(settingId, liveVideoId, {
            ...comment,
            targetObjectId: liveVideoId,
          });
        }
        for (const reply of comment.replies) {
          if (!state.seenCommentIds.has(reply.id)) {
            state.seenCommentIds.add(reply.id);
            this.gateway.emitLiveReply(settingId, liveVideoId, {
              parentCommentId: comment.id,
              reply,
            });
          }
        }
      }
    } catch {
      // Keep polling on next tick
    } finally {
      state.inFlight = false;
    }
  }

  private async processIncomingWebhookComment(
    pageId: string | undefined,
    value: WebhookFeedChangeValue,
  ): Promise<void> {
    const comment: FacebookCommentItem = {
      id: value.comment_id!,
      message: value.message ?? '',
      author_name: value.from?.name || 'Facebook User',
      author_id: value.from?.id ?? null,
      created_time: value.created_time
        ? new Date(value.created_time * 1000).toISOString()
        : new Date().toISOString(),
      like_count: 0,
      comment_count: 0,
      replies: [],
    };

    const targetIds = [value.post_id, value.video_id].filter((id): id is string => Boolean(id));
    for (const targetId of targetIds) {
      this.gateway.emitLiveComment(undefined, targetId, {
        ...comment,
        targetObjectId: targetId,
      });
    }

    if (value.post_id) {
      const post = await this.postRepository.findOne({
        where: { facebook_post_id: value.post_id },
      });
      if (post) {
        post.comments_count = (post.comments_count ?? 0) + 1;
        post.engagement_synced_at = new Date();
        await this.postRepository.save(post);

        const isReply = Boolean(value.parent_id && value.parent_id !== value.post_id);
        this.gateway.emitPostComment(post.id, {
          postId: post.id,
          type: isReply ? 'reply' : 'comment',
          parentCommentId: isReply ? value.parent_id : undefined,
          ...(isReply ? { reply: comment } : { comment }),
        });
        this.gateway.emitPostEngagement(post.id, {
          postId: post.id,
          likes_count: post.likes_count,
          comments_count: post.comments_count,
          shares_count: post.shares_count,
        });
      }
    }

    if (pageId) {
      this.logger.debug(`Webhook comment processed for page ${pageId}: ${comment.id}`);
    }
  }

  private async processIncomingWebhookReaction(postId: string | undefined): Promise<void> {
    if (!postId) return;
    const post = await this.postRepository.findOne({
      where: { facebook_post_id: postId },
    });
    if (!post) return;
    const updated = await this.facebookPostService.getEngagement(post.id);
    this.gateway.emitPostEngagement(post.id, {
      postId: post.id,
      likes_count: updated.likes_count,
      comments_count: updated.comments_count,
      shares_count: updated.shares_count,
    });
  }

  private async assertValidWebhookSignature(
    signatureHeader: string | undefined,
    rawBody: Buffer | undefined,
    payload: FacebookWebhookPayload,
  ): Promise<void> {
    const secrets: string[] = [];
    if (process.env.FACEBOOK_APP_SECRET?.trim()) {
      secrets.push(process.env.FACEBOOK_APP_SECRET.trim());
    }

    const pageIds = Array.from(
      new Set((payload.entry ?? []).map((e) => e.id?.trim()).filter((id): id is string => Boolean(id))),
    );
    if (pageIds.length > 0) {
      const settings = await this.facebookRepository.find();
      for (const setting of settings) {
        if (pageIds.includes(setting.page_id) && setting.app_secret_encrypted) {
          try {
            const dec = decryptSecret(setting.app_secret_encrypted).trim();
            if (dec) secrets.push(dec);
          } catch {
            // Skip invalid encrypted secret
          }
        }
      }
    }

    if (secrets.length === 0) return;
    if (!signatureHeader?.startsWith('sha256=') || !rawBody) {
      throw new ForbiddenException('Missing or invalid X-Hub-Signature-256 header.');
    }

    const actualHex = signatureHeader.slice('sha256='.length);
    const actualBuf = Buffer.from(actualHex, 'hex');
    const matched = secrets.some((secret) => {
      const expectedBuf = createHmac('sha256', secret).update(rawBody).digest();
      return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
    });

    if (!matched) {
      throw new ForbiddenException('Invalid Facebook webhook signature.');
    }
  }

  private mapCommentItem(raw: GraphRawComment): FacebookCommentItem {
    const replies = (raw.comments?.data ?? []).map((reply) => ({
      id: reply.id,
      message: reply.message ?? '',
      author_name: reply.from?.name || 'Facebook User',
      author_id: reply.from?.id ?? null,
      created_time: reply.created_time ?? null,
      like_count: typeof reply.like_count === 'number' ? reply.like_count : 0,
    }));

    return {
      id: raw.id,
      message: raw.message ?? '',
      author_name: raw.from?.name || 'Facebook User',
      author_id: raw.from?.id ?? null,
      created_time: raw.created_time ?? null,
      like_count: typeof raw.like_count === 'number' ? raw.like_count : 0,
      comment_count:
        typeof raw.comment_count === 'number' ? raw.comment_count : replies.length,
      replies,
    };
  }
}
