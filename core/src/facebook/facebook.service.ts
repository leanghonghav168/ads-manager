import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { decryptSecret, encryptSecret, maskSecret } from '../common/utils/secret-crypto.util.js';
import {
  callFacebookGraphApi,
  DEFAULT_GRAPH_API_VERSION,
  isFacebookPageTokenError,
} from './facebook-api.util.js';
import type {
  CreateFacebookSettingDto,
  GenerateLongLivedFacebookTokenDto,
  RenewFacebookTokenDto,
  UpdateFacebookSettingDto,
} from './facebook.dto.js';
import {
  FacebookSetting,
  type FacebookTestStatus,
} from './facebook-setting.entity.js';

export interface FacebookSettingResponse {
  id: number;
  name: string;
  page_id: string;
  page_name: string | null;
  page_category: string | null;
  page_access_token_masked: string;
  has_token: boolean;
  app_id: string | null;
  app_secret_masked: string | null;
  has_app_secret: boolean;
  graph_api_version: string;
  default_footer: string | null;
  is_long_lived_token: boolean;
  token_expires_at: Date | null;
  is_active: boolean;
  is_default: boolean;
  last_tested_at: Date | null;
  last_test_status: FacebookTestStatus | null;
  last_test_error: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface FacebookVerificationResult {
  ok: true;
  page_id: string;
  page_name: string | null;
  page_category: string | null;
  fan_count: number | null;
}

export interface DiscoveredFacebookPage {
  page_id: string;
  page_name: string;
  page_category: string | null;
  fan_count: number | null;
  page_access_token: string;
}

export interface LongLivedFacebookTokenResult {
  long_lived_user_token: string;
  expires_in: number | null;
  pages: DiscoveredFacebookPage[];
}

export interface RenewFacebookTokenResult {
  setting: FacebookSettingResponse;
  verification: FacebookVerificationResult;
  exchanged_long_lived: boolean;
  expires_in: number | null;
}

interface GraphPageInfoResult {
  id: string;
  name?: string;
  category?: string;
  fan_count?: number;
  metadata?: {
    type?: string;
  };
}

interface GraphAccountsResponse {
  data?: Array<{
    id: string;
    name: string;
    category?: string;
    fan_count?: number;
    access_token?: string;
  }>;
}

interface GraphTokenExchangeResult {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
}

interface GraphDebugTokenResult {
  data?: {
    is_valid?: boolean;
    expires_at?: number;
    data_access_expires_at?: number;
    type?: string;
  };
}

interface GraphFeedPostResult {
  id: string;
}

@Injectable()
export class FacebookService {
  constructor(
    @InjectRepository(FacebookSetting)
    private readonly facebookRepository: Repository<FacebookSetting>,
  ) {}

