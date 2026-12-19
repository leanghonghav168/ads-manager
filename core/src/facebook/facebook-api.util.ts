import { BadRequestException } from '@nestjs/common';

interface FacebookGraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

export const DEFAULT_GRAPH_API_VERSION = 'v22.0';

export function isFacebookPageTokenError(message: string): boolean {
  return (
    message.includes('publish_actions') ||
    message.includes('Unpublished posts must be posted to a page as the page itself')
  );
}

export async function callFacebookGraphApi<T>(
  endpoint: string,
  pageAccessToken: string,
  init: RequestInit = {},
  graphApiVersion = DEFAULT_GRAPH_API_VERSION,
): Promise<T> {
  const version = graphApiVersion.trim() || DEFAULT_GRAPH_API_VERSION;
  const cleanEndpoint = endpoint.replace(/^\/+/, '');
  const url = `https://graph.facebook.com/${version}/${cleanEndpoint}`;

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${pageAccessToken.trim()}`);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      signal: AbortSignal.timeout(20000),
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
    throw new BadRequestException(rawMsg);
  }

  return payload as T;
}
