import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { OrderItem } from '../order/order-item.entity.js';
import { Product } from '../product/product.entity.js';
import { callFacebookGraphApi, isFacebookPageTokenError } from './facebook-api.util.js';
import type { CreateFacebookPostDto, ReplyFacebookCommentDto } from './facebook.dto.js';
import { FacebookPost, type FacebookPostStatus } from './facebook-post.entity.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

export interface FacebookPostSellStats {
  orders_count: number;
  units_sold: number;
  revenue: number;
}

export interface FacebookCommentReply {
  id: string;
  message: string;
  author_name: string;
  author_id: string | null;
  created_time: string | null;
  like_count: number;
}

export interface FacebookCommentItem extends FacebookCommentReply {
  comment_count: number;
  replies: FacebookCommentReply[];
}

export interface FacebookPostResponse {
  id: number;
  facebook_setting_id: number | null;
  product_id: number | null;
  product_ids: number[];
  product_names: string[];
  product_name: string;
  page_id: string;
  page_name: string | null;
  message: string;
  image_count: number;
  link: string | null;
  status: FacebookPostStatus;
  facebook_post_id: string | null;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  engagement_synced_at: Date | null;
  sell_stats: FacebookPostSellStats;
  error_message: string | null;
  sent_at: Date | null;
  created_at: Date;
}

export interface FacebookPostDetailResponse extends FacebookPostResponse {
  images: string[];
}

export interface FacebookPostEngagementResult {
  post: FacebookPostResponse;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  sell_stats: FacebookPostSellStats;
  comments: FacebookCommentItem[];
  facebook_error: string | null;
}

type FacebookMediaKind = 'photo' | 'video';

interface ParsedBase64Media {
  kind: FacebookMediaKind;
  mimeType: string;
  ext: string;
  buffer: Buffer;
}

interface GraphFeedResult {
  id: string;
}

interface GraphMediaResult {
  id: string;
  post_id?: string;
}

interface GraphPageFeedItem {
  id: string;
  message?: string;
  created_time?: string;
  likes?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
}

interface GraphPageFeedResponse {
  data?: GraphPageFeedItem[];
}

interface GraphPostEngagementSummary {
  id?: string;
  likes?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
}

interface GraphRawCommentNode {
  id: string;
  message?: string;
  from?: { id?: string; name?: string };
  created_time?: string;
  like_count?: number;
  comment_count?: number;
  comments?: {
    data?: GraphRawCommentNode[];
  };
}

interface GraphCommentsListResponse {
  data?: GraphRawCommentNode[];
}

function normalizeMediaExtension(kind: FacebookMediaKind, rawSubtype: string): string {
  const clean = rawSubtype.toLowerCase();
  if (kind === 'photo') {
    if (clean === 'jpeg') return 'jpg';
    return clean.replace(/[^a-z0-9]/g, '') || 'jpg';
  }
  if (clean === 'quicktime') return 'mov';
  if (clean === 'x-m4v') return 'm4v';
  if (clean === 'x-matroska') return 'mkv';
  return clean.replace(/[^a-z0-9]/g, '') || 'mp4';
}

function parseBase64MediaDataUrl(value: string): ParsedBase64Media | null {
  const match =
    /^data:((image|video)\/([a-zA-Z0-9.+-]+))(?:;[^;,]+)*;base64,([A-Za-z0-9+/=]+)$/.exec(
      value.trim(),
    );
  if (!match) return null;

  const mimeType = match[1]!;
  const kind: FacebookMediaKind = match[2] === 'video' ? 'video' : 'photo';
  const rawSubtype = match[3]!;
  const base64Data = match[4]!;
  const ext = normalizeMediaExtension(kind, rawSubtype);

  return {
    kind,
    mimeType,
    ext,
    buffer: Buffer.from(base64Data, 'base64'),
  };
}