  async findAll(): Promise<FacebookSettingResponse[]> {
    const rows = await this.facebookRepository.find({
      order: { is_default: 'DESC', id: 'ASC' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findById(id: number): Promise<FacebookSettingResponse | null> {
    const row = await this.facebookRepository.findOne({ where: { id } });
    return row ? this.toResponse(row) : null;
  }

  async getDecryptedConfig(
    id?: number,
  ): Promise<{ setting: FacebookSetting; pageAccessToken: string }> {
    const row =
      id !== undefined
        ? await this.facebookRepository.findOne({ where: { id } })
        : ((await this.facebookRepository.findOne({
            where: { is_active: true, is_default: true },
          })) ??
          (await this.facebookRepository.findOne({
            where: { is_active: true },
            order: { id: 'ASC' },
          })));

    if (!row) {
      throw new NotFoundException('No active Facebook Page configuration found.');
    }

    return {
      setting: row,
      pageAccessToken: decryptSecret(row.page_access_token_encrypted),
    };
  }

  async create(dto: CreateFacebookSettingDto): Promise<FacebookSettingResponse> {
    const name = dto.name.trim();
    await this.ensureUniqueName(name);

    const existingCount = await this.facebookRepository.count();
    const shouldBeDefault = dto.is_default || existingCount === 0;
    if (shouldBeDefault) {
      await this.clearDefaultFlag();
    }

    const entity = this.facebookRepository.create({
      name,
      page_id: dto.page_id.trim(),
      page_name: null,
      page_category: null,
      page_access_token_encrypted: encryptSecret(dto.page_access_token.trim()),
      app_id: dto.app_id ?? null,
      app_secret_encrypted: dto.app_secret ? encryptSecret(dto.app_secret.trim()) : null,
      graph_api_version: dto.graph_api_version || DEFAULT_GRAPH_API_VERSION,
      default_footer: dto.default_footer?.trim() || null,
      is_long_lived_token: dto.is_long_lived_token ?? false,
      token_expires_at: dto.token_expires_at ? new Date(dto.token_expires_at) : null,
      is_active: dto.is_active ?? true,
      is_default: shouldBeDefault,
      last_tested_at: null,
      last_test_status: null,
      last_test_error: null,
    });

    const saved = await this.facebookRepository.save(entity);
    return this.toResponse(saved);
  }

  async update(id: number, dto: UpdateFacebookSettingDto): Promise<FacebookSettingResponse> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    if (dto.name !== undefined) {
      const nextName = dto.name.trim();
      await this.ensureUniqueName(nextName, id);
      existing.name = nextName;
    }

    let credentialsChanged = false;
    const nextToken = dto.page_access_token?.trim();
    if (nextToken) {
      existing.page_access_token_encrypted = encryptSecret(nextToken);
      credentialsChanged = true;
    }

    if (dto.page_id !== undefined && dto.page_id.trim() !== existing.page_id) {
      existing.page_id = dto.page_id.trim();
      credentialsChanged = true;
    }

    if (
      dto.graph_api_version !== undefined &&
      dto.graph_api_version !== existing.graph_api_version
    ) {
      existing.graph_api_version = dto.graph_api_version;
      credentialsChanged = true;
    }

    if (credentialsChanged) {
      existing.page_name = null;
      existing.page_category = null;
      existing.last_test_status = null;
      existing.last_test_error = null;
      existing.last_tested_at = null;
      if (dto.is_long_lived_token === undefined) {
        existing.is_long_lived_token = false;
      }
      if (dto.token_expires_at === undefined) {
        existing.token_expires_at = null;
      }
    }

    if (dto.is_long_lived_token !== undefined) {
      existing.is_long_lived_token = dto.is_long_lived_token;
    }

    if (dto.token_expires_at !== undefined) {
      existing.token_expires_at = dto.token_expires_at ? new Date(dto.token_expires_at) : null;
    }

    if (dto.app_id !== undefined) {
      existing.app_id = dto.app_id;
    }

    if (dto.app_secret !== undefined) {
      if (dto.app_secret === null) {
        existing.app_secret_encrypted = null;
      } else if (dto.app_secret.trim() !== '') {
        existing.app_secret_encrypted = encryptSecret(dto.app_secret.trim());
      }
    }

    if (dto.default_footer !== undefined) {
      existing.default_footer = dto.default_footer ? dto.default_footer.trim() : null;
    }

    if (dto.is_active !== undefined) {
      existing.is_active = dto.is_active;
    }

    if (dto.is_default === true) {
      await this.clearDefaultFlag(id);
      existing.is_default = true;
    } else if (dto.is_default === false) {
      existing.is_default = false;
    }

    const saved = await this.facebookRepository.save(existing);
    return this.toResponse(saved);
  }

  async toggleActive(id: number): Promise<FacebookSettingResponse> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    existing.is_active = !existing.is_active;
    const saved = await this.facebookRepository.save(existing);
    return this.toResponse(saved);
  }

  async setDefault(id: number): Promise<FacebookSettingResponse> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    await this.clearDefaultFlag(id);
    existing.is_default = true;
    const saved = await this.facebookRepository.save(existing);
    return this.toResponse(saved);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    await this.facebookRepository.remove(existing);
    return { success: true };
  }

  private async inspectGraphTokenOwner(
    token: string,
    graphApiVersion: string,
  ): Promise<GraphPageInfoResult> {
    return callFacebookGraphApi<GraphPageInfoResult>(
      'me?fields=id,name',
      token,
      { method: 'GET' },
      graphApiVersion,
    );
  }

  private async verifyPageNodeDetails(
    info: GraphPageInfoResult,
    token: string,
    targetPageId: string,
    graphApiVersion: string,
  ): Promise<GraphPageInfoResult> {
    const nodeType = info.metadata?.type?.toLowerCase();
    if (nodeType === 'user') {
      throw new BadRequestException(
        `"${info.name || targetPageId}" (${targetPageId}) is a Personal Profile (User), not a Facebook Page. Meta Graph API only allows posting to a Facebook Page.`,
      );
    }

    if (info.category !== undefined || typeof info.fan_count === 'number') {
      return info;
    }

    try {
      const extra = await callFacebookGraphApi<GraphPageInfoResult>(
        'me?fields=category,fan_count',
        token,
        { method: 'GET' },
        graphApiVersion,
      );
      return {
        ...info,
        category: extra.category,
        fan_count: extra.fan_count,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('nonexisting field')) {
        throw new BadRequestException(
          `"${info.name || targetPageId}" (${targetPageId}) is a Personal Profile, not a Facebook Page. Meta Graph API only allows posting to a Facebook Page.`,
        );
      }
      throw err;
    }
  }

  async verifyCredentials(
    pageId: string,
    pageAccessToken: string,
    graphApiVersion = DEFAULT_GRAPH_API_VERSION,
  ): Promise<FacebookVerificationResult> {
    const targetPageId = pageId.trim();
    const token = pageAccessToken.trim();

    const rawInfo = await this.inspectGraphTokenOwner(token, graphApiVersion);

    if (rawInfo.id !== targetPageId) {
      throw new BadRequestException(
        `This token belongs to "${rawInfo.name || rawInfo.id}" (ID: ${rawInfo.id}), not Facebook Page ${targetPageId}. Use a Page Access Token for Page ${targetPageId} (via "Find Pages" or Graph API Explorer → Page Access Tokens), not a User Access Token.`,
      );
    }

    const info = await this.verifyPageNodeDetails(
      rawInfo,
      token,
      targetPageId,
      graphApiVersion,
    );

    return {
      ok: true,
      page_id: info.id || targetPageId,
      page_name: info.name ?? null,
      page_category: info.category ?? null,
      fan_count: typeof info.fan_count === 'number' ? info.fan_count : null,
    };
  }

  async discoverPages(
    accessToken: string,
    graphApiVersion = DEFAULT_GRAPH_API_VERSION,
  ): Promise<DiscoveredFacebookPage[]> {
    const res = await callFacebookGraphApi<GraphAccountsResponse>(
      'me/accounts?fields=id,name,access_token&limit=100',
      accessToken.trim(),
      { method: 'GET' },
      graphApiVersion,
    );

    const pages = (res.data ?? [])
      .filter((page) => Boolean(page.id && page.access_token))
      .map((page) => ({
        page_id: page.id,
        page_name: page.name,
        page_category: page.category ?? null,
        fan_count: typeof page.fan_count === 'number' ? page.fan_count : null,
        page_access_token: page.access_token!,
      }));

    if (pages.length === 0) {
      throw new BadRequestException(
        'No Facebook Pages found for this token. Create a Facebook Page (not a Personal Profile) and grant pages_show_list, pages_read_engagement, and pages_manage_posts permissions.',
      );
    }

    return pages;
  }

  private async exchangeShortLivedUserToken(
    shortLivedToken: string,
    appId: string,
    appSecret: string,
    graphApiVersion: string,
  ): Promise<{ accessToken: string; expiresIn: number | null }> {
    const params = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortLivedToken.trim(),
    });

