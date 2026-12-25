export interface UnitType {
  id: number
  unit_name_id?: number | null
  name: string
  item_unit_id?: number | null
  item_name?: string | null
  item: number
  active: boolean
}

export interface ProductUnitDTO {
  id: number | null
  product_id: number
  unit_id: number | null
  unit_name: string
  conversion_to_base: number
  is_base_unit: boolean
  is_default_purchase: boolean
  is_default_sell: boolean
  barcode: string | null
  is_active: boolean
  is_legacy_derived: boolean
}

export interface UnitTypePayload {
  unit_name_id?: number | null
  name?: string
  item_unit_id?: number | null
  item_name?: string | null
  item: number
  active: boolean
}

export interface SplitUnitStock {
  units: number
  items: number
  totalItems: number
}

/**
 * Convert mixed container + loose item counts (e.g. 5 box + 6 can) into base items.
 */
export function toBaseUnits(units: number, items: number, itemsPerUnit = 1): number {
  const perUnit = Math.max(1, Math.floor(Number(itemsPerUnit) || 1))
  const wholeUnits = Math.max(0, Math.floor(Number(units) || 0))
  const looseItems = Math.max(0, Math.floor(Number(items) || 0))
  return wholeUnits * perUnit + looseItems
}

/**
 * Split a base-item stock balance (e.g. 126 cans) into container units + remainder items.
 */
export function splitBaseUnits(totalBaseQty: number, itemsPerUnit = 1): SplitUnitStock {
  const total = Math.max(0, Math.floor(Number(totalBaseQty) || 0))
  const perUnit = Math.max(1, Math.floor(Number(itemsPerUnit) || 1))

  if (perUnit <= 1) {
    return { units: 0, items: total, totalItems: total }
  }

  return {
    units: Math.floor(total / perUnit),
    items: total % perUnit,
    totalItems: total,
  }
}

/**
 * Format a base-item stock quantity using the given unit type (e.g. "5 box 6 can (126 can)").
 */
export function formatStockByUnit(
  totalBaseQty: number,
  unit?: Pick<UnitType, 'name' | 'item_name' | 'item'>,
): string {
  const i18n = tryUseNuxtApp()?.$i18n as
    | {
        locale?: { value?: string }
        t?: (key: string) => string
      }
    | undefined
  void i18n?.locale?.value
  const fallbackItem = i18n?.t ? i18n.t('expiry.itemFallback') : 'items'

  const total = Math.max(0, Math.floor(Number(totalBaseQty) || 0))
  if (!unit || unit.item <= 1) {
    const label = unit?.item_name || unit?.name || fallbackItem
    return `${total} ${label}`
  }

  const { units, items } = splitBaseUnits(total, unit.item)
  const itemLabel = unit.item_name || fallbackItem
  const parts: string[] = []
  if (units > 0) parts.push(`${units} ${unit.name}`)
  if (items > 0 || units === 0) parts.push(`${items} ${itemLabel}`)
  return `${parts.join(' ')} (${total} ${unit.item_name || fallbackItem})`
}

export function useUnitTypes() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const unitTypes = useState<UnitType[]>('product_unit_types_catalog', () => [])
  const isLoading = useState<boolean>('product_unit_types_loading', () => false)

  const activeUnitTypes = computed(() => unitTypes.value.filter((unit) => unit.active))

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchUnitTypes(): Promise<UnitType[]> {
    if (!token.value) return unitTypes.value
    isLoading.value = true
    try {
      const res = await $fetch<{ unit_types: UnitType[] }>(`${apiBaseUrl}/unit-types`, {
        headers: authHeaders(),
      })
      unitTypes.value = res.unit_types
      return res.unit_types
    } finally {
      isLoading.value = false
    }
  }

  async function createUnitType(payload: UnitTypePayload): Promise<UnitType> {
    const res = await $fetch<{ unit_type: UnitType }>(`${apiBaseUrl}/unit-types`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    unitTypes.value.push(res.unit_type)
    return res.unit_type
  }

  async function updateUnitType(id: number, payload: Partial<UnitTypePayload>): Promise<UnitType> {
    const res = await $fetch<{ unit_type: UnitType }>(`${apiBaseUrl}/unit-types/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const index = unitTypes.value.findIndex((unit) => unit.id === id)
    if (index !== -1) {
      unitTypes.value[index] = res.unit_type
    }
    return res.unit_type
  }

  async function toggleUnitTypeActive(id: number): Promise<UnitType> {
    const res = await $fetch<{ unit_type: UnitType }>(`${apiBaseUrl}/unit-types/${id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders(),
    })
    const index = unitTypes.value.findIndex((unit) => unit.id === id)
    if (index !== -1) {
      unitTypes.value[index] = res.unit_type
    }
    return res.unit_type
  }

  async function deleteUnitType(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/unit-types/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    unitTypes.value = unitTypes.value.filter((unit) => unit.id !== id)
  }

  function findUnitTypeById(id?: number | null): UnitType | undefined {
    if (id === undefined || id === null) return undefined
    return unitTypes.value.find((unit) => unit.id === id)
  }

  function countUnitNameUsage(unitNameId: number): number {
    return unitTypes.value.filter(
      (unit) => unit.unit_name_id === unitNameId || unit.item_unit_id === unitNameId,
    ).length
  }

  function syncUnitNameLabels(unitNameId: number, nextName: string) {
    for (const unit of unitTypes.value) {
      if (unit.unit_name_id === unitNameId) {
        unit.name = nextName
      }
      if (unit.item_unit_id === unitNameId) {
        unit.item_name = nextName
      }
    }
  }

  function detachUnitName(unitNameId: number) {
    for (const unit of unitTypes.value) {
      if (unit.unit_name_id === unitNameId) {
        unit.unit_name_id = null
      }
      if (unit.item_unit_id === unitNameId) {
        unit.item_unit_id = null
      }
    }
  }

  async function fetchProductUnits(productId: number): Promise<ProductUnitDTO[]> {
    const res = await $fetch<{ units: ProductUnitDTO[] }>(
      `${apiBaseUrl}/product-units/${productId}`,
      { headers: authHeaders() },
    )
    return res.units
  }

  async function upsertProductUnits(
    productId: number,
    units: Array<{
      unit_id: number
      conversion_to_base: number
      is_base_unit: boolean
      is_default_purchase: boolean
      is_default_sell: boolean
      barcode?: string | null
      is_active: boolean
    }>,
  ): Promise<ProductUnitDTO[]> {
    const res = await $fetch<{ units: ProductUnitDTO[] }>(
      `${apiBaseUrl}/product-units/${productId}`,
      {
        method: 'PUT',
        headers: authHeaders(),
        body: { units },
      },
    )
    return res.units
  }

  return {
    unitTypes,
    activeUnitTypes,
    isLoading,
    fetchUnitTypes,
    createUnitType,
    updateUnitType,
    toggleUnitTypeActive,
    deleteUnitType,
    findUnitTypeById,
    countUnitNameUsage,
    syncUnitNameLabels,
    detachUnitName,
    fetchProductUnits,
    upsertProductUnits,
  }
}
