export type PriceListGroup = 'retail' | 'wholesale' | 'vip' | 'custom'
export type PriceSource = 'customer_price' | 'price_list' | 'product_default' | 'manual_override'

export interface PriceListDTO {
  id: number
  code: string
  name: string
  customer_group: PriceListGroup
  description: string | null
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface PriceListItemDTO {
  id: number
  price_list_id: number
  product_max_option_id: number
  product_id: number | null
  product_name: string
  option_label: string
  sku: string | null
  unit_id: number | null
  unit_name: string | null
  selling_price: number
  effective_from: string
  effective_to: string | null
  is_active: boolean
  created_at: string
}

export interface CustomerProductPriceDTO {
  id: number
  customer_id: number
  customer_name: string
  product_max_option_id: number
  product_id: number | null
  product_name: string
  option_label: string
  sku: string | null
  unit_id: number | null
  unit_name: string | null
  selling_price: number
  effective_from: string
  effective_to: string | null
  is_active: boolean
  note: string | null
  created_at: string
}

export interface ResolvedUnitPriceDTO {
  product_max_option_id: number
  unit_id: number | null
  unit_name: string | null
  conversion_to_base: number
  selling_price: number
  price_source: PriceSource
  price_list_id: number | null
  price_list_name: string | null
  effective_from: string | null
}

export interface PriceAuditLogDTO {
  id: number
  entity_type: string
  entity_id: number | null
  product_max_option_id: number | null
  customer_id: number | null
  price_list_id: number | null
  unit_id: number | null
  old_price: number | null
  new_price: number
  reason: string | null
  changed_by_id: number | null
  created_at: string
}

export function usePricing() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const priceLists = useState<PriceListDTO[]>('pricing_price_lists', () => [])
  const isLoading = useState<boolean>('pricing_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchPriceLists(): Promise<PriceListDTO[]> {
    if (!token.value) return priceLists.value
    isLoading.value = true
    try {
      const res = await $fetch<{ price_lists: PriceListDTO[] }>(`${apiBaseUrl}/pricing/price-lists`, {
        headers: authHeaders(),
      })
      priceLists.value = res.price_lists
      return res.price_lists
    } finally {
      isLoading.value = false
    }
  }

  async function createPriceList(payload: {
    code: string
    name: string
    customer_group: PriceListGroup
    description?: string | null
    is_default?: boolean
    is_active?: boolean
  }): Promise<PriceListDTO> {
    const res = await $fetch<{ price_list: PriceListDTO }>(`${apiBaseUrl}/pricing/price-lists`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    await fetchPriceLists()
    return res.price_list
  }

  async function updatePriceList(
    id: number,
    payload: Partial<{
      code: string
      name: string
      customer_group: PriceListGroup
      description: string | null
      is_default: boolean
      is_active: boolean
    }>,
  ): Promise<PriceListDTO> {
    const res = await $fetch<{ price_list: PriceListDTO }>(
      `${apiBaseUrl}/pricing/price-lists/${id}`,
      {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      },
    )
    await fetchPriceLists()
    return res.price_list
  }

  async function deletePriceList(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/pricing/price-lists/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    priceLists.value = priceLists.value.filter((pl) => pl.id !== id)
  }

  async function fetchPriceListItems(
    priceListId: number,
    includeHistory = false,
  ): Promise<PriceListItemDTO[]> {
    const res = await $fetch<{ items: PriceListItemDTO[] }>(
      `${apiBaseUrl}/pricing/price-lists/${priceListId}/items${includeHistory ? '?history=1' : ''}`,
      { headers: authHeaders() },
    )
    return res.items
  }

  async function upsertPriceListItem(
    priceListId: number,
    payload: {
      product_max_option_id: number
      unit_id?: number | null
      selling_price: number
      effective_from?: string
      effective_to?: string | null
      reason?: string | null
    },
  ): Promise<PriceListItemDTO> {
    const res = await $fetch<{ item: PriceListItemDTO }>(
      `${apiBaseUrl}/pricing/price-lists/${priceListId}/items`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
    return res.item
  }

  async function deactivatePriceListItem(itemId: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/pricing/price-list-items/${itemId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
  }

  async function fetchCustomerPrices(
    customerId?: number,
    includeHistory = false,
  ): Promise<CustomerProductPriceDTO[]> {
    const params = new URLSearchParams()
    if (customerId) params.set('customer_id', String(customerId))
    if (includeHistory) params.set('history', '1')
    const q = params.toString() ? `?${params.toString()}` : ''
    const res = await $fetch<{ items: CustomerProductPriceDTO[] }>(
      `${apiBaseUrl}/pricing/customer-prices${q}`,
      { headers: authHeaders() },
    )
    return res.items
  }

  async function upsertCustomerProductPrice(payload: {
    customer_id: number
    product_max_option_id: number
    unit_id?: number | null
    selling_price: number
    effective_from?: string
    effective_to?: string | null
    note?: string | null
  }): Promise<CustomerProductPriceDTO> {
    const res = await $fetch<{ item: CustomerProductPriceDTO }>(
      `${apiBaseUrl}/pricing/customer-prices`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: payload,
      },
    )
    return res.item
  }

  async function deactivateCustomerProductPrice(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/pricing/customer-prices/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
  }

  async function resolveCatalogPrices(payload: {
    product_max_option_ids?: number[]
    customer_id?: number | null
    price_list_id?: number | null
    customer_tier?: string
    unit_id?: number | null
    date?: string
  }): Promise<ResolvedUnitPriceDTO[]> {
    const q = payload.customer_tier
      ? `?customer_tier=${encodeURIComponent(payload.customer_tier)}`
      : ''
    const res = await $fetch<{ prices: ResolvedUnitPriceDTO[] }>(
      `${apiBaseUrl}/pricing/resolve${q}`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          product_max_option_ids: payload.product_max_option_ids,
          customer_id: payload.customer_id ?? null,
          price_list_id: payload.price_list_id ?? null,
          unit_id: payload.unit_id ?? null,
          date: payload.date,
        },
      },
    )
    return res.prices
  }

  async function fetchPriceAuditLogs(limit = 100): Promise<PriceAuditLogDTO[]> {
    const res = await $fetch<{ logs: PriceAuditLogDTO[] }>(
      `${apiBaseUrl}/pricing/audit-logs?limit=${limit}`,
      { headers: authHeaders() },
    )
    return res.logs
  }

  return {
    priceLists,
    isLoading,
    fetchPriceLists,
    createPriceList,
    updatePriceList,
    deletePriceList,
    fetchPriceListItems,
    upsertPriceListItem,
    deactivatePriceListItem,
    fetchCustomerPrices,
    upsertCustomerProductPrice,
    deactivateCustomerProductPrice,
    resolveCatalogPrices,
    fetchPriceAuditLogs,
  }
}