    const exchanged = await callFacebookGraphApi<GraphTokenExchangeResult>(
      `oauth/access_token?${params.toString()}`,
      null,
      { method: 'GET' },
      graphApiVersion,
    );

    const longLivedUserToken = exchanged.access_token?.trim();
    if (!longLivedUserToken) {
      throw new BadRequestException(
        'Facebook OAuth did not return a long-lived access token. Check your App ID, App Secret, and User Token.',
      );
    }

    return {
      accessToken: longLivedUserToken,
      expiresIn: typeof exchanged.expires_in === 'number' ? exchanged.expires_in : null,
    };
  }

  private async inspectTokenExpiry(
    token: string,
    appId: string | null,
    appSecret: string | null,
    graphApiVersion: string,
  ): Promise<{ isLongLived: boolean; expiresAt: Date | null } | null> {
    if (!appId || !appSecret) return null;
    try {
      const params = new URLSearchParams({
        input_token: token.trim(),
        access_token: `${appId.trim()}|${appSecret.trim()}`,
      });
      const res = await callFacebookGraphApi<GraphDebugTokenResult>(
        `debug_token?${params.toString()}`,
        null,
        { method: 'GET' },
        graphApiVersion,
      );
      const expiresAtUnix = res.data?.expires_at;
      if (expiresAtUnix === 0) {
        return { isLongLived: true, expiresAt: null };
      }
      if (typeof expiresAtUnix === 'number' && expiresAtUnix > 0) {
        return {
          isLongLived: expiresAtUnix * 1000 - Date.now() > 7 * 24 * 60 * 60 * 1000,
          expiresAt: new Date(expiresAtUnix * 1000),
        };
      }
    } catch {
      // debug_token is optional metadata
    }
    return null;
  }

