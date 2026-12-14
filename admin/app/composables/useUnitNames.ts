export interface UnitName {
  id: number
  name: string
  active: boolean
}

export function useUnitNames() {
  const unitNames = useState<UnitName[]>('product_unit_names_catalog', () => [
    { id: 1, name: 'box', active: true },
    { id: 2, name: 'bottle', active: true },
    { id: 3, name: 'can', active: true },
    { id: 4, name: 'pack', active: true },
    { id: 5, name: 'piece', active: true },
  ])

  const activeUnitNames = computed(() => unitNames.value.filter((unit) => unit.active))

  function findUnitNameById(id?: number): UnitName | undefined {
    if (id === undefined) return undefined
    return unitNames.value.find((unit) => unit.id === id)
  }

  function findUnitNameByName(name: string): UnitName | undefined {
    const target = name.trim().toLowerCase()
    if (!target) return undefined
    return unitNames.value.find((unit) => unit.name.trim().toLowerCase() === target)
  }

  return {
    unitNames,
    activeUnitNames,
    findUnitNameById,
    findUnitNameByName,
  }
}
