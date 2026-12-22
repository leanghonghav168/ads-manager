export type ExpiryStatus = 'expired' | 'expiring_soon' | 'fresh' | 'none'

export interface StockBatchDTO {
  id: number
  product_max_option_id: number
  qty_in: number
  qty_remaining: number
  stock_in_date: string
  expired_date: string | null
  note: string | null
  expiry_status: ExpiryStatus
  days_until_expiry: number | null
  created_at: string
}

export interface ProductMaxOptionSelection {
  variant_id: number | null
  option_id: number | null
  option_name: string
  variant_name: string
  price: number
}

export interface ProductMaxOptionDTO {
  id: number
  product_id: number
  product_name: string
  product_image: string
  product_base_price: number
  product_discount: number
  sku: string | null
  label: string
  combination_key: string
  selected_options: ProductMaxOptionSelection[]
  stock: number
  sellable_stock: number
  expired_stock: number
  expiring_soon_stock: number
  stock_in_date: string | null
  expired_date: string | null
  next_expired_date: string | null
  expiry_status: ExpiryStatus
  days_until_expiry: number | null
  batches: StockBatchDTO[]
  calculated_price: number
  total_price: number
  is_custom_price: boolean
}

export interface StockInItemPayload {
  product_max_option_id: number
  qty: number
  stock_in_date?: string
  expired_date?: string | null
  note?: string | null
}

export interface StockInPayload {
  items: StockInItemPayload[]
}

export interface StockInResult {
  updated_count: number
  max_options: ProductMaxOptionDTO[]
}

export interface UpdateStockBatchPayload {
  qty_remaining?: number
  stock_in_date?: string
  expired_date?: string | null
  note?: string | null
}

export interface CreateProductMaxOptionPayload {
  product_id: number
  sku?: string | null
  variant_ids?: number[]
  selections?: Array<{
    variant_id?: number
    option_name: string
    variant_name: string
  }>
  stock: number
  total_price?: number
  use_auto_price?: boolean
}

export interface UpdateProductMaxOptionPayload {
  sku?: string | null
  variant_ids?: number[]
  selections?: Array<{
    variant_id?: number
    option_name: string
    variant_name: string
  }>
  stock?: number
  total_price?: number | null
  use_auto_price?: boolean
}

export interface GenerateProductMaxOptionsPayload {
  product_id: number
  default_stock: number
}

export interface GenerateProductMaxOptionsResult {
  created_count: number
  skipped_count: number
  max_options: ProductMaxOptionDTO[]
}

