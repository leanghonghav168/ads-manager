import type { Ref } from 'vue'

export function usePagination<T>(items: Ref<T[]>, initialPageSize = 5) {
  const currentPage = ref(1)
  const pageSize = ref(initialPageSize)

  const totalItems = computed(() => items.value.length)
  const totalPages = computed(() => Math.max(1, Math.ceil(totalItems.value / pageSize.value)))

  watch(totalPages, (maxPages) => {
    if (currentPage.value > maxPages) {
      currentPage.value = maxPages
    }
  })

  watch(pageSize, () => {
    currentPage.value = 1
  })

  const paginatedItems = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value
    return items.value.slice(start, start + pageSize.value)
  })

  function resetPage() {
    currentPage.value = 1
  }

  return {
    currentPage,
    pageSize,
    totalItems,
    totalPages,
    paginatedItems,
    resetPage,
  }
}