  /**
   * Exchanges a short-lived User Token + App ID + App Secret for a ~60-day
   * User Token, then fetches /me/accounts so returned Page tokens never expire.
   */
  async generateLongLivedPageTokens(
    dto: GenerateLongLivedFacebookTokenDto,
  ): Promise<LongLivedFacebookTokenResult> {
    let appId = dto.app_id?.trim() || '';
    let appSecret = dto.app_secret?.trim() || '';
    let version = dto.graph_api_version || DEFAULT_GRAPH_API_VERSION;

    if (dto.setting_id !== undefined) {
      const existing = await this.facebookRepository.findOne({
        where: { id: dto.setting_id },
      });
      if (!existing) {
        throw new NotFoundException(`Facebook Page setting #${dto.setting_id} not found.`);
      }
      if (!appId && existing.app_id) {
        appId = existing.app_id.trim();
      }
      if (!appSecret && existing.app_secret_encrypted) {
        appSecret = decryptSecret(existing.app_secret_encrypted).trim();
      }
      if (!dto.graph_api_version && existing.graph_api_version) {
        version = existing.graph_api_version;
      }
    }

    if (!appId || !appSecret) {
      throw new BadRequestException(
        'Meta App ID and App Secret are required to generate a long-lived permanent Page token.',
      );
    }

    const exchanged = await this.exchangeShortLivedUserToken(
      dto.access_token,
      appId,
      appSecret,
      version,
    );

    const pages = await this.discoverPages(exchanged.accessToken, version);

    return {
      long_lived_user_token: exchanged.accessToken,
      expires_in: exchanged.expiresIn,
      pages,
    };
  }

