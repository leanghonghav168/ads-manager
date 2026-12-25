export type CustomerTier = 'walk_in' | 'normal' | 'special'

export interface CustomerDTO {
  id: number
  name: string
  phone: string | null
  tier: CustomerTier
  price_list_id: number | null
  price_list_name: string | null
  allow_negative_stock: boolean
  note: string | null
  is_active: boolean
  orders_count: number
  total_spent: number
  created_at: string
  updated_at: string
}

export interface CustomerPayload {
  name: string
  phone?: string | null
  tier: CustomerTier
  price_list_id?: number | null
  allow_negative_stock?: boolean
  note?: string | null
  is_active?: boolean
}

export function useCustomers() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const customers = useState<CustomerDTO[]>('customers_catalog', () => [])
  const isLoading = useState<boolean>('customers_loading', () => false)

  const activeCustomers = computed(() => customers.value.filter((c) => c.is_active))

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchCustomers(): Promise<CustomerDTO[]> {
    if (!token.value) return customers.value
    isLoading.value = true
    try {
      const res = await $fetch<{ customers: CustomerDTO[] }>(`${apiBaseUrl}/customers`, {
        headers: authHeaders(),
      })
      customers.value = res.customers
      return res.customers
    } finally {
      isLoading.value = false
    }
  }

  async function createCustomer(payload: CustomerPayload): Promise<CustomerDTO> {
    const res = await $fetch<{ customer: CustomerDTO }>(`${apiBaseUrl}/customers`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    customers.value.unshift(res.customer)
    return res.customer
  }

  async function updateCustomer(
    id: number,
    payload: Partial<CustomerPayload>,
  ): Promise<CustomerDTO> {
    const res = await $fetch<{ customer: CustomerDTO }>(`${apiBaseUrl}/customers/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const idx = customers.value.findIndex((c) => c.id === id)
    if (idx !== -1) {
      customers.value[idx] = res.customer
    }
    return res.customer
  }

  async function toggleCustomerActive(id: number): Promise<CustomerDTO> {
    const res = await $fetch<{ customer: CustomerDTO }>(`${apiBaseUrl}/customers/${id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders(),
    })
    const idx = customers.value.findIndex((c) => c.id === id)
    if (idx !== -1) {
      customers.value[idx] = res.customer
    }
    return res.customer
  }

  async function deleteCustomer(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/customers/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    customers.value = customers.value.filter((c) => c.id !== id)
  }

  return {
    customers,
    activeCustomers,
    isLoading,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    toggleCustomerActive,
    deleteCustomer,
  }
}
