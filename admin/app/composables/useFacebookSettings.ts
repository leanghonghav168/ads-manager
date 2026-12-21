export type FacebookTestStatus = 'connected' | 'failed'

export interface FacebookSetting {
  id: number
  name: string
  page_id: string
  page_name: string | null
  page_category: string | null
  page_access_token_masked: string
  has_token: boolean
  app_id: string | null
  app_secret_masked: string | null
  has_app_secret: boolean
  graph_api_version: string
  default_footer: string | null
  is_long_lived_token: boolean
  token_expires_at: string | null
  is_active: boolean
  is_default: boolean
  last_tested_at: string | null
  last_test_status: FacebookTestStatus | null
  last_test_error: string | null
  created_at: string
  updated_at: string
}

export interface FacebookSettingPayload {
  name: string
  page_id: string
  page_access_token?: string
  app_id?: string | null
  app_secret?: string | null
  graph_api_version?: string
  default_footer?: string | null
  is_long_lived_token?: boolean
  token_expires_at?: string | null
  is_active?: boolean
  is_default?: boolean
}

export interface DiscoveredFacebookPage {
  page_id: string
  page_name: string
  page_category: string | null
  fan_count: number | null
  page_access_token: string
}

export interface LongLivedFacebookTokenPayload {
  access_token: string
  app_id?: string | null
  app_secret?: string | null
  setting_id?: number
  graph_api_version?: string
}

export interface LongLivedFacebookTokenResult {
  long_lived_user_token: string
  expires_in: number | null
  pages: DiscoveredFacebookPage[]
}

export interface RenewFacebookTokenPayload {
  access_token: string
  app_id?: string | null
  app_secret?: string | null
  exchange_long_lived?: boolean
  graph_api_version?: string
}

export interface RenewFacebookTokenResult {
  setting: FacebookSetting
  verification: FacebookVerificationResult
  exchanged_long_lived: boolean
  expires_in: number | null
}

export interface FacebookVerificationResult {
  ok: true
  page_id: string
  page_name: string | null
  page_category: string | null
  fan_count: number | null
}

export function useFacebookSettings() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const settings = useState<FacebookSetting[]>('facebook_settings_catalog', () => [])
  const isLoading = useState<boolean>('facebook_settings_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchFacebookSettings(): Promise<FacebookSetting[]> {
    if (!token.value) return settings.value
    isLoading.value = true
    try {
      const res = await $fetch<{ settings: FacebookSetting[] }>(`${apiBaseUrl}/settings/facebook`, {
        headers: authHeaders(),
      })
      settings.value = res.settings
      return res.settings
    } finally {
      isLoading.value = false
    }
  }

  async function createFacebookSetting(payload: FacebookSettingPayload): Promise<FacebookSetting> {
    const res = await $fetch<{ setting: FacebookSetting }>(`${apiBaseUrl}/settings/facebook`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    await fetchFacebookSettings()
    return res.setting
  }

  async function updateFacebookSetting(
    id: number,
    payload: Partial<FacebookSettingPayload>,
  ): Promise<FacebookSetting> {
    const res = await $fetch<{ setting: FacebookSetting }>(
      `${apiBaseUrl}/settings/facebook/${id}`,
      {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      },
    )
    await fetchFacebookSettings()
    return res.setting
  }

  async function toggleFacebookActive(id: number): Promise<FacebookSetting> {
    const res = await $fetch<{ setting: FacebookSetting }>(
      `${apiBaseUrl}/settings/facebook/${id}/toggle-active`,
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

  async function setDefaultFacebook(id: number): Promise<FacebookSetting> {
    const res = await $fetch<{ setting: FacebookSetting }>(
      `${apiBaseUrl}/settings/facebook/${id}/set-default`,
      {
        method: 'PATCH',
        headers: authHeaders(),
      },
    )
    await fetchFacebookSettings()
    return res.setting
  }

  async function testSavedFacebookConnection(
    id: number,
  ): Promise<{ setting: FacebookSetting; verification: FacebookVerificationResult }> {
    const res = await $fetch<{
      setting: FacebookSetting
      verification: FacebookVerificationResult
    }>(`${apiBaseUrl}/settings/facebook/${id}/test`, {
      method: 'POST',
      headers: authHeaders(),
    })
    await fetchFacebookSettings()
    return res
  }

  async function testUnsavedFacebookConnection(
    pageId: string,
    pageAccessToken: string,
    graphApiVersion = 'v27.0',
  ): Promise<FacebookVerificationResult> {
    const res = await $fetch<{ verification: FacebookVerificationResult }>(
      `${apiBaseUrl}/settings/facebook/test-connection`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          page_id: pageId,
          page_access_token: pageAccessToken,
          graph_api_version: graphApiVersion,
        },
      },
    )
    return res.verification
  }

  async function discoverFacebookPages(
    accessToken: string,
    graphApiVersion = 'v27.0',
  ): Promise<DiscoveredFacebookPage[]> {
    const res = await $fetch<{ pages: DiscoveredFacebookPage[] }>(
      `${apiBaseUrl}/settings/facebook/discover-pages`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          access_token: accessToken,
          graph_api_version: graphApiVersion,
        },
      },
    )
    return res.pages
  }

  async function generateLongLivedFacebookTokens(
    payload: LongLivedFacebookTokenPayload,
  ): Promise<LongLivedFacebookTokenResult> {
    return $fetch<LongLivedFacebookTokenResult>(
      `${apiBaseUrl}/settings/facebook/generate-long-lived-token`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
  }

  async function renewFacebookSettingToken(
    id: number,
    payload: RenewFacebookTokenPayload,
  ): Promise<RenewFacebookTokenResult> {
    const res = await $fetch<RenewFacebookTokenResult>(
      `${apiBaseUrl}/settings/facebook/${id}/renew-token`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
    await fetchFacebookSettings()
    return res
  }

  async function sendFacebookTestPost(
    id: number,
    message?: string,
    link?: string | null,
  ): Promise<{ ok: true; post_id: string; setting: FacebookSetting }> {
    const res = await $fetch<{ ok: true; post_id: string; setting: FacebookSetting }>(
      `${apiBaseUrl}/settings/facebook/${id}/send-test`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          ...(message ? { message } : {}),
          ...(link ? { link } : {}),
        },
      },
    )
    await fetchFacebookSettings()
    return res
  }

  async function deleteFacebookSetting(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/settings/facebook/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    settings.value = settings.value.filter((item) => item.id !== id)
  }

  return {
    settings,
    isLoading,
    fetchFacebookSettings,
    createFacebookSetting,
    updateFacebookSetting,
    toggleFacebookActive,
    setDefaultFacebook,
    testSavedFacebookConnection,
    testUnsavedFacebookConnection,
    discoverFacebookPages,
    generateLongLivedFacebookTokens,
    renewFacebookSettingToken,
    sendFacebookTestPost,
    deleteFacebookSetting,
  }
}
