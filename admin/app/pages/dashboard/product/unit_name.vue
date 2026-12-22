<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('unitNames.title') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('unitNames.subtitle') }}
        </p>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 sm:self-auto"
        @click="openCreateModal"
      >
        <Plus class="h-4 w-4" />
        <span>{{ $t('unitNames.addUnitName') }}</span>
      </button>
    </div>

    <!-- API Error Banner -->
    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <!-- Unit Name Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('unitNames.searchPlaceholder')"
              :aria-label="$t('unitNames.searchAria')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium sm:self-auto">
            <button
              v-for="tab in statusTabs"
              :key="tab.value"
              type="button"
              class="rounded-md px-2.5 py-1.5 transition"
              :class="
                statusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="statusFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('unitNames.showingSummary', { shown: filteredUnitNames.length, total: unitNames.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">{{ $t('unitNames.colId') }}</th>
              <th class="px-4 py-3.5">{{ $t('unitNames.colName') }}</th>
              <th class="w-44 px-4 py-3.5">{{ $t('unitNames.colUsedIn') }}</th>
              <th class="w-36 px-4 py-3.5 whitespace-nowrap">{{ $t('unitNames.colActive') }}</th>
              <th class="w-32 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && unitNames.length === 0">
              <td colspan="5" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('unitNames.loading') }}
              </td>
            </tr>

            <tr
              v-for="unit in paginatedUnitNames"
              v-else
              :key="unit.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ unit.id }}
              </td>

              <td class="px-4 py-3.5 font-semibold text-slate-900">
                {{ unit.name }}
              </td>

              <td class="px-4 py-3.5">
                <span
                  v-if="countUnitNameUsage(unit.id) > 0"
                  class="inline-flex items-center rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 tabular-nums"
                >
                  {{ $t('unitNames.usedInCount', { count: countUnitNameUsage(unit.id) }) }}
                </span>
                <span v-else class="text-xs text-slate-400">{{ $t('unitNames.unused') }}</span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="unit.active"
                    :aria-label="$t('unitNames.toggleAria', { name: unit.name })"
                    class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                    :class="unit.active ? 'bg-emerald-500' : 'bg-slate-300'"
                    @click="toggleActive(unit.id)"
                  >
                    <span
                      class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                      :class="unit.active ? 'translate-x-5' : 'translate-x-0'"
                    />
                  </button>
                  <span
                    class="text-xs font-semibold"
                    :class="unit.active ? 'text-emerald-700' : 'text-slate-500'"
                  >
                    {{ unit.active ? $t('common.active') : $t('common.inactive') }}
                  </span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    :title="$t('unitNames.editUnitName')"
                    :aria-label="$t('unitNames.editUnitName')"
                    @click="openEditModal(unit)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('unitNames.deleteUnitName')"
                    :aria-label="$t('unitNames.deleteUnitName')"
                    @click="requestDelete(unit)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredUnitNames.length === 0">
              <td colspan="5" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('unitNames.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('unitNames.emptyDesc') }}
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

    <!-- Add / Edit Unit Name Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-name-modal-title"
      @click.self="closeModal"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div class="flex items-center justify-between">
          <h2 id="unit-name-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? $t('unitNames.editUnitName') : $t('unitNames.addUnitName') }}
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

        <form class="mt-4 space-y-4" @submit.prevent="saveUnitName">
          <div>
            <label for="unit-name-input" class="block text-sm font-semibold text-slate-700">
              {{ $t('unitNames.colName') }}
            </label>
            <input
              id="unit-name-input"
              v-model.trim="form.name"
              type="text"
              required
              :placeholder="$t('unitNames.namePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              @input="formError = ''"
            >
            <p v-if="formError" class="mt-1.5 text-xs font-medium text-red-600">
              {{ formError }}
            </p>
          </div>

          <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div>
              <p class="text-sm font-semibold text-slate-700">{{ $t('unitNames.activeStatus') }}</p>
              <p class="text-xs text-slate-500">{{ $t('unitNames.activeStatusHint') }}</p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="form.active"
              :aria-label="$t('unitNames.activeStatus')"
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
              :class="form.active ? 'bg-emerald-500' : 'bg-slate-300'"
              @click="form.active = !form.active"
            >
              <span
                class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                :class="form.active ? 'translate-x-5' : 'translate-x-0'"
              />
            </button>
          </div>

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
              {{ isSaving ? $t('common.saving') : editingId !== null ? $t('unitNames.saveChanges') : $t('unitNames.createUnitName') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('unitNames.deleteConfirmTitle')"
      :message="deleteConfirmMessage"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { Pencil, Plus, Search, Trash2, X } from '@lucide/vue'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Unit Name',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('unitNames.headTitle')),
})

const {
  unitNames,
  isLoading,
  fetchUnitNames,
  createUnitName,
  updateUnitName,
  toggleUnitNameActive,
  deleteUnitName,
} = useUnitNames()
const {
  fetchUnitTypes,
  countUnitNameUsage,
  syncUnitNameLabels,
  detachUnitName,
} = useUnitTypes()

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

onMounted(async () => {
  pageError.value = ''
  try {
    await Promise.all([fetchUnitNames(), fetchUnitTypes()])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('unitNames.loadFailed'))
  }
})

