export interface ProductMaxOptionSummary {
  id: number
  product_id: number
  sku: string | null
  label: string
  combination_key: string
  selected_options: Array<{
    variant_id: number | null
    option_id: number | null
    option_name: string
    variant_name: string
    price: number
  }>
  stock: number
  calculated_price: number
  total_price: number
  is_custom_price: boolean
}

export interface ProductOptionItem {
  id: number
  name: string
  image: string
  stock?: number
  option_id: number
  option_item_id?: number | null
  price: number
}

export interface ProductOption {
  id: number
  name: string
  product_items: ProductOptionItem[]
}

export interface ProductDTO {
  id: number
  name: string
  barcode: string | null
  image: string
  price: number
  discount: number
  on_sell: boolean
  category_id: number | null
  category_name: string
  unittype_id?: number | null
  option: ProductOption[]
  max_options?: ProductMaxOptionSummary[]
}

export interface ProductPayload {
  name: string
  barcode?: string | null
  image: string
  price: number
  discount: number
  on_sell: boolean
  category_id: number | null
  unittype_id: number | null
  option: Array<{
    id?: number
    name: string
    product_items: Array<{
      id?: number
      name: string
      image?: string | null
      stock?: number
      price: number
    }>
  }>
}

export function useProducts() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const products = useState<ProductDTO[]>('products_catalog', () => [])
  const isLoading = useState<boolean>('products_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchProducts(): Promise<ProductDTO[]> {
    if (!token.value) return products.value
    isLoading.value = true
    try {
      const res = await $fetch<{ products: ProductDTO[] }>(`${apiBaseUrl}/products`, {
        headers: authHeaders(),
      })
      products.value = res.products
      return res.products
    } finally {
      isLoading.value = false
    }
  }

  async function createProduct(payload: ProductPayload): Promise<ProductDTO> {
    const res = await $fetch<{ product: ProductDTO }>(`${apiBaseUrl}/products`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    products.value.unshift(res.product)
    return res.product
  }

  async function updateProduct(id: number, payload: Partial<ProductPayload>): Promise<ProductDTO> {
    const res = await $fetch<{ product: ProductDTO }>(`${apiBaseUrl}/products/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const index = products.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      products.value[index] = res.product
    }
    return res.product
  }

  async function toggleProductSell(id: number): Promise<ProductDTO> {
    const res = await $fetch<{ product: ProductDTO }>(`${apiBaseUrl}/products/${id}/toggle-sell`, {
      method: 'PATCH',
      headers: authHeaders(),
    })
    const index = products.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      products.value[index] = res.product
    }
    return res.product
  }

  async function deleteProduct(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/products/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    products.value = products.value.filter((item) => item.id !== id)
  }

  return {
    products,
    isLoading,
    fetchProducts,
    createProduct,
    updateProduct,
    toggleProductSell,
    deleteProduct,
  }
}