  /**
   * Renews an expired or existing Facebook Page setting using a fresh User Token
   * (automatically exchanged for a Permanent Page Token when App ID & Secret exist)
   * or a direct Page Access Token.
   */
  async renewToken(id: number, dto: RenewFacebookTokenDto): Promise<RenewFacebookTokenResult> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    const nextAppId = dto.app_id !== undefined ? dto.app_id?.trim() || null : existing.app_id;
    let nextAppSecret = existing.app_secret_encrypted
      ? decryptSecret(existing.app_secret_encrypted).trim()
      : null;
    if (dto.app_secret !== undefined) {
      if (dto.app_secret === null) {
        nextAppSecret = null;
      } else if (dto.app_secret.trim() !== '') {
        nextAppSecret = dto.app_secret.trim();
      }
    }

    const version =
      dto.graph_api_version || existing.graph_api_version || DEFAULT_GRAPH_API_VERSION;
    const rawToken = dto.access_token.trim();

    if (dto.app_id !== undefined) {
      existing.app_id = nextAppId;
    }
    if (dto.app_secret !== undefined) {
      existing.app_secret_encrypted = nextAppSecret ? encryptSecret(nextAppSecret) : null;
    }
    if (dto.graph_api_version) {
      existing.graph_api_version = version;
    }

    const owner = await this.inspectGraphTokenOwner(rawToken, version);
    let finalPageToken = rawToken;
    let verification: FacebookVerificationResult;
    let exchangedLongLived = false;
    let expiresIn: number | null = null;

    if (owner.id === existing.page_id.trim()) {
      const pageInfo = await this.verifyPageNodeDetails(
        owner,
        rawToken,
        existing.page_id.trim(),
        version,
      );
      verification = {
        ok: true,
        page_id: pageInfo.id || existing.page_id.trim(),
        page_name: pageInfo.name ?? null,
        page_category: pageInfo.category ?? null,
        fan_count: typeof pageInfo.fan_count === 'number' ? pageInfo.fan_count : null,
      };
      const debugInfo = await this.inspectTokenExpiry(rawToken, nextAppId, nextAppSecret, version);
      if (debugInfo) {
        existing.is_long_lived_token = debugInfo.isLongLived;
        existing.token_expires_at = debugInfo.expiresAt;
      } else {
        existing.is_long_lived_token = false;
        existing.token_expires_at = null;
      }
    } else {
      let userTokenForAccounts = rawToken;
      if (dto.exchange_long_lived !== false) {
        if (!nextAppId || !nextAppSecret) {
          throw new BadRequestException(
            'Meta App ID and App Secret are required to exchange an expired User Token into a Long-Lived Permanent Page Token.',
          );
        }
        const exchanged = await this.exchangeShortLivedUserToken(
          rawToken,
          nextAppId,
          nextAppSecret,
          version,
        );
        userTokenForAccounts = exchanged.accessToken;
        exchangedLongLived = true;
        expiresIn = exchanged.expiresIn;
      }

      const pages = await this.discoverPages(userTokenForAccounts, version);
      const matched = pages.find((page) => page.page_id === existing.page_id.trim());
      if (!matched) {
        const available = pages
          .map((page) => `"${page.page_name}" (${page.page_id})`)
          .join(', ');
        throw new BadRequestException(
          `Page ${existing.page_id} was not found for this user token. Available Pages: ${available}.`,
        );
      }

      finalPageToken = matched.page_access_token;
      verification = {
        ok: true,
        page_id: matched.page_id,
        page_name: matched.page_name,
        page_category: matched.page_category,
        fan_count: matched.fan_count,
      };
      existing.is_long_lived_token = exchangedLongLived;
      existing.token_expires_at = null;
    }

    existing.page_access_token_encrypted = encryptSecret(finalPageToken);
    existing.page_name = verification.page_name;
    existing.page_category = verification.page_category;
    existing.last_tested_at = new Date();
    existing.last_test_status = 'connected';
    existing.last_test_error = null;

