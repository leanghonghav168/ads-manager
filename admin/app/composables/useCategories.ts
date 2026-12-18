export interface Category {
  id: number
  name: string
  image: string | null
}

export interface CategoryPayload {
  name: string
  image: string
}

export function useCategories() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const categories = useState<Category[]>('product_categories_catalog', () => [])
  const isLoading = useState<boolean>('product_categories_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchCategories(): Promise<Category[]> {
    if (!token.value) return categories.value
    isLoading.value = true
    try {
      const res = await $fetch<{ categories: Category[] }>(`${apiBaseUrl}/categories`, {
        headers: authHeaders(),
      })
      categories.value = res.categories
      return res.categories
    } finally {
      isLoading.value = false
    }
  }

  async function createCategory(payload: CategoryPayload): Promise<Category> {
    const res = await $fetch<{ category: Category }>(`${apiBaseUrl}/categories`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    categories.value.push(res.category)
    return res.category
  }

  async function updateCategory(id: number, payload: Partial<CategoryPayload>): Promise<Category> {
    const res = await $fetch<{ category: Category }>(`${apiBaseUrl}/categories/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: payload,
    })
    const index = categories.value.findIndex((item) => item.id === id)
    if (index !== -1) {
      categories.value[index] = res.category
    }
    return res.category
  }

  async function deleteCategory(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/categories/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    categories.value = categories.value.filter((item) => item.id !== id)
  }

  function findCategoryById(id?: number | null): Category | undefined {
    if (id === undefined || id === null) return undefined
    return categories.value.find((item) => item.id === id)
  }

  return {
    categories,
    isLoading,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    findCategoryById,
  }
}