export function useProductMaxOptions() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const maxOptions = useState<ProductMaxOptionDTO[]>('product_max_options', () => [])
  const isLoading = useState<boolean>('product_max_options_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchMaxOptions(productId?: number): Promise<ProductMaxOptionDTO[]> {
    if (!token.value) return maxOptions.value
    isLoading.value = true
    try {
      const query = productId ? `?product_id=${productId}` : ''
      const res = await $fetch<{ max_options: ProductMaxOptionDTO[] }>(
        `${apiBaseUrl}/product-max-options${query}`,
        {
          headers: authHeaders(),
        },
      )
      maxOptions.value = res.max_options
      return res.max_options
    } finally {
      isLoading.value = false
    }
  }

  async function createMaxOption(
    payload: CreateProductMaxOptionPayload,
  ): Promise<ProductMaxOptionDTO> {
    const res = await $fetch<{ max_option: ProductMaxOptionDTO }>(
      `${apiBaseUrl}/product-max-options`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
    maxOptions.value.push(res.max_option)
    return res.max_option
  }

  async function generateMaxOptions(
    payload: GenerateProductMaxOptionsPayload,
  ): Promise<GenerateProductMaxOptionsResult> {
    const res = await $fetch<GenerateProductMaxOptionsResult>(
      `${apiBaseUrl}/product-max-options/generate`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
    const otherProducts = maxOptions.value.filter(
      (item) => item.product_id !== payload.product_id,
    )
    maxOptions.value = [...otherProducts, ...res.max_options]
    return res
  }

  async function updateMaxOption(
    id: number,
    payload: UpdateProductMaxOptionPayload,
  ): Promise<ProductMaxOptionDTO> {
    const res = await $fetch<{ max_option: ProductMaxOptionDTO }>(
      `${apiBaseUrl}/product-max-options/${id}`,
      {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      },
    )
    const index = maxOptions.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      maxOptions.value[index] = res.max_option
    }
    return res.max_option
  }

  async function deleteMaxOption(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/product-max-options/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    maxOptions.value = maxOptions.value.filter((item) => item.id !== id)
  }

  async function stockIn(payload: StockInPayload): Promise<StockInResult> {
    const res = await $fetch<StockInResult>(`${apiBaseUrl}/product-max-options/stock-in`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    for (const updated of res.max_options) {
      const index = maxOptions.value.findIndex((item) => item.id === updated.id)
      if (index !== -1) {
        maxOptions.value[index] = updated
      } else {
        maxOptions.value.push(updated)
      }
    }
    return res
  }

  async function writeOffBatch(batchId: number): Promise<ProductMaxOptionDTO> {
    const res = await $fetch<{ max_option: ProductMaxOptionDTO }>(
      `${apiBaseUrl}/product-max-options/batches/${batchId}/write-off`,
      {
        method: 'POST',
        headers: authHeaders(),
      },
    )
    const index = maxOptions.value.findIndex((item) => item.id === res.max_option.id)
    if (index !== -1) {
      maxOptions.value[index] = res.max_option
    }
    return res.max_option
  }

  async function updateStockBatch(
    batchId: number,
    payload: UpdateStockBatchPayload,
  ): Promise<ProductMaxOptionDTO> {
    const res = await $fetch<{ max_option: ProductMaxOptionDTO }>(
      `${apiBaseUrl}/product-max-options/batches/${batchId}`,
      {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      },
    )
    const index = maxOptions.value.findIndex((item) => item.id === res.max_option.id)
    if (index !== -1) {
      maxOptions.value[index] = res.max_option
    }
    return res.max_option
  }

  return {
    maxOptions,
    isLoading,
    fetchMaxOptions,
    createMaxOption,
    generateMaxOptions,
    updateMaxOption,
    deleteMaxOption,
    stockIn,
    writeOffBatch,
    updateStockBatch,
  }
}

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Formats a YYYY-MM-DD date string for display localized to current language.
 */
export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const parts = dateStr.slice(0, 10).split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return dateStr
  const parsed = new Date(parts[0]!, parts[1]! - 1, parts[2]!)
  const i18n = tryUseNuxtApp()?.$i18n as { locale?: { value?: string } } | undefined
  const activeLocale = i18n?.locale?.value === 'en' ? 'en-US' : 'km-KH'
  return parsed.toLocaleDateString(activeLocale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * Returns a localized countdown label and badge style class for an expiry status.
 */
export function getExpiryBadgeInfo(
  status: ExpiryStatus,
  daysUntilExpiry: number | null,
): { label: string; badgeClass: string } {
  const i18n = tryUseNuxtApp()?.$i18n as
    | {
        locale?: { value?: string }
        t?: (key: string, params?: Record<string, unknown>) => string
      }
    | undefined
  void i18n?.locale?.value
  const tr = (key: string, fallback: string, params?: Record<string, unknown>) =>
    i18n?.t ? i18n.t(key, params ?? {}) : fallback

  if (status === 'expired') {
    const overdue = Math.abs(daysUntilExpiry ?? 0)
    return {
      label:
        overdue === 0
          ? tr('expiry.expired', 'Expired')
          : tr('expiry.expiredAgo', `Expired (${overdue}d ago)`, { days: overdue }),
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    }
  }
  if (status === 'expiring_soon') {
    const days = daysUntilExpiry ?? 0
    return {
      label:
        days === 0
          ? tr('expiry.expiresToday', 'Expires today')
          : tr('expiry.expiringLeft', `Expiring (${days}d left)`, { days }),
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    }
  }
  if (status === 'fresh') {
    return {
      label:
        daysUntilExpiry !== null
          ? tr('expiry.freshLeft', `Fresh (${daysUntilExpiry}d left)`, { days: daysUntilExpiry })
          : tr('expiry.fresh', 'Fresh'),
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    }
  }
  return {
    label: tr('expiry.noExpiry', 'No Expiry'),
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  }
}
