import { BadRequestException } from '@nestjs/common';

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

export async function callTelegramApi<T>(
  botToken: string,
  endpoint: string,
  init?: RequestInit,
  timeoutMs = 15000,
): Promise<T> {
  const url = `https://api.telegram.org/bot${botToken}/${endpoint}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : 'Network error';
    throw new BadRequestException(`Failed to reach Telegram API: ${reason}`);
  }

  let payload: TelegramApiResponse<T>;
  try {
    payload = (await response.json()) as TelegramApiResponse<T>;
  } catch {
    throw new BadRequestException(
      `Telegram API returned an invalid response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok || !payload.ok || payload.result === undefined) {
    throw new BadRequestException(
      payload.description || `Telegram API error (HTTP ${response.status}).`,
    );
  }

  return payload.result;
}
