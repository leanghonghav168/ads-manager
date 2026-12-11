export interface UnitType {
  id: number
  name: string
  active: boolean
  item_name?: string
  item: number
}

export function useUnitTypes() {
  const unitTypes = useState<UnitType[]>('product_unit_types_catalog', () => [
    {
      id: 1,
      name: 'battle box',
      active: true,
      item_name: 'battle',
      item: 12,
    },
    {
      id: 2,
      name: 'can box',
      item_name: 'can',
      active: true,
      item: 24,
    },
  ])

  const activeUnitTypes = computed(() => unitTypes.value.filter((unit) => unit.active))

  function findUnitTypeById(id?: number): UnitType | undefined {
    if (id === undefined) return undefined
    return unitTypes.value.find((unit) => unit.id === id)
  }

  return {
    unitTypes,
    activeUnitTypes,
    findUnitTypeById,
  }
}
