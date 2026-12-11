<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Unit Types
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage product unit types, items per unit, and active status.
        </p>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 sm:self-auto"
        @click="openCreateModal"
      >
        <Plus class="h-4 w-4" />
        <span>Add Unit Type</span>
      </button>
    </div>

    <!-- Unit Type Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              placeholder="Search unit types..."
              aria-label="Search unit types"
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
          Showing <span class="font-semibold text-slate-700">{{ filteredUnitTypes.length }}</span> of
          <span class="font-semibold text-slate-700">{{ unitTypes.length }}</span> unit types
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">ID</th>
              <th class="px-4 py-3.5">Unit Name</th>
              <th class="px-4 py-3.5">Item Name</th>
              <th class="w-40 px-4 py-3.5">Items / Unit</th>
              <th class="w-36 px-4 py-3.5 whitespace-nowrap">Active</th>
              <th class="w-32 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="unit in paginatedUnitTypes"
              :key="unit.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ unit.id }}
              </td>

              <td class="px-4 py-3.5 font-semibold text-slate-900">
                {{ unit.name }}
              </td>
              <td class="px-4 py-3.5 text-slate-700">
                <span v-if="unit.item_name" class="font-medium text-slate-800">
                  {{ unit.item_name }}
                </span>
                <span v-else class="text-xs text-slate-400">—</span>
              </td>

              <td class="px-4 py-3.5">
                <span class="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums">
                  {{ unit.item }} {{ unit.item_name || (unit.item === 1 ? 'item' : 'items') }}
                </span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="unit.active"
                    :aria-label="`Toggle active status for ${unit.name}`"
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
                    {{ unit.active ? 'Active' : 'Inactive' }}
                  </span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Edit unit type"
                    aria-label="Edit unit type"
                    @click="openEditModal(unit)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="Delete unit type"
                    aria-label="Delete unit type"
                    @click="requestDelete(unit)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="filteredUnitTypes.length === 0">
              <td colspan="6" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No unit types found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Try another search term or add a new unit type.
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

    <!-- Add / Edit Unit Type Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-type-modal-title"
      @click.self="closeModal"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div class="flex items-center justify-between">
          <h2 id="unit-type-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? 'Edit Unit Type' : 'Add Unit Type' }}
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

        <form class="mt-4 space-y-4" @submit.prevent="saveUnitType">
          <div>
            <label for="unit-name" class="block text-sm font-semibold text-slate-700">
              Unit Name
            </label>
            <input
              id="unit-name"
              v-model.trim="form.name"
              type="text"
              required
              placeholder="e.g. battle box, can box"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="unit-item-name" class="block text-sm font-semibold text-slate-700">
                Item Name
              </label>
              <input
                id="unit-item-name"
                v-model.trim="form.item_name"
                type="text"
                placeholder="e.g. battle, can, piece"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="unit-item" class="block text-sm font-semibold text-slate-700">
                Items per Unit
              </label>
              <input
                id="unit-item"
                v-model.number="form.item"
                type="number"
                min="1"
                step="1"
                required
                placeholder="e.g. 12"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>
          </div>

          <p
            v-if="form.name || form.item_name"
            class="rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-700"
          >
            Preview:
            <span class="font-semibold">1 {{ form.name || 'unit' }}</span>
            =
            <span class="font-semibold tabular-nums">
              {{ form.item || 0 }} {{ form.item_name || (form.item === 1 ? 'item' : 'items') }}
            </span>
          </p>

          <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div>
              <p class="text-sm font-semibold text-slate-700">Active Status</p>
              <p class="text-xs text-slate-500">Allow this unit type to be assigned to products</p>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="form.active"
              aria-label="Toggle active status"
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
              @click="closeModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {{ editingId !== null ? 'Save Changes' : 'Create Unit Type' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      title="Delete Unit Type"
      :message="`Are you sure you want to delete &quot;${pendingDelete?.name ?? ''}&quot;?`"
      confirm-text="Delete"
      cancel-text="Cancel"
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
  title: 'Unit Type',
})

useHead({
  title: 'Unit Types | Ads Management',
})

const { unitTypes } = useUnitTypes()

const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')

const statusTabs: Array<{ label: string; value: 'all' | 'active' | 'inactive' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
]

const filteredUnitTypes = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return unitTypes.value.filter((unit) => {
    if (statusFilter.value === 'active' && !unit.active) return false
    if (statusFilter.value === 'inactive' && unit.active) return false
    if (!query) return true
    return (
      unit.name.toLowerCase().includes(query) ||
      (unit.item_name?.toLowerCase().includes(query) ?? false) ||
      String(unit.id).includes(query) ||
      String(unit.item).includes(query)
    )
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedUnitTypes,
  resetPage,
} = usePagination(filteredUnitTypes)

watch([searchQuery, statusFilter], resetPage)

function toggleActive(id: number) {
  const target = unitTypes.value.find((unit) => unit.id === id)
  if (target) {
    target.active = !target.active
  }
}

const isModalOpen = ref(false)
const editingId = ref<number | null>(null)

const form = reactive<{
  name: string
  item_name: string
  item: number
  active: boolean
}>({
  name: '',
  item_name: '',
  item: 1,
  active: true,
})

function openCreateModal() {
  editingId.value = null
  form.name = ''
  form.item_name = ''
  form.item = 1
  form.active = true
  isModalOpen.value = true
}

function openEditModal(unit: UnitType) {
  editingId.value = unit.id
  form.name = unit.name
  form.item_name = unit.item_name ?? ''
  form.item = unit.item
  form.active = unit.active
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

function saveUnitType() {
  const name = form.name.trim()
  const itemName = form.item_name.trim()
  const itemCount = Number(form.item)
  if (!name || !Number.isFinite(itemCount) || itemCount < 1) return

  if (editingId.value !== null) {
    const target = unitTypes.value.find((unit) => unit.id === editingId.value)
    if (target) {
      target.name = name
      target.item_name = itemName || undefined
      target.item = Math.floor(itemCount)
      target.active = form.active
    }
  } else {
    const nextId = unitTypes.value.reduce((max, unit) => Math.max(max, unit.id), 0) + 1
    unitTypes.value.unshift({
      id: nextId,
      name,
      item_name: itemName || undefined,
      item: Math.floor(itemCount),
      active: form.active,
    })
  }

  closeModal()
}

const pendingDelete = ref<UnitType | null>(null)

function requestDelete(unit: UnitType) {
  pendingDelete.value = unit
}

function cancelDelete() {
  pendingDelete.value = null
}

function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  unitTypes.value = unitTypes.value.filter((unit) => unit.id !== targetId)
  pendingDelete.value = null
}
</script>
