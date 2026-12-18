export interface MasterOptionItem {
  id: number
  name: string
  option_id: number
}

export interface MasterOption {
  id: number
  name: string
  product_items: MasterOptionItem[]
}

export interface OptionPayload {
  name: string
  product_items: Array<{ id?: number; name: string }>
}

export function useProductOptions() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const optionsList = useState<MasterOption[]>('product_options_catalog', () => [])
  const isLoading = useState<boolean>('product_options_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchOptions(): Promise<MasterOption[]> {
    if (!token.value) return optionsList.value
    isLoading.value = true
    try {
      const res = await $fetch<{ options: MasterOption[] }>(`${apiBaseUrl}/options`, {
        headers: authHeaders(),
      })
      optionsList.value = res.options
      return res.options
    } finally {
      isLoading.value = false
    }
  }

  async function createOption(payload: OptionPayload): Promise<MasterOption> {
    const res = await $fetch<{ option: MasterOption }>(`${apiBaseUrl}/options`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    optionsList.value.push(res.option)
    return res.option
  }

  async function updateOption(id: number, payload: Partial<OptionPayload>): Promise<MasterOption> {
    const res = await $fetch<{ option: MasterOption }>(`${apiBaseUrl}/options/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const index = optionsList.value.findIndex((opt) => opt.id === id)
    if (index !== -1) {
      optionsList.value[index] = res.option
    }
    return res.option
  }

  async function deleteOption(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/options/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    optionsList.value = optionsList.value.filter((opt) => opt.id !== id)
  }

  function findOptionByName(name: string): MasterOption | undefined {
    const target = name.trim().toLowerCase()
    if (!target) return undefined
    return optionsList.value.find((opt) => opt.name.toLowerCase() === target)
  }

  function fetchOptionVariants(optionName: string): MasterOptionItem[] {
    return findOptionByName(optionName)?.product_items ?? []
  }

  return {
    optionsList,
    isLoading,
    fetchOptions,
    createOption,
    updateOption,
    deleteOption,
    findOptionByName,
    fetchOptionVariants,
  }
}
