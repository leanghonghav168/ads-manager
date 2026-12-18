export type TelegramParseMode = 'HTML' | 'MarkdownV2'
export type TelegramTestStatus = 'connected' | 'failed'

export interface TelegramSetting {
  id: number
  name: string
  bot_token_masked: string
  has_token: boolean
  channel_id: string
  channel_title: string | null
  bot_username: string | null
  parse_mode: TelegramParseMode
  default_footer: string | null
  is_active: boolean
  is_default: boolean
  last_tested_at: string | null
  last_test_status: TelegramTestStatus | null
  last_test_error: string | null
  created_at: string
  updated_at: string
}

export interface TelegramSettingPayload {
  name: string
  bot_token?: string
  channel_id: string
  parse_mode?: TelegramParseMode
  default_footer?: string | null
  is_active?: boolean
  is_default?: boolean
}

export interface TelegramVerificationResult {
  ok: true
  bot_username: string
  bot_name: string
  channel_id: string
  channel_title: string | null
  channel_type: string
}

export function useTelegramSettings() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const settings = useState<TelegramSetting[]>('telegram_settings_catalog', () => [])
  const isLoading = useState<boolean>('telegram_settings_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchTelegramSettings(): Promise<TelegramSetting[]> {
    if (!token.value) return settings.value
    isLoading.value = true
    try {
      const res = await $fetch<{ settings: TelegramSetting[] }>(`${apiBaseUrl}/settings/telegram`, {
        headers: authHeaders(),
      })
      settings.value = res.settings
      return res.settings
    } finally {
      isLoading.value = false
    }
  }

  async function createTelegramSetting(payload: TelegramSettingPayload): Promise<TelegramSetting> {
    const res = await $fetch<{ setting: TelegramSetting }>(`${apiBaseUrl}/settings/telegram`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    await fetchTelegramSettings()
    return res.setting
  }

  async function updateTelegramSetting(
    id: number,
    payload: Partial<TelegramSettingPayload>,
  ): Promise<TelegramSetting> {
    const res = await $fetch<{ setting: TelegramSetting }>(
      `${apiBaseUrl}/settings/telegram/${id}`,
      {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      },
    )
    await fetchTelegramSettings()
    return res.setting
  }

  async function toggleTelegramActive(id: number): Promise<TelegramSetting> {
    const res = await $fetch<{ setting: TelegramSetting }>(
      `${apiBaseUrl}/settings/telegram/${id}/toggle-active`,
      {
        method: 'PATCH',
        headers: authHeaders(),
      },
    )
    const index = settings.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      settings.value[index] = res.setting
    }
    return res.setting
  }

  async function setDefaultTelegram(id: number): Promise<TelegramSetting> {
    const res = await $fetch<{ setting: TelegramSetting }>(
      `${apiBaseUrl}/settings/telegram/${id}/set-default`,
      {
        method: 'PATCH',
        headers: authHeaders(),
      },
    )
    await fetchTelegramSettings()
    return res.setting
  }

  async function testUnsavedTelegramConnection(
    botToken: string,
    channelId: string,
  ): Promise<TelegramVerificationResult> {
    const res = await $fetch<{ verification: TelegramVerificationResult }>(
      `${apiBaseUrl}/settings/telegram/test-connection`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          bot_token: botToken,
          channel_id: channelId,
        },
      },
    )
    return res.verification
  }

  async function testSavedTelegramConnection(
    id: number,
  ): Promise<{ setting: TelegramSetting; verification: TelegramVerificationResult }> {
    const res = await $fetch<{
      setting: TelegramSetting
      verification: TelegramVerificationResult
    }>(`${apiBaseUrl}/settings/telegram/${id}/test`, {
      method: 'POST',
      headers: authHeaders(),
    })
    const index = settings.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      settings.value[index] = res.setting
    }
    return res
  }

  async function sendTelegramTestMessage(
    id: number,
    message?: string,
  ): Promise<{ ok: true; message_id: number; setting: TelegramSetting }> {
    const res = await $fetch<{
      ok: true
      message_id: number
      setting: TelegramSetting
    }>(`${apiBaseUrl}/settings/telegram/${id}/send-test`, {
      method: 'POST',
      headers: authHeaders(),
      body: message ? { message } : {},
    })
    const index = settings.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      settings.value[index] = res.setting
    }
    return res
  }

  async function deleteTelegramSetting(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/settings/telegram/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    settings.value = settings.value.filter((item) => item.id !== id)
  }

  return {
    settings,
    isLoading,
    fetchTelegramSettings,
    createTelegramSetting,
    updateTelegramSetting,
    toggleTelegramActive,
    setDefaultTelegram,
    testUnsavedTelegramConnection,
    testSavedTelegramConnection,
    sendTelegramTestMessage,
    deleteTelegramSetting,
  }
}