const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')

const statusTabs = computed<Array<{ label: string; value: 'all' | 'active' | 'inactive' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('common.active'), value: 'active' },
  { label: t('common.inactive'), value: 'inactive' },
])

const filteredUnitNames = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return unitNames.value.filter((unit) => {
    if (statusFilter.value === 'active' && !unit.active) return false
    if (statusFilter.value === 'inactive' && unit.active) return false
    if (!query) return true
    return unit.name.toLowerCase().includes(query) || String(unit.id).includes(query)
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedUnitNames,
  resetPage,
} = usePagination(filteredUnitNames)

watch([searchQuery, statusFilter], resetPage)

async function toggleActive(id: number) {
  pageError.value = ''
  try {
    await toggleUnitNameActive(id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('unitNames.statusFailed'))
  }
}

const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const formError = ref('')

const form = reactive<{
  name: string
  active: boolean
}>({
  name: '',
  active: true,
})

function openCreateModal() {
  editingId.value = null
  form.name = ''
  form.active = true
  formError.value = ''
  isModalOpen.value = true
}

function openEditModal(unit: UnitName) {
  editingId.value = unit.id
  form.name = unit.name
  form.active = unit.active
  formError.value = ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function saveUnitName() {
  const name = form.name.trim()
  if (!name) {
    formError.value = t('unitNames.nameRequired')
    return
  }

  const duplicate = unitNames.value.find(
    (unit) => unit.name.trim().toLowerCase() === name.toLowerCase() && unit.id !== editingId.value,
  )
  if (duplicate) {
    formError.value = t('unitNames.duplicateError', { name: duplicate.name })
    return
  }

  isSaving.value = true
  formError.value = ''
  try {
    if (editingId.value !== null) {
      const updated = await updateUnitName(editingId.value, {
        name,
        active: form.active,
      })
      syncUnitNameLabels(updated.id, updated.name)
    } else {
      await createUnitName({
        name,
        active: form.active,
      })
    }

    closeModal()
  } catch (err: unknown) {
    formError.value = extractApiError(err, t('unitNames.saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const pendingDelete = ref<UnitName | null>(null)

const deleteConfirmMessage = computed(() => {
  if (!pendingDelete.value) return ''
  const usage = countUnitNameUsage(pendingDelete.value.id)
  if (usage > 0) {
    return t('unitNames.deleteUsedMsg', { name: pendingDelete.value.name, count: usage })
  }
  return t('unitNames.deleteConfirmMsg', { name: pendingDelete.value.name })
})

function requestDelete(unit: UnitName) {
  pendingDelete.value = unit
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  pageError.value = ''

  try {
    await deleteUnitName(targetId)
    detachUnitName(targetId)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('unitNames.deleteFailed'))
  } finally {
    pendingDelete.value = null
  }
}
</script>
