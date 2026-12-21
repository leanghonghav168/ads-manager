import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  decryptSecret,
  encryptSecret,
  maskSecret,
} from '../common/utils/secret-crypto.util.js';
import { createFacebookSettingSchema, updateFacebookSettingSchema } from './facebook.dto.js';
import type { FacebookSetting } from './facebook-setting.entity.js';
import { FacebookService } from './facebook.service.js';

describe('FacebookService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const createQbMock = () => ({
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({ affected: 1 }),
    getOne: vi.fn().mockResolvedValue(null),
  });

  it('validates Facebook Page ID, Page Access Token, and Graph version formats', () => {
    expect(
      createFacebookSettingSchema.safeParse({
        name: 'Main FB Page',
        page_id: '123456789012345',
        page_access_token: 'EAAGm0PX4ZCpsBA1234567890abcdef',
        graph_api_version: 'v22.0',
      }).success,
    ).toBe(true);

    expect(
      createFacebookSettingSchema.safeParse({
        name: 'Bad Page ID',
        page_id: 'not-numeric-id',
        page_access_token: 'EAAGm0PX4ZCpsBA1234567890abcdef',
      }).success,
    ).toBe(false);

    expect(
      createFacebookSettingSchema.safeParse({
        name: 'Short Token',
        page_id: '123456789012345',
        page_access_token: 'short',
      }).success,
    ).toBe(false);

    expect(
      updateFacebookSettingSchema.safeParse({
        name: 'Updated Name',
        page_access_token: '',
      }).success,
    ).toBe(true);
  });

  it('creates a Facebook setting with encrypted token/secret and masked response, rejecting duplicates', async () => {
    const qb = createQbMock();
    const now = new Date();
    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((data: Partial<FacebookSetting>) => data as FacebookSetting),
      save: vi.fn(async (entity: FacebookSetting) =>
        Object.assign(entity, { id: 1, created_at: now, updated_at: now }),
      ),
    } as unknown as Repository<FacebookSetting>;

    const service = new FacebookService(repo);
    const rawToken = 'EAAGm0PX4ZCpsBA1234567890abcdef';
    const rawSecret = 'app_secret_9876543210';

    const created = await service.create({
      name: 'Main Store Page',
      page_id: '123456789012345',
      page_access_token: rawToken,
      app_id: '9988776655',
      app_secret: rawSecret,
      graph_api_version: 'v22.0',
      default_footer: '#ShopNow',
      is_active: true,
      is_default: false,
    });

    expect(created.id).toBe(1);
    expect(created.is_default).toBe(true);
    expect(created.has_token).toBe(true);
    expect(created.has_app_secret).toBe(true);
    expect(created.page_access_token_masked).toBe(maskSecret(rawToken));
    expect(created.app_secret_masked).toBe(maskSecret(rawSecret));
    expect((created as unknown as Record<string, unknown>).page_access_token_encrypted).toBeUndefined();
    expect((created as unknown as Record<string, unknown>).app_secret_encrypted).toBeUndefined();

    qb.getOne.mockResolvedValue({ id: 1, name: 'Main Store Page' });
    await expect(
      service.create({
        name: 'main store page',
        page_id: '555666777888',
        page_access_token: rawToken,
        app_id: null,
        app_secret: null,
        graph_api_version: 'v22.0',
        is_active: true,
        is_default: false,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates, toggles active, sets default, and removes Facebook settings', async () => {
    const qb = createQbMock();
    const stored: FacebookSetting = {
      id: 2,
      name: 'Promo FB Page',
      page_id: '987654321098765',
      page_name: 'Promo Store',
      page_category: 'Shopping & Retail',
      page_access_token_encrypted: encryptSecret('EAAGm0PX4ZCpsBA9876543210abcdef'),
      app_id: null,
      app_secret_encrypted: null,
      graph_api_version: 'v22.0',
      default_footer: null,
      is_active: true,
      is_default: false,
      last_tested_at: new Date(),
      last_test_status: 'connected',
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const findOne = vi.fn().mockResolvedValue(stored);
    const remove = vi.fn(async (entity: FacebookSetting) => entity);
    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      findOne,
      save: vi.fn(async (entity: FacebookSetting) => entity),
      remove,
    } as unknown as Repository<FacebookSetting>;

    const service = new FacebookService(repo);
    const updated = await service.update(2, {
      name: 'Promo FB Page v2',
      default_footer: 'Inbox to order',
    });
    expect(updated.name).toBe('Promo FB Page v2');
    expect(decryptSecret(stored.page_access_token_encrypted)).toBe(
      'EAAGm0PX4ZCpsBA9876543210abcdef',
    );

    const toggled = await service.toggleActive(2);
    expect(toggled.is_active).toBe(false);

    const defaulted = await service.setDefault(2);
    expect(defaulted.is_default).toBe(true);

    await expect(service.remove(2)).resolves.toEqual({ success: true });
    expect(remove).toHaveBeenCalledOnce();

    findOne.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });

  it('verifies Facebook Page connection and publishes a test post', async () => {
    const stored: FacebookSetting = {
      id: 1,
      name: 'Main Store Page',
      page_id: '123456789012345',
      page_name: null,
      page_category: null,
      page_access_token_encrypted: encryptSecret('EAAGm0PX4ZCpsBA1234567890abcdef'),
      app_id: null,
      app_secret_encrypted: null,
      graph_api_version: 'v22.0',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (entity: FacebookSetting) => entity),
    } as unknown as Repository<FacebookSetting>;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: '123456789012345',
          name: 'Ads Store Official',
          category: 'Clothing Store',
          fan_count: 4200,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: '123456789012345_555666777',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookService(repo);
    const tested = await service.testSavedConnection(1);

    expect(tested.verification.page_name).toBe('Ads Store Official');
    expect(tested.verification.page_category).toBe('Clothing Store');
    expect(tested.setting.last_test_status).toBe('connected');

    const sent = await service.sendTestPost(1);
    expect(sent.ok).toBe(true);
    expect(sent.post_id).toBe('123456789012345_555666777');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          error: { message: 'Invalid OAuth access token.', code: 190 },
        }),
      }),
    );

    await expect(service.testSavedConnection(1)).rejects.toThrow(BadRequestException);
    expect(stored.last_test_status).toBe('failed');
    expect(stored.last_test_error).toContain('Invalid OAuth access token.');
    expect(stored.last_test_error).toContain('Renew Token');
  });

  it('rejects User Access Tokens and Personal Profile IDs in verifyCredentials', async () => {
    const repo = {
      findOne: vi.fn(),
      save: vi.fn(),
    } as unknown as Repository<FacebookSetting>;

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: '999888777666',
            name: 'John Personal Account',
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: '999888777666',
            name: 'John Personal Account',
          }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: async () => ({
            error: {
              message: '(#100) Tried accessing nonexisting field (category) on node type (User)',
              code: 100,
            },
          }),
        }),
    );

    const service = new FacebookService(repo);

    await expect(
      service.verifyCredentials('123456789012345', 'EAAB-user-token'),
    ).rejects.toThrow(/User Access Token/i);

    await expect(
      service.verifyCredentials('999888777666', 'EAAB-profile-token'),
    ).rejects.toThrow(/Personal Profile/i);
  });

  it('discovers managed Facebook Pages and rejects when user manages no Pages', async () => {
    const repo = {} as Repository<FacebookSetting>;

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              {
                id: '111222333444',
                name: 'Ads Store Page',
                category: 'Retail Company',
                fan_count: 150,
                access_token: 'EAAG-page-token',
              },
              {
                id: '555666',
                name: 'Missing Token Page',
              },
            ],
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            data: [],
          }),
        }),
    );

    const service = new FacebookService(repo);
    const pages = await service.discoverPages('EAAG-user-token');

    expect(pages).toEqual([
      {
        page_id: '111222333444',
        page_name: 'Ads Store Page',
        page_category: 'Retail Company',
        fan_count: 150,
        page_access_token: 'EAAG-page-token',
      },
    ]);

    await expect(service.discoverPages('EAAG-user-token')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('auto-upgrades a saved User Access Token to a Page Access Token when test/send fails with page-token error', async () => {
    const stored: FacebookSetting = {
      id: 10,
      name: 'Main Store Page',
      page_id: '123456789012345',
      page_name: null,
      page_category: null,
      page_access_token_encrypted: encryptSecret('EAAG-old-user-token'),
      app_id: null,
      app_secret_encrypted: null,
      graph_api_version: 'v22.0',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (entity: FacebookSetting) => entity),
    } as unknown as Repository<FacebookSetting>;

    const fetchMock = vi
      .fn()
      // 1st call: sendTestPost -> /feed rejects with unpublished/publish_actions error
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
      // 2nd call: resolveAndPersistPageToken -> /me (User Token)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: '999888777666',
          name: 'Store Owner',
        }),
      })
      // 3rd call: resolveAndPersistPageToken -> /me/accounts returns matching Page Token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '123456789012345',
              name: 'Ads Store Official',
              category: 'Retail Company',
              fan_count: 500,
              access_token: 'EAAG-real-page-token',
            },
          ],
        }),
      })
      // 4th call: retried /feed succeeds with upgraded Page Access Token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: '123456789012345_999888' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookService(repo);
    const res = await service.sendTestPost(10);

    expect(res.ok).toBe(true);
    expect(res.post_id).toBe('123456789012345_999888');
    expect(stored.page_name).toBe('Ads Store Official');
    expect(decryptSecret(stored.page_access_token_encrypted)).toBe('EAAG-real-page-token');
  });

  it('re-verifies a saved Page Access Token cleanly without metadata=1 even if category is empty', async () => {
    const stored: FacebookSetting = {
      id: 11,
      name: 'NPE Page',
      page_id: '1444871852050266',
      page_name: null,
      page_category: null,
      page_access_token_encrypted: encryptSecret('EAAG-npe-page-token'),
      app_id: null,
      app_secret_encrypted: null,
      graph_api_version: 'v22.0',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (entity: FacebookSetting) => entity),
    } as unknown as Repository<FacebookSetting>;

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        // me?fields=id,name returns Page ID without metadata
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: '1444871852050266',
            name: 'Ads Manager',
          }),
        })
        // me?fields=category,fan_count returns 200 even when category is omitted on the Page
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: '1444871852050266',
          }),
        }),
    );

    const service = new FacebookService(repo);
    const result = await service.testSavedConnection(11);

    expect(result.verification.ok).toBe(true);
    expect(result.verification.page_name).toBe('Ads Manager');
    expect(result.verification.page_category).toBeNull();
    expect(result.setting.last_test_status).toBe('connected');
    expect(result.setting.last_test_error).toBeNull();
  });

  it('exchanges a short-lived User Token + App ID + App Secret for permanent Page tokens', async () => {
    const stored: FacebookSetting = {
      id: 12,
      name: 'Ads Manager',
      page_id: '1444871852050266',
      page_name: 'Ads Manager',
      page_category: null,
      page_access_token_encrypted: encryptSecret('EAAG-old-token'),
      app_id: '112233445566',
      app_secret_encrypted: encryptSecret('stored_app_secret_123'),
      graph_api_version: 'v22.0',
      default_footer: null,
      is_active: true,
      is_default: true,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(stored),
    } as unknown as Repository<FacebookSetting>;

    const fetchMock = vi
      .fn()
      // 1st exchange: oauth/access_token -> long-lived user token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'EAAG-long-lived-user-token',
          token_type: 'bearer',
          expires_in: 5184000,
        }),
      })
      // me/accounts with long-lived user token -> permanent Page token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '1444871852050266',
              name: 'Ads Manager',
              access_token: 'EAAG-permanent-page-token',
            },
          ],
        }),
      })
      // 2nd exchange using setting_id fallback for stored app_id & app_secret
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'EAAG-long-lived-user-token-2',
          token_type: 'bearer',
          expires_in: 5184000,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '1444871852050266',
              name: 'Ads Manager',
              access_token: 'EAAG-permanent-page-token-2',
            },
          ],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookService(repo);

    await expect(
      service.generateLongLivedPageTokens({
        access_token: 'EAAG-short-lived-user-token',
        graph_api_version: 'v22.0',
      }),
    ).rejects.toThrow(BadRequestException);

    const res = await service.generateLongLivedPageTokens({
      access_token: 'EAAG-short-lived-user-token',
      app_id: '112233445566',
      app_secret: 'app_secret_xyz123',
      graph_api_version: 'v22.0',
    });

    expect(res.long_lived_user_token).toBe('EAAG-long-lived-user-token');
    expect(res.expires_in).toBe(5184000);
    expect(res.pages).toEqual([
      {
        page_id: '1444871852050266',
        page_name: 'Ads Manager',
        page_category: null,
        fan_count: null,
        page_access_token: 'EAAG-permanent-page-token',
      },
    ]);

    const resFromSaved = await service.generateLongLivedPageTokens({
      access_token: 'EAAG-short-lived-user-token',
      setting_id: 12,
      graph_api_version: 'v22.0',
    });
    expect(resFromSaved.pages[0]?.page_access_token).toBe('EAAG-permanent-page-token-2');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('renews an expired setting by exchanging a User Token into a Permanent Page Token', async () => {
    const expiredSetting: FacebookSetting = {
      id: 15,
      name: 'Ads Manager',
      page_id: '1444871852050266',
      page_name: 'Ads Manager',
      page_category: null,
      page_access_token_encrypted: encryptSecret('EAAG-expired-token'),
      app_id: '112233445566',
      app_secret_encrypted: encryptSecret('saved_secret_123'),
      graph_api_version: 'v27.0',
      default_footer: null,
      is_long_lived_token: false,
      token_expires_at: new Date('2025-01-01T00:00:00.000Z'),
      is_active: true,
      is_default: true,
      last_tested_at: new Date(),
      last_test_status: 'failed',
      last_test_error: 'Error validating access token: Session has expired.',
      created_at: new Date(),
      updated_at: new Date(),
    };

    const repo = {
      findOne: vi.fn().mockResolvedValue(expiredSetting),
      save: vi.fn(async (entity: FacebookSetting) => entity),
    } as unknown as Repository<FacebookSetting>;

    const fetchMock = vi
      .fn()
      // me?fields=id,name -> user token (different ID)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: '999888777666', name: 'Owner' }),
      })
      // oauth/access_token -> long-lived user token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          access_token: 'EAAG-long-lived-user',
          token_type: 'bearer',
          expires_in: 5184000,
        }),
      })
      // me/accounts -> permanent Page token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '1444871852050266',
              name: 'Ads Manager',
              access_token: 'EAAG-new-permanent-page-token',
            },
          ],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const service = new FacebookService(repo);
    const result = await service.renewToken(15, {
      access_token: 'EAAG-fresh-user-token',
      exchange_long_lived: true,
    });

    expect(result.exchanged_long_lived).toBe(true);
    expect(result.expires_in).toBe(5184000);
    expect(result.setting.last_test_status).toBe('connected');
    expect(result.setting.last_test_error).toBeNull();
    expect(result.setting.is_long_lived_token).toBe(true);
    expect(result.setting.token_expires_at).toBeNull();
    expect(decryptSecret(expiredSetting.page_access_token_encrypted)).toBe(
      'EAAG-new-permanent-page-token',
    );
  });
});