    const saved = await this.facebookRepository.save(existing);
    return {
      setting: this.toResponse(saved),
      verification,
      exchanged_long_lived: exchangedLongLived,
      expires_in: expiresIn,
    };
  }

  async resolveAndPersistPageToken(
    setting: FacebookSetting,
    currentToken: string,
  ): Promise<{
    pageAccessToken: string;
    upgraded: boolean;
    verification: FacebookVerificationResult;
  }> {
    const targetPageId = setting.page_id.trim();
    const token = currentToken.trim();
    const version = setting.graph_api_version || DEFAULT_GRAPH_API_VERSION;

    const rawInfo = await this.inspectGraphTokenOwner(token, version);

    if (rawInfo.id === targetPageId) {
      const info = await this.verifyPageNodeDetails(
        rawInfo,
        token,
        targetPageId,
        version,
      );

      const verification: FacebookVerificationResult = {
        ok: true,
        page_id: info.id || targetPageId,
        page_name: info.name ?? null,
        page_category: info.category ?? null,
        fan_count: typeof info.fan_count === 'number' ? info.fan_count : null,
      };
      setting.page_name = verification.page_name;
      setting.page_category = verification.page_category;
      setting.last_tested_at = new Date();
      setting.last_test_status = 'connected';
      setting.last_test_error = null;
      await this.facebookRepository.save(setting);

      return { pageAccessToken: token, upgraded: false, verification };
    }

    // Stored token belongs to a User (or a different Page); try exchanging via /me/accounts.
    const accounts = await callFacebookGraphApi<GraphAccountsResponse>(
      'me/accounts?fields=id,name,access_token&limit=100',
      token,
      { method: 'GET' },
      version,
    );

    const matched = (accounts.data ?? []).find(
      (page) => page.id === targetPageId && Boolean(page.access_token),
    );

    if (!matched?.access_token) {
      const available = (accounts.data ?? [])
        .filter((page) => Boolean(page.id))
        .map((page) => `"${page.name}" (${page.id})`)
        .join(', ');
      const detail = available
        ? `Available Pages for this token: ${available}.`
        : 'No manageable Facebook Pages were returned by /me/accounts (ensure this is a Page, not a Personal Profile, and grant pages_show_list + pages_manage_posts).';
      throw new BadRequestException(
        `This token belongs to "${rawInfo.name || rawInfo.id}" (ID: ${rawInfo.id}), not Facebook Page ${targetPageId}. ${detail}`,
      );
    }

    const verification: FacebookVerificationResult = {
      ok: true,
      page_id: matched.id,
      page_name: matched.name ?? null,
      page_category: matched.category ?? null,
      fan_count: typeof matched.fan_count === 'number' ? matched.fan_count : null,
    };
    setting.page_access_token_encrypted = encryptSecret(matched.access_token);
    setting.page_name = verification.page_name;
    setting.page_category = verification.page_category;
    setting.last_tested_at = new Date();
    setting.last_test_status = 'connected';
    setting.last_test_error = null;
    await this.facebookRepository.save(setting);

    return {
      pageAccessToken: matched.access_token,
      upgraded: true,
      verification,
    };
  }

  async testSavedConnection(
    id: number,
  ): Promise<{ setting: FacebookSettingResponse; verification: FacebookVerificationResult }> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    const pageAccessToken = decryptSecret(existing.page_access_token_encrypted);

    try {
      const resolved = await this.resolveAndPersistPageToken(existing, pageAccessToken);
      return {
        setting: this.toResponse(existing),
        verification: resolved.verification,
      };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to connect to Facebook Graph API.';
      existing.last_tested_at = new Date();
      existing.last_test_status = 'failed';
      existing.last_test_error = message;
      await this.facebookRepository.save(existing);
      throw new BadRequestException(message);
    }
  }

  async sendTestPost(
    id: number,
    message?: string,
    link?: string | null,
  ): Promise<{ ok: true; post_id: string; setting: FacebookSettingResponse }> {
    const existing = await this.facebookRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }

    const pageAccessToken = decryptSecret(existing.page_access_token_encrypted);
    const postMessage =
      message?.trim() ||
      `✅ Ads Manager connected to ${existing.page_name || existing.page_id}.`;
    const cleanLink = link?.trim() || null;

    try {
      let created: GraphFeedPostResult;
      try {
        created = await callFacebookGraphApi<GraphFeedPostResult>(
          `${encodeURIComponent(existing.page_id)}/feed`,
          pageAccessToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: postMessage,
              ...(cleanLink ? { link: cleanLink } : {}),
            }),
          },
          existing.graph_api_version,
        );
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : '';
        if (!isFacebookPageTokenError(firstMsg)) {
          throw firstErr;
        }
        const resolved = await this.resolveAndPersistPageToken(existing, pageAccessToken);
        if (!resolved.upgraded) {
          throw firstErr;
        }
        created = await callFacebookGraphApi<GraphFeedPostResult>(
          `${encodeURIComponent(existing.page_id)}/feed`,
          resolved.pageAccessToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: postMessage,
              ...(cleanLink ? { link: cleanLink } : {}),
            }),
          },
          existing.graph_api_version,
        );
      }

      existing.last_tested_at = new Date();
      existing.last_test_status = 'connected';
      existing.last_test_error = null;
      const saved = await this.facebookRepository.save(existing);

      return {
        ok: true,
        post_id: created.id,
        setting: this.toResponse(saved),
      };
    } catch (err: unknown) {
      const errMessage =
        err instanceof Error ? err.message : 'Failed to publish test post to Facebook Page.';
      existing.last_tested_at = new Date();
      existing.last_test_status = 'failed';
      existing.last_test_error = errMessage;
      await this.facebookRepository.save(existing);
      throw new BadRequestException(errMessage);
    }
  }

  private toResponse(entity: FacebookSetting): FacebookSettingResponse {
    let maskedToken = '••••••';
    try {
      maskedToken = maskSecret(decryptSecret(entity.page_access_token_encrypted));
    } catch {
      maskedToken = '••••••';
    }

    let maskedSecret: string | null = null;
    if (entity.app_secret_encrypted) {
      try {
        maskedSecret = maskSecret(decryptSecret(entity.app_secret_encrypted));
      } catch {
        maskedSecret = '••••••';
      }
    }

    return {
      id: entity.id,
      name: entity.name,
      page_id: entity.page_id,
      page_name: entity.page_name,
      page_category: entity.page_category,
      page_access_token_masked: maskedToken,
      has_token: Boolean(entity.page_access_token_encrypted),
      app_id: entity.app_id,
      app_secret_masked: maskedSecret,
      has_app_secret: Boolean(entity.app_secret_encrypted),
      graph_api_version: entity.graph_api_version,
      default_footer: entity.default_footer,
      is_long_lived_token: entity.is_long_lived_token,
      token_expires_at: entity.token_expires_at,
      is_active: entity.is_active,
      is_default: entity.is_default,
      last_tested_at: entity.last_tested_at,
      last_test_status: entity.last_test_status,
      last_test_error: entity.last_test_error,
      created_at: entity.created_at,
      updated_at: entity.updated_at,
    };
  }

  private async ensureUniqueName(name: string, excludeId?: number): Promise<void> {
    const qb = this.facebookRepository
      .createQueryBuilder('facebook_setting')
      .where('LOWER(facebook_setting.name) = LOWER(:name)', { name });

    if (excludeId !== undefined) {
      qb.andWhere('facebook_setting.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`Facebook Page setting "${duplicate.name}" already exists.`);
    }
  }

  private async clearDefaultFlag(excludeId?: number): Promise<void> {
    const qb = this.facebookRepository
      .createQueryBuilder()
      .update(FacebookSetting)
      .set({ is_default: false })
      .where('is_default = :isDefault', { isDefault: true });

    if (excludeId !== undefined) {
      qb.andWhere('id != :excludeId', { excludeId });
    }

    await qb.execute();
  }
}
