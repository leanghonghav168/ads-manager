<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Categories
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage product categories, thumbnails, and catalog organization.
        </p>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 sm:self-auto"
        @click="openCreateModal"
      >
        <Plus class="h-4 w-4" />
        <span>Add Category</span>
      </button>
    </div>

    <!-- Category Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative w-full sm:max-w-xs">
          <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            v-model.trim="searchQuery"
            type="search"
            placeholder="Search categories..."
            aria-label="Search categories"
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
        </div>

        <p class="text-xs font-medium text-slate-500">
          Showing <span class="font-semibold text-slate-700">{{ filteredList.length }}</span> of
          <span class="font-semibold text-slate-700">{{ dataTableList.length }}</span> categories
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">ID</th>
              <th class="w-28 px-4 py-3.5">Image</th>
              <th class="px-4 py-3.5">Category Name</th>
              <th class="w-32 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="item in paginatedCategories"
              :key="item.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ item.id }}
              </td>

              <td class="px-4 py-3.5">
                <div class="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    v-if="item.image && !brokenImages[item.id]"
                    :src="item.image"
                    :alt="item.name"
                    class="h-full w-full object-cover"
                    @error="brokenImages[item.id] = true"
                  >
                  <ImageOff v-else class="h-5 w-5 text-slate-400" />
                </div>
              </td>

              <td class="px-4 py-3.5">
                <p class="font-semibold text-slate-900">{{ item.name }}</p>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Edit category"
                    aria-label="Edit category"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="Delete category"
                    aria-label="Delete category"
                    @click="deleteCategory(item.id)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="filteredList.length === 0">
              <td colspan="4" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No categories found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Try another search term or add a new category.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <TablePagination
        v-model:page="currentPage"
        v-model:page-size="pageSize"
        :total-items="totalItems"
      />
    </section>

    <!-- Add / Edit Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      @click.self="closeModal"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div class="flex items-center justify-between">
          <h2 id="category-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId ? 'Edit Category' : 'Add Category' }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="mt-4 space-y-4" @submit.prevent="saveCategory">
          <div>
            <label for="category-name" class="block text-sm font-semibold text-slate-700">
              Category Name
            </label>
            <input
              id="category-name"
              v-model.trim="form.name"
              type="text"
              required
              placeholder="e.g. Electronics"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <Base64ImageUpload
            v-model="form.image"
            input-id="category-image-file"
            label="Category Image"
            :error="imageError"
            @clear-error="imageError = ''"
          />

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              @click="closeModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {{ editingId ? 'Save Changes' : 'Create Category' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ImageOff, Pencil, Plus, Search, Trash2, X } from '@lucide/vue'

definePageMeta({
  layout: 'default',
  title: 'Category',
})

useHead({
  title: 'Categories | Ads Management',
})

interface CategoryDTO {
  id: string
  name: string
  image: string
}

const dataTableList = ref<CategoryDTO[]>([
  {
    id: '1',
    name: 'Category 1',
    image:
      'https://images.unsplash.com/photo-1621894358564-42a2926e970a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=687&q=80',
  },
  {
    id: '2',
    name: 'Category 2',
    image:
      'https://images.unsplash.com/photo-1621894358564-42a2926e970a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=687&q=80',
  },
  {
    id: '3',
    name: 'Category 3',
    image:
      'https://images.unsplash.com/photo-1621894358564-42a2926e970a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=687&q=80',
  },
])

const searchQuery = ref('')
const brokenImages = reactive<Record<string, boolean>>({})

const filteredList = computed(() => {
  const query = searchQuery.value.toLowerCase()
  if (!query) return dataTableList.value
  return dataTableList.value.filter(
    (item) => item.name.toLowerCase().includes(query) || item.id.toLowerCase().includes(query),
  )
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedCategories,
  resetPage,
} = usePagination(filteredList)

watch(searchQuery, resetPage)

const isModalOpen = ref(false)
const editingId = ref<string | null>(null)
const imageError = ref('')
const form = reactive({
  name: '',
  image: '',
})

function openCreateModal() {
  editingId.value = null
  form.name = ''
  form.image = ''
  imageError.value = ''
  isModalOpen.value = true
}

function openEditModal(item: CategoryDTO) {
  editingId.value = item.id
  form.name = item.name
  form.image = item.image
  imageError.value = ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

function saveCategory() {
  if (!form.name) return
  if (!form.image) {
    imageError.value = 'Please upload a category image.'
    return
  }

  if (editingId.value) {
    const target = dataTableList.value.find((item) => item.id === editingId.value)
    if (target) {
      target.name = form.name
      target.image = form.image
      brokenImages[target.id] = false
    }
  } else {
    const nextId = String(
      dataTableList.value.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1,
    )
    dataTableList.value.push({
      id: nextId,
      name: form.name,
      image: form.image,
    })
  }

  closeModal()
}

function deleteCategory(id: string) {
  dataTableList.value = dataTableList.value.filter((item) => item.id !== id)
}
</script>
