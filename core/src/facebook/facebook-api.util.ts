import { BadRequestException } from '@nestjs/common';

interface FacebookGraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

export const DEFAULT_GRAPH_API_VERSION = 'v27.0';

export function isFacebookPageTokenError(message: string): boolean {
  return (
    message.includes('publish_actions') ||
    message.includes('Unpublished posts must be posted to a page as the page itself')
  );
}

export function isFacebookTokenExpiredError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('session has expired') ||
    lower.includes('token has expired') ||
    lower.includes('error validating access token')
  );
}

export async function callFacebookGraphApi<T>(
  endpoint: string,
  pageAccessToken: string | null,
  init: RequestInit = {},
  graphApiVersion = DEFAULT_GRAPH_API_VERSION,
  timeoutMs = 20_000,
): Promise<T> {
  const version = graphApiVersion.trim() || DEFAULT_GRAPH_API_VERSION;
  const cleanEndpoint = endpoint.replace(/^\/+/, '');
  const url = `https://graph.facebook.com/${version}/${cleanEndpoint}`;

  const headers = new Headers(init.headers);
  if (pageAccessToken) {
    headers.set('Authorization', `Bearer ${pageAccessToken.trim()}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'Network error';
    throw new BadRequestException(`Failed to reach Facebook Graph API: ${reason}`);
  }

  let payload: (T & FacebookGraphErrorPayload) | FacebookGraphErrorPayload;
  try {
    payload = (await response.json()) as T & FacebookGraphErrorPayload;
  } catch {
    throw new BadRequestException(
      `Facebook Graph API returned an invalid response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok || payload.error) {
    const rawMsg =
      payload.error?.message || `Facebook Graph API error (HTTP ${response.status}).`;
    if (isFacebookPageTokenError(rawMsg)) {
      throw new BadRequestException(
        `${rawMsg} — Fix: Make sure you are using a Facebook Page ID (not a Personal Profile ID) AND a Page Access Token (not a User Access Token). Use "Find Pages" in Settings → Facebook Page or GET /me/accounts.`,
      );
    }
    if (payload.error?.code === 190 || isFacebookTokenExpiredError(rawMsg)) {
      throw new BadRequestException(
        `${rawMsg} — Fix: This Facebook token has expired or been invalidated. Click "Renew Token" on this Page in Settings → Facebook Page and paste a new User Token (+ App ID & Secret) to save a fresh Permanent Page Access Token.`,
      );
    }
    if (
      rawMsg.includes('pages_messaging') ||
      rawMsg.includes('outside the allowed window') ||
      payload.error?.error_subcode === 2018278
    ) {
      throw new BadRequestException(
        `${rawMsg} — Fix: Facebook Page Messenger requires pages_messaging + pages_manage_metadata permissions on your Page Access Token, and Meta limits standard replies outside the 24-hour customer message window.`,
      );
    }
    if (
      rawMsg.includes('pages_manage_engagement') ||
      rawMsg.includes('pages_read_user_content') ||
      (payload.error?.code === 200 && rawMsg.toLowerCase().includes('permissions error'))
    ) {
      throw new BadRequestException(
        `${rawMsg} — Fix: Replying to or reading Facebook comments requires pages_manage_engagement and pages_read_user_content permissions. Enable them in Meta App Use Cases, regenerate your token in Graph API Explorer, and update via Settings → Facebook Page → Renew Token.`,
      );
    }
    throw new BadRequestException(rawMsg);
  }

  return payload as T;
}
