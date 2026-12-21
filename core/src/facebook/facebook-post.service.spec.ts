import type { Repository } from 'typeorm';
import type { OrderItem } from '../order/order-item.entity.js';
import type { Product } from '../product/product.entity.js';
import type { FacebookPost } from './facebook-post.entity.js';
import { FacebookPostService } from './facebook-post.service.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import type { FacebookService } from './facebook.service.js';

describe('FacebookPostService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const sampleSetting: FacebookSetting = {
    id: 1,
    name: 'Main Store Page',
    page_id: '123456789012345',
    page_name: 'Ads Store Official',
    page_category: 'Retail',
    page_access_token_encrypted: 'enc:v1:stub',
    app_id: null,
    app_secret_encrypted: null,
    graph_api_version: 'v22.0',
    default_footer: null,
    is_active: true,
    is_default: true,
    last_tested_at: null,
    last_test_status: 'connected',
    last_test_error: null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  it('publishes a single-photo product post and multi-photo album post via Graph API', async () => {
    const postStore: FacebookPost[] = [];
    let seq = 1;

    const postRepo = {
      find: vi.fn(async () => postStore),
      findOne: vi.fn(async (opts?: { where?: { id?: number } }) =>
        postStore.find((item) => item.id === opts?.where?.id) ?? null,
      ),
      create: vi.fn((data: Partial<FacebookPost>) => data as FacebookPost),
      save: vi.fn(async (entity: FacebookPost) => {
        if (!entity.id) {
          entity.id = seq++;
          entity.created_at = new Date();
          postStore.push(entity);
        }
        return entity;
      }),
      remove: vi.fn(async (entity: FacebookPost) => entity),
    } as unknown as Repository<FacebookPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([
        {
          id: 5,
          name: 'Sniker Shoe',
          image: 'data:image/png;base64,iVBORw0KGgo=',
        } as Product,
      ]),
    } as unknown as Repository<Product>;

    const facebookService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({
        setting: sampleSetting,
        pageAccessToken: 'EAAGm0PX4ZCpsBA1234567890abcdef',
      }),
    } as unknown as FacebookService;

    const fetchMock = vi
      .fn()
      // 1st publish: 1 photo -> /photos
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'photo_1', post_id: '123456789012345_111' }),
      })
      // 2nd publish: 2 photos -> 2 unpublished /photos + 1 /feed
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'media_1' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'media_2' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: '123456789012345_222' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookPostService(postRepo, productRepo, facebookService);

    const single = await service.publish({
      product_id: 5,
      message: 'New Sniker Shoe in stock!',
    });

    expect(single.status).toBe('sent');
    expect(single.facebook_post_id).toBe('123456789012345_111');
    expect(single.image_count).toBe(1);

    const multi = await service.publish({
      product_id: 5,
      message: 'Gallery post!',
      images: [
        'data:image/png;base64,iVBORw0KGgo=',
        'data:image/png;base64,iVBORw0KGgo=',
      ],
    });

    expect(multi.status).toBe('sent');
    expect(multi.facebook_post_id).toBe('123456789012345_222');
    expect(multi.image_count).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('auto-upgrades User Access Token and retries when Graph API rejects unpublished photo post', async () => {
    const postStore: FacebookPost[] = [];
    let seq = 1;

    const postRepo = {
      find: vi.fn(async () => postStore),
      findOne: vi.fn(),
      create: vi.fn((data: Partial<FacebookPost>) => data as FacebookPost),
      save: vi.fn(async (entity: FacebookPost) => {
        if (!entity.id) {
          entity.id = seq++;
          entity.created_at = new Date();
          postStore.push(entity);
        }
        return entity;
      }),
      remove: vi.fn(),
    } as unknown as Repository<FacebookPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([
        {
          id: 5,
          name: 'Sniker Shoe',
          image: 'data:image/png;base64,iVBORw0KGgo=',
        } as Product,
      ]),
    } as unknown as Repository<Product>;

    const mutableSetting = {
      id: sampleSetting.id,
      name: sampleSetting.name,
      page_id: sampleSetting.page_id,
      page_name: sampleSetting.page_name,
      page_category: sampleSetting.page_category,
      page_access_token_encrypted: sampleSetting.page_access_token_encrypted,
      app_id: sampleSetting.app_id,
      app_secret_encrypted: sampleSetting.app_secret_encrypted,
      graph_api_version: sampleSetting.graph_api_version,
      default_footer: sampleSetting.default_footer,
      is_active: sampleSetting.is_active,
      is_default: sampleSetting.is_default,
      last_tested_at: sampleSetting.last_tested_at,
      last_test_status: sampleSetting.last_test_status,
      last_test_error: sampleSetting.last_test_error,
      created_at: sampleSetting.created_at,
      updated_at: sampleSetting.updated_at,
    } as FacebookSetting;
    const resolveAndPersistPageToken = vi.fn(async () => {
      mutableSetting.page_name = 'Ads Store Official';
      return {
        pageAccessToken: 'EAAG-upgraded-page-token',
        upgraded: true,
        verification: {
          ok: true as const,
          page_id: mutableSetting.page_id,
          page_name: 'Ads Store Official',
          page_category: 'Retail',
          fan_count: 100,
        },
      };
    });
    const facebookService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({
        setting: mutableSetting,
        pageAccessToken: 'EAAG-user-token',
      }),
      resolveAndPersistPageToken,
    } as unknown as FacebookService;

    const fetchMock = vi
      .fn()
      // 1st upload fails because token was a User Token on published=false
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message: '(#200) Unpublished posts must be posted to a page as the page itself.',
            code: 200,
          },
        }),
      })
      // After token upgrade, both photos + /feed succeed
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'm1' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'm2' }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: '123456789012345_777' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookPostService(postRepo, productRepo, facebookService);
    const res = await service.publish({
      product_id: 5,
      message: 'Multi photo post',
      images: [
        'data:image/png;base64,iVBORw0KGgo=',
        'data:image/png;base64,iVBORw0KGgo=',
      ],
    });

    expect(res.status).toBe('sent');
    expect(res.facebook_post_id).toBe('123456789012345_777');
    expect(resolveAndPersistPageToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('publishes a single-video post via /{pageId}/videos and rejects video mixed with other media', async () => {
    const postStore: FacebookPost[] = [];
    let seq = 1;

    const postRepo = {
      find: vi.fn(async () => postStore),
      findOne: vi.fn(),
      create: vi.fn((data: Partial<FacebookPost>) => data as FacebookPost),
      save: vi.fn(async (entity: FacebookPost) => {
        if (!entity.id) {
          entity.id = seq++;
          entity.created_at = new Date();
          postStore.push(entity);
        }
        return entity;
      }),
      remove: vi.fn(),
    } as unknown as Repository<FacebookPost>;

    const productRepo = {
      find: vi.fn().mockResolvedValue([
        {
          id: 5,
          name: 'Sniker Shoe',
          image: null,
        } as Product,
      ]),
    } as unknown as Repository<Product>;

    const facebookService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({
        setting: sampleSetting,
        pageAccessToken: 'EAAG-real-page-token',
      }),
    } as unknown as FacebookService;

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 'video_999' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookPostService(postRepo, productRepo, facebookService);
    const videoPost = await service.publish({
      product_id: 5,
      message: 'Watch Sniker Shoe demo!',
      images: ['data:video/mp4;base64,AAAA'],
    });

    expect(videoPost.status).toBe('sent');
    expect(videoPost.facebook_post_id).toBe('video_999');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://graph.facebook.com/v22.0/123456789012345/videos',
      expect.objectContaining({ method: 'POST' }),
    );

    await expect(
      service.publish({
        product_id: 5,
        message: 'Mixed media should reject',
        images: [
          'data:video/mp4;base64,AAAA',
          'data:image/png;base64,iVBORw0KGgo=',
        ],
      }),
    ).rejects.toThrow(/1 video post OR up to 10 photos/i);
  });

  it('fetches likes, comments, shares, and sell stats and posts a comment reply', async () => {
    const storedPost = {
      id: 9,
      facebook_setting_id: 1,
      product_id: 5,
      product_ids: [5],
      product_names: ['Sniker Shoe'],
      product_name: 'Sniker Shoe',
      page_id: '123456789012345',
      page_name: 'Ads Store Official',
      message: 'Buy Sniker Shoe!',
      image_count: 1,
      images: [],
      link: null,
      status: 'sent' as const,
      facebook_post_id: '123456789012345_999',
      likes_count: 0,
      comments_count: 0,
      shares_count: 0,
      engagement_synced_at: null,
      error_message: null,
      sent_at: new Date(),
      created_at: new Date(),
    } as FacebookPost;

    const postRepo = {
      findOne: vi.fn().mockResolvedValue(storedPost),
      save: vi.fn(async (entity: FacebookPost) => entity),
    } as unknown as Repository<FacebookPost>;

    const productRepo = {} as Repository<Product>;

    const orderQb = {
      innerJoin: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getRawMany: vi.fn().mockResolvedValue([
        { order_id: 101, product_id: 5, qty: 2, line_total: 40 },
        { order_id: 102, product_id: 5, qty: 1, line_total: 20 },
      ]),
    };

    const orderItemRepo = {
      createQueryBuilder: vi.fn(() => orderQb),
    } as unknown as Repository<OrderItem>;

    const facebookService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({
        setting: sampleSetting,
        pageAccessToken: 'EAAG-real-page-token',
      }),
    } as unknown as FacebookService;

    const fetchMock = vi
      .fn()
      // 1. summary (likes, comments, shares)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: '123456789012345_999',
          likes: { summary: { total_count: 24 } },
          comments: { summary: { total_count: 2 } },
          shares: { count: 5 },
        }),
      })
      // 2. comments list
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 'comment_1',
              message: 'How much is size 40?',
              from: { id: 'user_1', name: 'Sokha' },
              created_time: '2026-12-21T03:00:00+0000',
              like_count: 1,
              comment_count: 1,
              comments: {
                data: [
                  {
                    id: 'reply_1',
                    message: 'Price is $20!',
                    from: { id: '123456789012345', name: 'Ads Store Official' },
                    created_time: '2026-12-21T03:05:00+0000',
                    like_count: 0,
                  },
                ],
              },
            },
          ],
        }),
      })
      // 3. reply to comment_1
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'reply_2' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookPostService(
      postRepo,
      productRepo,
      facebookService,
      orderItemRepo,
    );

    const engagement = await service.getEngagement(9);
    expect(engagement.likes_count).toBe(24);
    expect(engagement.comments_count).toBe(2);
    expect(engagement.shares_count).toBe(5);
    expect(engagement.sell_stats).toEqual({
      orders_count: 2,
      units_sold: 3,
      revenue: 60,
    });
    expect(engagement.comments).toHaveLength(1);
    expect(engagement.comments[0]?.replies).toHaveLength(1);

    const replyRes = await service.replyToComment(9, 'comment_1', {
      message: 'In stock now, inbox us!',
    });
    expect(replyRes.comment.id).toBe('reply_2');
    expect(replyRes.comment.author_name).toBe('Ads Store Official');
    expect(replyRes.post.comments_count).toBe(3);
  });

  it('resolves raw video IDs and syncs missing Facebook Page feed posts and engagement counts', async () => {
    const storedRows: FacebookPost[] = [
      {
        id: 10,
        facebook_setting_id: 1,
        product_id: 5,
        product_ids: [5],
        product_names: ['Work'],
        product_name: 'Work',
        page_id: '1444871852050266',
        page_name: 'Ads Manager',
        message: '✨ VDO Test',
        image_count: 1,
        images: [],
        link: null,
        status: 'sent',
        facebook_post_id: '1167118512901618',
        likes_count: 0,
        comments_count: 0,
        shares_count: 0,
        engagement_synced_at: null,
        error_message: null,
        sent_at: new Date(),
        created_at: new Date(),
      },
    ];
    let seq = 11;

    const postRepo = {
      find: vi.fn(async () => storedRows),
      findOne: vi.fn(),
      create: vi.fn((data: Partial<FacebookPost>) => data as FacebookPost),
      save: vi.fn(async (entity: FacebookPost) => {
        if (!entity.id) {
          entity.id = seq++;
          entity.created_at = new Date();
          storedRows.push(entity);
        }
        return entity;
      }),
    } as unknown as Repository<FacebookPost>;

    const productRepo = {} as Repository<Product>;
    const facebookService = {
      getDecryptedConfig: vi.fn().mockResolvedValue({
        setting: {
          id: sampleSetting.id,
          name: sampleSetting.name,
          page_id: '1444871852050266',
          page_name: 'Ads Manager',
          page_category: sampleSetting.page_category,
          page_access_token_encrypted: sampleSetting.page_access_token_encrypted,
          app_id: sampleSetting.app_id,
          app_secret_encrypted: sampleSetting.app_secret_encrypted,
          graph_api_version: sampleSetting.graph_api_version,
          default_footer: sampleSetting.default_footer,
          is_active: sampleSetting.is_active,
          is_default: sampleSetting.is_default,
          last_tested_at: sampleSetting.last_tested_at,
          last_test_status: sampleSetting.last_test_status,
          last_test_error: sampleSetting.last_test_error,
          created_at: sampleSetting.created_at,
          updated_at: sampleSetting.updated_at,
        } as FacebookSetting,
        pageAccessToken: 'EAAG-real-page-token',
      }),
    } as unknown as FacebookService;

    const fetchMock = vi
      .fn()
      // 1. /{pageId}/feed
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '1444871852050266_122094533667600146',
              message: '✨ VDO Test',
              created_time: '2026-12-21T04:51:01+0000',
              likes: { summary: { total_count: 0 } },
              comments: { summary: { total_count: 0 } },
            },
            {
              id: '1444871852050266_122094525045600146',
              message: '✨ VDO Test',
              created_time: '2026-12-21T04:38:07+0000',
              likes: { summary: { total_count: 1 } },
              comments: { summary: { total_count: 3 } },
              shares: { count: 2 },
            },
          ],
        }),
      })
      // 2. resolvePagePostIdForVideo for row #10 (1167118512901618 -> 122094533667600146)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: '1167118512901618',
          post_id: '122094533667600146',
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookPostService(postRepo, productRepo, facebookService);
    const res = await service.syncFromPage();

    expect(res.synced).toBe(1);
    expect(res.imported).toBe(1);
    expect(storedRows[0]?.facebook_post_id).toBe('1444871852050266_122094533667600146');
    expect(storedRows[1]?.facebook_post_id).toBe('1444871852050266_122094525045600146');
    expect(storedRows[1]?.comments_count).toBe(3);
    expect(storedRows[1]?.likes_count).toBe(1);
    expect(storedRows[1]?.shares_count).toBe(2);
  });
});
