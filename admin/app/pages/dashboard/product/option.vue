<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Product Options
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage option types (such as Size, Color) and their variant values.
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadOptions"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>Refresh</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>Add Option</span>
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

    <!-- Option Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative w-full sm:max-w-xs">
          <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            v-model.trim="searchQuery"
            type="search"
            placeholder="Search option or variant..."
            aria-label="Search options"
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
        </div>

        <p class="text-xs font-medium text-slate-500">
          Showing <span class="font-semibold text-slate-700">{{ filteredOptions.length }}</span> of
          <span class="font-semibold text-slate-700">{{ optionsList.length }}</span> options
        </p>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">ID</th>
              <th class="w-44 px-4 py-3.5">Option Name</th>
              <th class="px-4 py-3.5">Variants</th>
              <th class="w-28 px-4 py-3.5">Count</th>
              <th class="w-32 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && optionsList.length === 0">
              <td colspan="5" class="px-5 py-12 text-center text-sm text-slate-500">
                Loading options...
              </td>
            </tr>

            <tr
              v-for="opt in paginatedOptions"
              v-else
              :key="opt.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ opt.id }}
              </td>

              <td class="px-4 py-3.5 font-semibold text-slate-900">
                {{ opt.name }}
              </td>

              <td class="px-4 py-3.5">
                <div v-if="opt.product_items.length" class="flex flex-wrap gap-1.5">
                  <span
                    v-for="variant in opt.product_items"
                    :key="variant.id"
                    class="inline-flex items-center rounded-full border border-indigo-100 bg-indigo-50/80 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                  >
                    {{ variant.name }}
                  </span>
                </div>
                <span v-else class="text-xs text-slate-400">No variants</span>
              </td>

              <td class="px-4 py-3.5">
                <span class="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums">
                  {{ opt.product_items.length }} variant{{ opt.product_items.length === 1 ? '' : 's' }}
                </span>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Edit option"
                    aria-label="Edit option"
                    @click="openEditModal(opt)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="Delete option"
                    aria-label="Delete option"
                    @click="requestDelete(opt)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredOptions.length === 0">
              <td colspan="5" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No options found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Try another search term or add a new option.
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

    <!-- Add / Edit Option Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="option-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="option-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? 'Edit Option' : 'Add Option' }}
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

        <form class="flex-1 space-y-4 overflow-y-auto px-6 py-5" @submit.prevent="saveOption">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <div>
            <label for="option-name" class="block text-sm font-semibold text-slate-700">
              Option Name
            </label>
            <input
              id="option-name"
              v-model.trim="form.name"
              type="text"
              required
              placeholder="e.g. Size, Color, Material"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              @input="modalError = ''"
            >
          </div>

          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-sm font-semibold text-slate-700">Variants</span>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                @click="addItem"
              >
                <Plus class="h-3.5 w-3.5" />
                <span>Add Variant</span>
              </button>
            </div>

            <div
              v-if="form.product_items.length === 0"
              class="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400"
            >
              No variants yet. Click "Add Variant" to add values.
            </div>

            <div
              v-for="(item, idx) in form.product_items"
              :key="item.id"
              class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
            >
              <input
                v-model.trim="item.name"
                type="text"
                required
                placeholder="Variant name (e.g. Small, Medium, Red)"
                aria-label="Variant name"
                class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @input="modalError = ''"
              >
              <button
                type="button"
                class="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                title="Remove variant"
                aria-label="Remove variant"
                @click="removeItem(idx)"
              >
                <X class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              :disabled="isSaving"
              @click="closeModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-70"
              :disabled="isSaving"
            >
              {{ isSaving ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Create Option' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      title="Delete Product Option"
      :message="`Are you sure you want to delete &quot;${pendingDelete?.name ?? ''}&quot;? All variants inside it will also be removed.`"
      confirm-text="Delete"
      cancel-text="Cancel"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { Pencil, Plus, RefreshCw, Search, Trash2, X } from '@lucide/vue'
import type { MasterOption, MasterOptionItem } from '~/composables/useProductOptions'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Option',
})

useHead({
  title: 'Product Options | Ads Management',
})

type ProductOptionItem = MasterOptionItem
type ProductOption = MasterOption

const {
  optionsList,
  isLoading,
  fetchOptions,
  createOption,
  updateOption,
  deleteOption,
} = useProductOptions()

const searchQuery = ref('')
const pageError = ref('')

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

async function loadOptions() {
  pageError.value = ''
  try {
    await fetchOptions()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Unable to load options from the backend API.')
  }
}

onMounted(loadOptions)

const filteredOptions = computed(() => {
  const query = searchQuery.value.toLowerCase()
  if (!query) return optionsList.value
  return optionsList.value.filter(
    (opt) =>
      opt.name.toLowerCase().includes(query) ||
      String(opt.id).includes(query) ||
      opt.product_items.some((item) => item.name.toLowerCase().includes(query)),
  )
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedOptions,
  resetPage,
} = usePagination(filteredOptions)

watch(searchQuery, resetPage)

const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')
let tempIdSeed = Date.now()

function nextTempId(): number {
  tempIdSeed += 1
  return tempIdSeed
}

const form = reactive<{
  name: string
  product_items: ProductOptionItem[]
}>({
  name: '',
  product_items: [],
})

function openCreateModal() {
  editingId.value = null
  form.name = ''
  form.product_items = [{ id: nextTempId(), name: '', option_id: 0 }]
  modalError.value = ''
  isModalOpen.value = true
}

function openEditModal(opt: ProductOption) {
  editingId.value = opt.id
  form.name = opt.name
  form.product_items = opt.product_items.map((item) => ({ ...item }))
  modalError.value = ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

function addItem() {
  form.product_items.push({
    id: nextTempId(),
    name: '',
    option_id: editingId.value ?? 0,
  })
}

function removeItem(index: number) {
  form.product_items.splice(index, 1)
}

function normalizeItemsPayload() {
  return form.product_items
    .filter((item) => item.name.trim().length > 0)
    .map((item) => ({
      name: item.name.trim(),
    }))
}

async function saveOption() {
  if (!form.name) return

  modalError.value = ''
  isSaving.value = true
  try {
    const payload = {
      name: form.name,
      product_items: normalizeItemsPayload(),
    }

    if (editingId.value !== null) {
      await updateOption(editingId.value, payload)
    } else {
      await createOption(payload)
    }

    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, 'Failed to save option.')
  } finally {
    isSaving.value = false
  }
}

const pendingDelete = ref<ProductOption | null>(null)

function requestDelete(opt: ProductOption) {
  pendingDelete.value = opt
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  pageError.value = ''

  try {
    await deleteOption(targetId)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to delete option.')
  } finally {
    pendingDelete.value = null
  }
}
</script>
