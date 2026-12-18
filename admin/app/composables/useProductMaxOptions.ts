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
  calculated_price: number
  total_price: number
  is_custom_price: boolean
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

  return {
    maxOptions,
    isLoading,
    fetchMaxOptions,
    createMaxOption,
    generateMaxOptions,
    updateMaxOption,
    deleteMaxOption,
  }
}
