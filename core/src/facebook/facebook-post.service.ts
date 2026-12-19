import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { Product } from '../product/product.entity.js';
import { callFacebookGraphApi, isFacebookPageTokenError } from './facebook-api.util.js';
import type { CreateFacebookPostDto } from './facebook.dto.js';
import { FacebookPost, type FacebookPostStatus } from './facebook-post.entity.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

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
  error_message: string | null;
  sent_at: Date | null;
  created_at: Date;
}

interface ParsedBase64Image {
  mimeType: string;
  ext: string;
  buffer: Buffer;
}

interface GraphFeedResult {
  id: string;
}

interface GraphPhotoResult {
  id: string;
  post_id?: string;
}

function parseBase64DataUrl(value: string): ParsedBase64Image | null {
  const match = /^data:(image\/([a-zA-Z0-9.+-]+));base64,([A-Za-z0-9+/=]+)$/.exec(
    value.trim(),
  );
  if (!match) return null;

  const mimeType = match[1]!;
  const rawExt = match[2]!.toLowerCase();
  const base64Data = match[3]!;
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';

  return {
    mimeType,
    ext,
    buffer: Buffer.from(base64Data, 'base64'),
  };
}

@Injectable()
export class FacebookPostService {
  constructor(
    @InjectRepository(FacebookPost)
    private readonly postRepository: Repository<FacebookPost>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly facebookService: FacebookService,
  ) {}

  async findAll(): Promise<FacebookPostResponse[]> {
    const rows = await this.postRepository.find({
      order: { id: 'DESC' },
      take: 100,
    });
    return rows.map((row) => this.toResponse(row));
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
      return this.toResponse(saved);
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

    if (images.length === 1) {
      const photo = await this.uploadPhoto(
        pageId,
        pageAccessToken,
        graphApiVersion,
        images[0]!,
        link ? `${message}\n\n${link}` : message,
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

  private async uploadPhoto(
    pageId: string,
    pageAccessToken: string,
    graphApiVersion: string,
    image: string,
    caption: string | undefined,
    published: boolean,
  ): Promise<GraphPhotoResult> {
    const encodedPageId = encodeURIComponent(pageId);
    const parsed = parseBase64DataUrl(image);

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

      return callFacebookGraphApi<GraphPhotoResult>(
        `${encodedPageId}/photos`,
        pageAccessToken,
        {
          method: 'POST',
          body: formData,
        },
        graphApiVersion,
      );
    }

    return callFacebookGraphApi<GraphPhotoResult>(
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

  private toResponse(entity: FacebookPost): FacebookPostResponse {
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
      error_message: entity.error_message,
      sent_at: entity.sent_at,
      created_at: entity.created_at,
    };
  }
}
