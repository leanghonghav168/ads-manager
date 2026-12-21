import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import type { Repository } from 'typeorm';
import { encryptSecret } from '../common/utils/secret-crypto.util.js';
import type { FacebookLiveGateway } from './facebook-live.gateway.js';
import { FacebookLiveService, type FacebookWebhookPayload } from './facebook-live.service.js';
import type { FacebookPost } from './facebook-post.entity.js';
import type { FacebookPostService } from './facebook-post.service.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import type { FacebookService } from './facebook.service.js';

describe('FacebookLiveService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN;
    delete process.env.FACEBOOK_APP_SECRET;
  });

  function createService(overrides?: {
    settings?: FacebookSetting[];
    post?: FacebookPost | null;
    decryptionResult?: { setting: FacebookSetting; pageAccessToken: string };
  }) {
    const facebookRepoFind = vi.fn().mockResolvedValue(overrides?.settings ?? []);
    const facebookRepository = {
      find: facebookRepoFind,
    } as unknown as Repository<FacebookSetting>;

    const postFindOne = vi.fn().mockResolvedValue(overrides?.post ?? null);
    const postSave = vi.fn(async (entity: FacebookPost) => entity);
    const postRepository = {
      findOne: postFindOne,
      save: postSave,
    } as unknown as Repository<FacebookPost>;

    const getDecryptedConfig = vi.fn().mockResolvedValue(
      overrides?.decryptionResult ?? {
        setting: {
          id: 1,
          name: 'Ads Manager Page',
          page_id: '123456789012345',
          page_name: 'Ads Manager',
          graph_api_version: 'v27.0',
        } as FacebookSetting,
        pageAccessToken: 'EAAGm0PX4ZCpsBA1234567890abcdef',
      },
    );
    const facebookService = {
      getDecryptedConfig,
    } as unknown as FacebookService;

    const getEngagement = vi.fn().mockResolvedValue({
      likes_count: 10,
      comments_count: 3,
      shares_count: 1,
      comments: [],
    });
    const facebookPostService = {
      getEngagement,
    } as unknown as FacebookPostService;

    const registerHandlers = vi.fn();
    const emitPostComment = vi.fn();
    const emitPostEngagement = vi.fn();
    const emitLiveComment = vi.fn();
    const emitLiveReply = vi.fn();
    const emitLiveStatus = vi.fn();

    const gateway = {
      registerHandlers,
      emitPostComment,
      emitPostEngagement,
      emitLiveComment,
      emitLiveReply,
      emitLiveStatus,
    } as unknown as FacebookLiveGateway;

    const service = new FacebookLiveService(
      facebookRepository,
      postRepository,
      facebookService,
      facebookPostService,
      gateway,
    );

    return {
      service,
      mocks: {
        facebookRepoFind,
        postFindOne,
        postSave,
        getDecryptedConfig,
        getEngagement,
        registerHandlers,
        emitPostComment,
        emitPostEngagement,
        emitLiveComment,
        emitLiveReply,
        emitLiveStatus,
      },
    };
  }

  it('verifies Meta webhook subscription challenge when verify token matches and rejects mismatches', () => {
    process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN = 'custom-verify-token';
    const { service } = createService();

    expect(service.getWebhookConfig()).toEqual({
      webhook_path: '/webhooks/facebook',
      verify_token: 'custom-verify-token',
    });

    expect(
      service.verifyWebhookSubscription('subscribe', 'custom-verify-token', 'challenge_123'),
    ).toBe('challenge_123');

    expect(() =>
      service.verifyWebhookSubscription('subscribe', 'wrong-token', 'challenge_123'),
    ).toThrow(ForbiddenException);
  });

  it('validates X-Hub-Signature-256 and dispatches incoming webhook feed comments to post & live rooms', async () => {
    const appSecret = 'meta_app_secret_12345';
    const setting = {
      id: 1,
      name: 'Main Store Page',
      page_id: '100200300400',
      app_secret_encrypted: encryptSecret(appSecret),
    } as FacebookSetting;

    const trackedPost = {
      id: 42,
      facebook_post_id: '100200300400_99887766',
      likes_count: 5,
      comments_count: 2,
      shares_count: 1,
    } as FacebookPost;

    const { service, mocks } = createService({
      settings: [setting],
      post: trackedPost,
    });

    const payload: FacebookWebhookPayload = {
      object: 'page',
      entry: [
        {
          id: '100200300400',
          time: 1797841000,
          changes: [
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'cmt_999',
                parent_id: '100200300400_99887766',
                post_id: '100200300400_99887766',
                video_id: '555444333',
                message: 'Price please! 1 box',
                created_time: 1797841000,
                from: { id: 'usr_1', name: 'Sokha' },
              },
            },
          ],
        },
      ],
    };

    const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
    const validSignature = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;

    await expect(
      service.handleWebhookPayload('sha256=0000000000000000000000000000000000000000000000000000000000000000', rawBody, payload),
    ).rejects.toThrow(ForbiddenException);

    const result = await service.handleWebhookPayload(validSignature, rawBody, payload);
    expect(result).toEqual({ received: true, processed_events: 1 });
    expect(mocks.postSave).toHaveBeenCalledTimes(1);
    expect(trackedPost.comments_count).toBe(3);

    expect(mocks.emitLiveComment).toHaveBeenCalledWith(
      undefined,
      '100200300400_99887766',
      expect.objectContaining({
        id: 'cmt_999',
        message: 'Price please! 1 box',
        author_name: 'Sokha',
        targetObjectId: '100200300400_99887766',
      }),
    );
    expect(mocks.emitLiveComment).toHaveBeenCalledWith(
      undefined,
      '555444333',
      expect.objectContaining({
        id: 'cmt_999',
        targetObjectId: '555444333',
      }),
    );
    expect(mocks.emitPostComment).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        postId: 42,
        type: 'comment',
        comment: expect.objectContaining({ id: 'cmt_999', author_name: 'Sokha' }),
      }),
    );
    expect(mocks.emitPostEngagement).toHaveBeenCalledWith(42, {
      postId: 42,
      likes_count: 5,
      comments_count: 3,
      shares_count: 1,
    });
  });

  it('replies to a live comment and hides/unhides comments via Graph API', async () => {
    const { service, mocks } = createService();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'reply_123' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const replyResult = await service.replyToLiveComment(
      'cmt_100',
      { facebook_setting_id: 1, message: 'Thank you! Sent to DM.' },
      'live_777',
    );

    expect(replyResult.comment).toMatchObject({
      id: 'reply_123',
      message: 'Thank you! Sent to DM.',
      author_name: 'Ads Manager',
      author_id: '123456789012345',
    });
    expect(mocks.emitLiveReply).toHaveBeenCalledWith(
      1,
      'live_777',
      expect.objectContaining({
        parentCommentId: 'cmt_100',
        reply: expect.objectContaining({ id: 'reply_123' }),
      }),
    );

    const hideResult = await service.hideComment('cmt_100', {
      facebook_setting_id: 1,
      is_hidden: true,
    });
    expect(hideResult).toEqual({
      ok: true,
      comment_id: 'cmt_100',
      is_hidden: true,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://graph.facebook.com/v27.0/cmt_100/comments',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://graph.facebook.com/v27.0/cmt_100',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ is_hidden: true }),
      }),
    );

    await expect(
      service.hideComment('invalid/comment', { is_hidden: true }),
    ).rejects.toThrow(BadRequestException);
  });
});