function detectMediaKind(value: string): FacebookMediaKind {
  const parsed = parseBase64MediaDataUrl(value);
  if (parsed) return parsed.kind;
  return /\.(mp4|mov|webm|m4v|mkv)(\?|#|$)/i.test(value.trim()) ? 'video' : 'photo';
}

@Injectable()
export class FacebookPostService {
  constructor(
    @InjectRepository(FacebookPost)
    private readonly postRepository: Repository<FacebookPost>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly facebookService: FacebookService,
    @Optional()
    @InjectRepository(OrderItem)
    private readonly orderItemRepository?: Repository<OrderItem>,
  ) {}

  async findAll(): Promise<FacebookPostResponse[]> {
    const rows = await this.postRepository.find({
      order: { id: 'DESC' },
      take: 100,
    });
    const sellMap = await this.computeSellStatsMap(rows);
    return rows.map((row) => this.toResponse(row, sellMap.get(row.id)));
  }

  async findById(id: number): Promise<FacebookPostDetailResponse> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${id} not found.`);
    }
    const sellMap = await this.computeSellStatsMap([existing]);
    return {
      ...this.toResponse(existing, sellMap.get(existing.id)),
      images: existing.images ?? [],
    };
  }

  async getEngagement(id: number): Promise<FacebookPostEngagementResult> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${id} not found.`);
    }

    const sellMap = await this.computeSellStatsMap([existing]);
    const sellStats = sellMap.get(existing.id) ?? {
      orders_count: 0,
      units_sold: 0,
      revenue: 0,
    };

    if (existing.status !== 'sent' || !existing.facebook_post_id) {
      return {
        post: this.toResponse(existing, sellStats),
        likes_count: existing.likes_count ?? 0,
        comments_count: existing.comments_count ?? 0,
        shares_count: existing.shares_count ?? 0,
        sell_stats: sellStats,
        comments: [],
        facebook_error: 'Post has not been published to Facebook yet.',
      };
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      existing.facebook_setting_id ?? undefined,
    );
    const version = setting.graph_api_version;

    // Video uploads initially return a raw video ID without `{pageId}_`; resolve full Page post ID if available.
    let targetPostId = existing.facebook_post_id;
    if (!targetPostId.includes('_')) {
      const resolvedFeedPostId = await this.resolvePagePostIdForVideo(
        existing.page_id,
        targetPostId,
        pageAccessToken,
        version,
      );
      if (resolvedFeedPostId) {
        targetPostId = resolvedFeedPostId;
        existing.facebook_post_id = resolvedFeedPostId;
      }
    }

    const encodedPostId = encodeURIComponent(targetPostId);

    let likesCount = existing.likes_count ?? 0;
    let commentsCount = existing.comments_count ?? 0;
    let sharesCount = existing.shares_count ?? 0;
    let comments: FacebookCommentItem[] = [];
    let facebookError: string | null = null;

    try {
      let summary: GraphPostEngagementSummary;
      try {
        summary = await callFacebookGraphApi<GraphPostEngagementSummary>(
          `${encodedPostId}?fields=id,likes.summary(true),comments.summary(true),shares`,
          pageAccessToken,
          { method: 'GET' },
          version,
        );
      } catch (firstErr: unknown) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        if (!msg.includes('nonexisting field')) {
          throw firstErr;
        }
        // Video nodes do not expose the `shares` field on Graph API; retry without it.
        summary = await callFacebookGraphApi<GraphPostEngagementSummary>(
          `${encodedPostId}?fields=id,likes.summary(true),comments.summary(true)`,
          pageAccessToken,
          { method: 'GET' },
          version,
        );
      }

      likesCount = summary.likes?.summary?.total_count ?? 0;
      commentsCount = summary.comments?.summary?.total_count ?? 0;
      sharesCount = summary.shares?.count ?? 0;

      const commentsRes = await callFacebookGraphApi<GraphCommentsListResponse>(
        `${encodedPostId}/comments?fields=id,message,from{id,name},created_time,like_count,comment_count,comments.limit(20){id,message,from{id,name},created_time,like_count}&order=reverse_chronological&limit=50`,
        pageAccessToken,
        { method: 'GET' },
        version,
      );

      comments = (commentsRes.data ?? []).map((item) => this.mapCommentItem(item));
      if (commentsCount < comments.length) {
        commentsCount = comments.length;
      }

      existing.likes_count = likesCount;
      existing.comments_count = commentsCount;
      existing.shares_count = sharesCount;
      existing.engagement_synced_at = new Date();
      await this.postRepository.save(existing);
    } catch (err: unknown) {
      facebookError =
        err instanceof Error
          ? err.message
          : 'Unable to fetch Facebook likes and comments.';
    }

    return {
      post: this.toResponse(existing, sellStats),
      likes_count: likesCount,
      comments_count: commentsCount,
      shares_count: sharesCount,
      sell_stats: sellStats,
      comments,
      facebook_error: facebookError,
    };
  }

  async syncFromPage(settingId?: number): Promise<{
    synced: number;
    imported: number;
    posts: FacebookPostResponse[];
  }> {
    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(settingId);
    const encodedPageId = encodeURIComponent(setting.page_id);
    const version = setting.graph_api_version;

    const feed = await callFacebookGraphApi<GraphPageFeedResponse>(
      `${encodedPageId}/feed?fields=id,message,created_time,likes.summary(true),comments.summary(true),shares&limit=25`,
      pageAccessToken,
      { method: 'GET' },
      version,
    );

    const existingRows = await this.postRepository.find({
      where: { page_id: setting.page_id },
      order: { id: 'DESC' },
    });

    const byFbPostId = new Map<string, FacebookPost>();
    for (const row of existingRows) {
      if (!row.facebook_post_id) continue;
      if (!row.facebook_post_id.includes('_')) {
        const resolved = await this.resolvePagePostIdForVideo(
          row.page_id,
          row.facebook_post_id,
          pageAccessToken,
          version,
        );
        if (resolved) {
          row.facebook_post_id = resolved;
          await this.postRepository.save(row);
        }
      }
      byFbPostId.set(row.facebook_post_id, row);
    }

    let synced = 0;
    let imported = 0;

    for (const item of feed.data ?? []) {
      const likesCount = item.likes?.summary?.total_count ?? 0;
      const commentsCount = item.comments?.summary?.total_count ?? 0;
      const sharesCount = item.shares?.count ?? 0;
      const match = byFbPostId.get(item.id);

      if (match) {
        match.likes_count = likesCount;
        match.comments_count = commentsCount;
        match.shares_count = sharesCount;
        match.engagement_synced_at = new Date();
        await this.postRepository.save(match);
        synced += 1;
        continue;
      }

      const rawMessage = item.message?.trim() || '(Facebook Media Post)';
      const firstLine = rawMessage.split(/\r?\n/)[0]?.trim() || 'Facebook Page Post';
      const created = this.postRepository.create({
        facebook_setting_id: setting.id,
        product_id: null,
        product_ids: [],
        product_names: [],
        product_name: firstLine.slice(0, 180),
        page_id: setting.page_id,
        page_name: setting.page_name || setting.name,
        message: rawMessage,
        image_count: 0,
        images: [],
        link: null,
        status: 'sent',
        facebook_post_id: item.id,
        likes_count: likesCount,
        comments_count: commentsCount,
        shares_count: sharesCount,
        engagement_synced_at: new Date(),
        error_message: null,
        sent_at: item.created_time ? new Date(item.created_time) : new Date(),
      });
      await this.postRepository.save(created);
      byFbPostId.set(item.id, created);
      imported += 1;
    }

    return {
      synced,
      imported,
      posts: await this.findAll(),
    };
  }

  async commentOnPost(
    postId: number,
    dto: ReplyFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostResponse }> {
    const existing = await this.postRepository.findOne({ where: { id: postId } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${postId} not found.`);
    }
    if (existing.status !== 'sent' || !existing.facebook_post_id) {
      throw new BadRequestException('Cannot comment before the post is published on Facebook.');
    }

    return this.createGraphComment(existing, existing.facebook_post_id, dto.message);
  }

  async replyToComment(
    postId: number,
    commentId: string,
    dto: ReplyFacebookCommentDto,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostResponse }> {
    const existing = await this.postRepository.findOne({ where: { id: postId } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${postId} not found.`);
    }
    const cleanCommentId = commentId.trim();
    if (!cleanCommentId || /[/\\?#\s]/.test(cleanCommentId)) {
      throw new BadRequestException('Invalid Facebook comment ID.');
    }

    return this.createGraphComment(existing, cleanCommentId, dto.message);
  }

  async publish(dto: CreateFacebookPostDto): Promise<FacebookPostResponse> {
    const rawIds = [
      ...(dto.product_ids ?? []),
      ...(dto.product_id !== undefined ? [dto.product_id] : []),
    ];
    const uniqueIds = Array.from(new Set(rawIds));
    if (uniqueIds.length === 0) {
      throw new BadRequestException('Select at least one product.');
    }

    const foundProducts = await this.productRepository.find({
      where: { id: In(uniqueIds) },
    });
    const byId = new Map(foundProducts.map((item) => [item.id, item]));
    const orderedProducts: Product[] = [];
    for (const id of uniqueIds) {
      const prod = byId.get(id);
      if (!prod) {
        throw new NotFoundException(`Product #${id} not found.`);
      }
      orderedProducts.push(prod);
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      dto.facebook_setting_id,
    );
    if (!setting.is_active) {
      throw new BadRequestException(
        `Facebook Page "${setting.name}" is inactive. Activate it in Settings → Facebook Page first.`,
      );
    }

    const images =
      dto.images !== undefined
        ? dto.images.map((item) => item.trim()).filter(Boolean).slice(0, 10)
        : orderedProducts
            .map((item) => item.image?.trim())
            .filter((img): img is string => Boolean(img))
            .slice(0, 10);

    const link = dto.link?.trim() || null;
    const productNames = orderedProducts.map((p) => p.name);
    const primaryProduct = orderedProducts[0]!;
    const summaryName =
      orderedProducts.length === 1
        ? primaryProduct.name
        : `${primaryProduct.name} (+${orderedProducts.length - 1} more)`.slice(0, 180);

    const record = this.postRepository.create({
      facebook_setting_id: setting.id,
      product_id: primaryProduct.id,
      product_ids: orderedProducts.map((p) => p.id),
      product_names: productNames,
      product_name: summaryName,
      page_id: setting.page_id,
      page_name: setting.page_name,
      message: dto.message,
      image_count: images.length,
      images,
      link,
      status: 'failed',
      facebook_post_id: null,
      error_message: null,
      sent_at: null,
    });

    return this.executeAndPersist(record, pageAccessToken, setting);
  }

  async retry(id: number): Promise<FacebookPostResponse> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${id} not found.`);
    }

    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      existing.facebook_setting_id ?? undefined,
    );
    if (!setting.is_active) {
      throw new BadRequestException(
        `Facebook Page "${setting.name}" is inactive. Activate it in Settings → Facebook Page first.`,
      );
    }

    existing.facebook_setting_id = setting.id;
    existing.page_id = setting.page_id;
    existing.page_name = setting.page_name;

    return this.executeAndPersist(existing, pageAccessToken, setting);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.postRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook post #${id} not found.`);
    }

    await this.postRepository.remove(existing);
    return { success: true };
  }

  private async executeAndPersist(
    record: FacebookPost,
    pageAccessToken: string,
    setting: FacebookSetting,
  ): Promise<FacebookPostResponse> {
    let activeToken = pageAccessToken;

    try {
      let fbPostId: string | null;
      try {
        fbPostId = await this.dispatchToFacebook({
          pageAccessToken: activeToken,
          graphApiVersion: setting.graph_api_version,
          pageId: record.page_id,
          message: record.message,
          images: record.images ?? [],
          link: record.link,
        });
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : '';
        if (
          isFacebookPageTokenError(firstMsg) &&
          typeof this.facebookService.resolveAndPersistPageToken === 'function'
        ) {
          const resolved = await this.facebookService.resolveAndPersistPageToken(
            setting,
            activeToken,
          );
          if (!resolved.upgraded) {
            throw firstErr;
          }
          activeToken = resolved.pageAccessToken;
          record.page_name = setting.page_name;
          fbPostId = await this.dispatchToFacebook({
            pageAccessToken: activeToken,
            graphApiVersion: setting.graph_api_version,
            pageId: record.page_id,
            message: record.message,
            images: record.images ?? [],
            link: record.link,
          });
        } else {
          throw firstErr;
        }
      }

      record.status = 'sent';
      record.facebook_post_id = fbPostId;
      record.error_message = null;
      record.sent_at = new Date();
      const saved = await this.postRepository.save(record);
      const sellMap = await this.computeSellStatsMap([saved]);
      return this.toResponse(saved, sellMap.get(saved.id));
    } catch (err: unknown) {
      const errMessage =
        err instanceof Error ? err.message : 'Failed to publish post to Facebook Page.';
      record.status = 'failed';
      record.error_message = errMessage;
      await this.postRepository.save(record);
      throw new BadRequestException(errMessage);
    }
  }

  private async dispatchToFacebook(params: {
    pageAccessToken: string;
    graphApiVersion: string;
    pageId: string;
    message: string;
    images: string[];
    link: string | null;
  }): Promise<string | null> {
    const { pageAccessToken, graphApiVersion, pageId, message, images, link } = params;
    const encodedPageId = encodeURIComponent(pageId);

    if (images.length === 0) {
      const sent = await callFacebookGraphApi<GraphFeedResult>(
        `${encodedPageId}/feed`,
        pageAccessToken,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            ...(link ? { link } : {}),
          }),
        },
        graphApiVersion,
      );
      return sent.id ?? null;
    }

    if (images.length > 1 && images.some((item) => detectMediaKind(item) === 'video')) {
      throw new BadRequestException(
        'Facebook allows either 1 video post OR up to 10 photos per post.',
      );
    }

    if (images.length === 1) {
      const mediaItem = images[0]!;
      const kind = detectMediaKind(mediaItem);
      const caption = link ? `${message}\n\n${link}` : message;

      if (kind === 'video') {
        const video = await this.uploadVideo(
          pageId,
          pageAccessToken,
          graphApiVersion,
          mediaItem,
          caption,
        );
        if (video.post_id) {
          return video.post_id.includes('_') ? video.post_id : `${pageId}_${video.post_id}`;
        }
        if (video.id) {
          const resolved = await this.resolvePagePostIdForVideo(
            pageId,
            video.id,
            pageAccessToken,
            graphApiVersion,
          );
          return resolved ?? video.id;
        }
        return null;
      }

      const photo = await this.uploadPhoto(
        pageId,
        pageAccessToken,
        graphApiVersion,
        mediaItem,
        caption,
        true,
      );
      return photo.post_id ?? photo.id ?? null;
    }

    const attachedMedia: Array<{ media_fbid: string }> = [];
    for (const image of images.slice(0, 10)) {
      const uploaded = await this.uploadPhoto(
        pageId,
        pageAccessToken,
        graphApiVersion,
        image,
        undefined,
        false,
      );
      attachedMedia.push({ media_fbid: uploaded.id });
    }

    const sent = await callFacebookGraphApi<GraphFeedResult>(
      `${encodedPageId}/feed`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          attached_media: attachedMedia,
          ...(link ? { link } : {}),
        }),
      },
      graphApiVersion,
    );
    return sent.id ?? null;
  }

  private async resolvePagePostIdForVideo(
    pageId: string,
    videoId: string,
    pageAccessToken: string,
    graphApiVersion: string,
  ): Promise<string | null> {
    try {
      const details = await callFacebookGraphApi<{ id?: string; post_id?: string }>(
        `${encodeURIComponent(videoId)}?fields=id,post_id`,
        pageAccessToken,
        { method: 'GET' },
        graphApiVersion,
      );
      const rawPostId = details.post_id?.trim();
      if (!rawPostId) return null;
      return rawPostId.includes('_') ? rawPostId : `${pageId}_${rawPostId}`;
    } catch {
      return null;
    }
  }

  private async uploadPhoto(
    pageId: string,
    pageAccessToken: string,
    graphApiVersion: string,
    image: string,
    caption: string | undefined,
    published: boolean,
  ): Promise<GraphMediaResult> {
    const encodedPageId = encodeURIComponent(pageId);
    const parsed = parseBase64MediaDataUrl(image);

    if (parsed) {
      const formData = new FormData();
      formData.append('published', published ? 'true' : 'false');
      if (caption) {
        formData.append('caption', caption);
      }
      formData.append(
        'source',
        new Blob([new Uint8Array(parsed.buffer)], { type: parsed.mimeType }),
        `product.${parsed.ext}`,
      );

      return callFacebookGraphApi<GraphMediaResult>(
        `${encodedPageId}/photos`,
        pageAccessToken,
        {
          method: 'POST',
          body: formData,
        },
        graphApiVersion,
      );
    }

    return callFacebookGraphApi<GraphMediaResult>(
      `${encodedPageId}/photos`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: image,
          published,
          ...(caption ? { caption } : {}),
        }),
      },
      graphApiVersion,
    );
  }

  private async uploadVideo(
    pageId: string,
    pageAccessToken: string,
    graphApiVersion: string,
    video: string,
    description: string,
  ): Promise<GraphMediaResult> {
    const encodedPageId = encodeURIComponent(pageId);
    const parsed = parseBase64MediaDataUrl(video);

    if (parsed) {
      const formData = new FormData();
      formData.append('published', 'true');
      formData.append('description', description);
      formData.append(
        'source',
        new Blob([new Uint8Array(parsed.buffer)], { type: parsed.mimeType }),
        `product.${parsed.ext}`,
      );

      return callFacebookGraphApi<GraphMediaResult>(
        `${encodedPageId}/videos`,
        pageAccessToken,
        {
          method: 'POST',
          body: formData,
        },
        graphApiVersion,
        120_000,
      );
    }

    return callFacebookGraphApi<GraphMediaResult>(
      `${encodedPageId}/videos`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_url: video,
          published: true,
          description,
        }),
      },
      graphApiVersion,
      120_000,
    );
  }

  private async createGraphComment(
    existing: FacebookPost,
    targetObjectId: string,
    rawMessage: string,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostResponse }> {
    const message = rawMessage.trim();
    const { setting, pageAccessToken } = await this.facebookService.getDecryptedConfig(
      existing.facebook_setting_id ?? undefined,
    );

    const created = await callFacebookGraphApi<{ id: string }>(
      `${encodeURIComponent(targetObjectId)}/comments`,
      pageAccessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      },
      setting.graph_api_version,
    );

    existing.comments_count = (existing.comments_count ?? 0) + 1;
    existing.engagement_synced_at = new Date();
    const saved = await this.postRepository.save(existing);
    const sellMap = await this.computeSellStatsMap([saved]);

    return {
      comment: {
        id: created.id,
        message,
        author_name: setting.page_name || existing.page_name || setting.name,
        author_id: setting.page_id,
        created_time: new Date().toISOString(),
        like_count: 0,
      },
      post: this.toResponse(saved, sellMap.get(saved.id)),
    };
  }

  private mapCommentItem(raw: GraphRawCommentNode): FacebookCommentItem {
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

  private async computeSellStatsMap(
    posts: FacebookPost[],
  ): Promise<Map<number, FacebookPostSellStats>> {
    const result = new Map<number, FacebookPostSellStats>();
    if (!this.orderItemRepository || posts.length === 0) {
      return result;
    }

    const postProductIdsMap = new Map<number, number[]>();
    const allProductIds = new Set<number>();

    for (const post of posts) {
      const ids = Array.from(
        new Set(
          post.product_ids?.length
            ? post.product_ids
            : post.product_id !== null
              ? [post.product_id]
              : [],
        ),
      );
      postProductIdsMap.set(post.id, ids);
      for (const pid of ids) {
        allProductIds.add(pid);
      }
    }

    if (allProductIds.size === 0) {
      return result;
    }

    const rows = await this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'ord')
      .select('item.order_id', 'order_id')
      .addSelect('item.product_id', 'product_id')
      .addSelect('item.qty', 'qty')
      .addSelect('item.line_total', 'line_total')
      .where('item.product_id IN (:...productIds)', {
        productIds: Array.from(allProductIds),
      })
      .andWhere('ord.status != :cancelledStatus', { cancelledStatus: 'cancelled' })
      .getRawMany<{
        order_id: string | number;
        product_id: string | number;
        qty: string | number;
        line_total: string | number;
      }>();

    const rowsByProductId = new Map<
      number,
      Array<{ orderId: number; qty: number; lineTotal: number }>
    >();
    for (const row of rows) {
      const pid = Number(row.product_id);
      const list = rowsByProductId.get(pid) ?? [];
      list.push({
        orderId: Number(row.order_id),
        qty: Number(row.qty) || 0,
        lineTotal: Number(row.line_total) || 0,
      });
      rowsByProductId.set(pid, list);
    }

    for (const post of posts) {
      const orderIds = new Set<number>();
      let unitsSold = 0;
      let revenue = 0;

      for (const pid of postProductIdsMap.get(post.id) ?? []) {
        for (const item of rowsByProductId.get(pid) ?? []) {
          orderIds.add(item.orderId);
          unitsSold += item.qty;
          revenue += item.lineTotal;
        }
      }

      result.set(post.id, {
        orders_count: orderIds.size,
        units_sold: unitsSold,
        revenue: Math.round(revenue * 100) / 100,
      });
    }

    return result;
  }

  private toResponse(
    entity: FacebookPost,
    sellStats?: FacebookPostSellStats,
  ): FacebookPostResponse {
    const fallbackIds =
      entity.product_ids?.length
        ? entity.product_ids
        : entity.product_id !== null
          ? [entity.product_id]
          : [];
    const fallbackNames =
      entity.product_names?.length
        ? entity.product_names
        : entity.product_name
          ? [entity.product_name]
          : [];

    return {
      id: entity.id,
      facebook_setting_id: entity.facebook_setting_id,
      product_id: entity.product_id,
      product_ids: fallbackIds,
      product_names: fallbackNames,
      product_name: entity.product_name,
      page_id: entity.page_id,
      page_name: entity.page_name,
      message: entity.message,
      image_count: entity.image_count,
      link: entity.link,
      status: entity.status,
      facebook_post_id: entity.facebook_post_id,
      likes_count: entity.likes_count ?? 0,
      comments_count: entity.comments_count ?? 0,
      shares_count: entity.shares_count ?? 0,
      engagement_synced_at: entity.engagement_synced_at ?? null,
      sell_stats: sellStats ?? {
        orders_count: 0,
        units_sold: 0,
        revenue: 0,
      },
      error_message: entity.error_message,
      sent_at: entity.sent_at,
      created_at: entity.created_at,
    };
  }
}
