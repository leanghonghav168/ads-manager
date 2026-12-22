<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('categories.title') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('categories.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadCategories"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('categories.addCategory') }}</span>
        </button>
      </div>
    </div>

    <!-- API Error Banner -->
    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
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
            :placeholder="$t('categories.searchPlaceholder')"
            :aria-label="$t('categories.searchAria')"
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('categories.showingSummary', { shown: filteredList.length, total: categories.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">{{ $t('categories.colId') }}</th>
              <th class="w-28 px-4 py-3.5">{{ $t('categories.colImage') }}</th>
              <th class="px-4 py-3.5">{{ $t('categories.colName') }}</th>
              <th class="w-32 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && categories.length === 0">
              <td colspan="4" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('categories.loading') }}
              </td>
            </tr>

            <tr
              v-for="item in paginatedCategories"
              v-else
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
                    :title="$t('categories.editCategory')"
                    :aria-label="$t('categories.editCategory')"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('categories.deleteCategory')"
                    :aria-label="$t('categories.deleteCategory')"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredList.length === 0">
              <td colspan="4" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('categories.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('categories.emptyDesc') }}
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
            {{ editingId !== null ? $t('categories.editCategory') : $t('categories.addCategory') }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="mt-4 space-y-4" @submit.prevent="saveCategory">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <div>
            <label for="category-name" class="block text-sm font-semibold text-slate-700">
              {{ $t('categories.nameLabel') }}
            </label>
            <input
              id="category-name"
              v-model.trim="form.name"
              type="text"
              required
              :placeholder="$t('categories.namePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              @input="modalError = ''"
            >
          </div>

          <Base64ImageUpload
            v-model="form.image"
            input-id="category-image-file"
            :label="$t('categories.imageLabel')"
            :error="imageError"
            @clear-error="imageError = ''"
          />

          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              :disabled="isSaving"
              @click="closeModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-70"
              :disabled="isSaving"
            >
              {{ isSaving ? $t('common.saving') : editingId !== null ? $t('categories.saveChanges') : $t('categories.createCategory') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('categories.deleteConfirmTitle')"
      :message="pendingDelete ? $t('categories.deleteConfirmMsg', { name: pendingDelete.name }) : ''"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ImageOff, Pencil, Plus, RefreshCw, Search, Trash2, X } from '@lucide/vue'
import type { Category } from '~/composables/useCategories'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Category',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('categories.headTitle')),
})

const {
  categories,
  isLoading,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = useCategories()

const searchQuery = ref('')
const pageError = ref('')
const brokenImages = reactive<Record<number, boolean>>({})

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as {
    data?: { message?: string | string[]; statusMessage?: string }
    statusMessage?: string
  }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return fetchErr?.data?.statusMessage || fetchErr?.statusMessage || fallback
}

async function loadCategories() {
  pageError.value = ''
  try {
    await fetchCategories()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('categories.loadFailed'))
  }
}

onMounted(loadCategories)

const filteredList = computed(() => {
  const query = searchQuery.value.toLowerCase()
  if (!query) return categories.value
  return categories.value.filter(
    (item) => item.name.toLowerCase().includes(query) || String(item.id).includes(query),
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
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')
const imageError = ref('')
const form = reactive({
  name: '',
  image: '',
})

function openCreateModal() {
  editingId.value = null
  form.name = ''
  form.image = ''
  modalError.value = ''
  imageError.value = ''
  isModalOpen.value = true
}

function openEditModal(item: Category) {
  editingId.value = item.id
  form.name = item.name
  form.image = item.image ?? ''
  modalError.value = ''
  imageError.value = ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function saveCategory() {
  if (!form.name) return
  if (!form.image) {
    imageError.value = t('categories.imageRequired')
    return
  }

  modalError.value = ''
  isSaving.value = true
  try {
    if (editingId.value !== null) {
      const updated = await updateCategory(editingId.value, {
        name: form.name,
        image: form.image,
      })
      brokenImages[updated.id] = false
    } else {
      await createCategory({
        name: form.name,
        image: form.image,
      })
    }

    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('categories.saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const pendingDelete = ref<Category | null>(null)

function requestDelete(item: Category) {
  pendingDelete.value = item
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  pageError.value = ''

  try {
    await deleteCategory(targetId)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('categories.deleteFailed'))
  } finally {
    pendingDelete.value = null
  }
}
</script>
