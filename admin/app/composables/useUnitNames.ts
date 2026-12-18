export interface UnitName {
  id: number
  name: string
  active: boolean
}

export interface UnitNamePayload {
  name: string
  active: boolean
}

export function useUnitNames() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const unitNames = useState<UnitName[]>('product_unit_names_catalog', () => [])
  const isLoading = useState<boolean>('product_unit_names_loading', () => false)

  const activeUnitNames = computed(() => unitNames.value.filter((unit) => unit.active))

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchUnitNames(): Promise<UnitName[]> {
    if (!token.value) return unitNames.value
    isLoading.value = true
    try {
      const res = await $fetch<{ unit_names: UnitName[] }>(`${apiBaseUrl}/unit-names`, {
        headers: authHeaders(),
      })
      unitNames.value = res.unit_names
      return res.unit_names
    } finally {
      isLoading.value = false
    }
  }

  async function createUnitName(payload: UnitNamePayload): Promise<UnitName> {
    const res = await $fetch<{ unit_name: UnitName }>(`${apiBaseUrl}/unit-names`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    unitNames.value.push(res.unit_name)
    return res.unit_name
  }

  async function updateUnitName(id: number, payload: Partial<UnitNamePayload>): Promise<UnitName> {
    const res = await $fetch<{ unit_name: UnitName }>(`${apiBaseUrl}/unit-names/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const index = unitNames.value.findIndex((unit) => unit.id === id)
    if (index !== -1) {
      unitNames.value[index] = res.unit_name
    }
    return res.unit_name
  }

  async function toggleUnitNameActive(id: number): Promise<UnitName> {
    const res = await $fetch<{ unit_name: UnitName }>(`${apiBaseUrl}/unit-names/${id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders(),
    })
    const index = unitNames.value.findIndex((unit) => unit.id === id)
    if (index !== -1) {
      unitNames.value[index] = res.unit_name
    }
    return res.unit_name
  }

  async function deleteUnitName(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/unit-names/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    unitNames.value = unitNames.value.filter((unit) => unit.id !== id)
  }

  function findUnitNameById(id?: number | null): UnitName | undefined {
    if (id === undefined || id === null) return undefined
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
    isLoading,
    fetchUnitNames,
    createUnitName,
    updateUnitName,
    toggleUnitNameActive,
    deleteUnitName,
    findUnitNameById,
    findUnitNameByName,
  }
}
