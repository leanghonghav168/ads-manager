import type { Repository } from 'typeorm';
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
});
