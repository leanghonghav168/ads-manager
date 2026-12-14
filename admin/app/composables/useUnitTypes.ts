export interface UnitType {
  id: number
  unit_name_id?: number
  name: string
  item_unit_id?: number
  item_name?: string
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
  const total = Math.max(0, Math.floor(Number(totalBaseQty) || 0))
  if (!unit || unit.item <= 1) {
    const label = unit?.item_name || unit?.name || (total === 1 ? 'item' : 'items')
    return `${total} ${label}`
  }

  const { units, items } = splitBaseUnits(total, unit.item)
  const itemLabel = unit.item_name || (items === 1 ? 'item' : 'items')
  const parts: string[] = []
  if (units > 0) parts.push(`${units} ${unit.name}`)
  if (items > 0 || units === 0) parts.push(`${items} ${itemLabel}`)
  return `${parts.join(' ')} (${total} ${unit.item_name || 'items'})`
}

export function useUnitTypes() {
  const unitTypes = useState<UnitType[]>('product_unit_types_catalog', () => [
    {
      id: 1,
      unit_name_id: 1,
      name: 'box',
      item_unit_id: 2,
      item_name: 'bottle',
      item: 12,
      active: true,
    },
    {
      id: 2,
      unit_name_id: 1,
      name: 'box',
      item_unit_id: 3,
      item_name: 'can',
      item: 24,
      active: true,
    },
  ])

  const activeUnitTypes = computed(() => unitTypes.value.filter((unit) => unit.active))

  function findUnitTypeById(id?: number): UnitType | undefined {
    if (id === undefined) return undefined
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
        unit.unit_name_id = undefined
      }
      if (unit.item_unit_id === unitNameId) {
        unit.item_unit_id = undefined
      }
    }
  }

  return {
    unitTypes,
    activeUnitTypes,
    findUnitTypeById,
    countUnitNameUsage,
    syncUnitNameLabels,
    detachUnitName,
  }
}
