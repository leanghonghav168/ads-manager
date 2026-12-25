<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('customers.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('customers.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadCustomers"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('customers.addCustomer') }}</span>
        </button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('customers.kpiTotal') }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{{ customers.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('customers.tierSpecial') }}</p>
        <p class="mt-2 text-2xl font-bold text-amber-600 tabular-nums">{{ specialCount }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('customers.tierNormal') }}</p>
        <p class="mt-2 text-2xl font-bold text-sky-600 tabular-nums">{{ normalCount }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('customers.kpiTotalSpent') }}</p>
        <p class="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">{{ formatCurrency(totalCustomerSpent) }}</p>
      </div>
    </div>

    <!-- Feedback Banners -->
    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <div
      v-if="pageSuccess"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
      role="status"
    >
      {{ pageSuccess }}
    </div>

    <!-- Customers Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('customers.searchPlaceholder')"
              :aria-label="$t('customers.searchAria')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <select
            v-model="tierFilter"
            :aria-label="$t('customers.allTiers')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:bg-white focus:outline-none"
          >
            <option value="all">{{ $t('customers.allTiers') }}</option>
            <option value="special">{{ $t('customers.tierSpecial') }}</option>
            <option value="normal">{{ $t('customers.tierNormal') }}</option>
            <option value="walk_in">{{ $t('customers.tierWalkIn') }}</option>
          </select>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('customers.showingSummary', { shown: filteredCustomers.length, total: customers.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-16 px-5 py-3.5">{{ $t('customers.colId') }}</th>
              <th class="px-4 py-3.5">{{ $t('customers.colName') }}</th>
              <th class="px-4 py-3.5">{{ $t('customers.colPhone') }}</th>
              <th class="px-4 py-3.5">{{ $t('customers.colTier') }}</th>
              <th class="px-4 py-3.5">{{ $t('customers.colOrdersSpent') }}</th>
              <th class="px-4 py-3.5">{{ $t('common.status') }}</th>
              <th class="w-32 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && customers.length === 0">
              <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('customers.loading') }}
              </td>
            </tr>

            <tr
              v-for="cust in paginatedCustomers"
              v-else
              :key="cust.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ cust.id }}
              </td>

              <td class="px-4 py-3.5">
                <p class="font-semibold text-slate-900">{{ cust.name }}</p>
                <p v-if="cust.note" class="mt-0.5 max-w-xs truncate text-xs text-slate-400">
                  {{ cust.note }}
                </p>
              </td>

              <td class="px-4 py-3.5 font-mono text-xs text-slate-700">
                {{ cust.phone || '—' }}
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="flex flex-col gap-0.5">
                  <span
                    class="inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    :class="tierBadgeClass(cust.tier)"
                  >
                    {{ cust.price_list_name || tierLabel(cust.tier) }}
                  </span>
                  <span
                    v-if="cust.allow_negative_stock"
                    class="text-[10px] font-medium text-amber-700"
                  >
                    {{ $t('customers.negStockAllowed') }}
                  </span>
                </div>
              </td>

              <td class="px-4 py-3.5 tabular-nums">
                <p class="text-xs font-bold text-slate-900">{{ formatCurrency(cust.total_spent) }}</p>
                <p class="text-[11px] text-slate-500">
                  {{ $t('customers.ordersCount', { count: cust.orders_count }) }}
                </p>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="cust.is_active"
                    :aria-label="$t('customers.toggleAria', { name: cust.name })"
                    class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                    :class="cust.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                    @click="handleToggleActive(cust)"
                  >
                    <span
                      class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                      :class="cust.is_active ? 'translate-x-5' : 'translate-x-0'"
                    />
                  </button>
                  <span
                    class="text-xs font-semibold"
                    :class="cust.is_active ? 'text-emerald-700' : 'text-slate-500'"
                  >
                    {{ cust.is_active ? $t('common.active') : $t('common.inactive') }}
                  </span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <NuxtLink
                    :to="`/dashboard/sell/price_lists?customer_id=${cust.id}`"
                    class="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                    :title="$t('priceLists.tabCustomerPrices')"
                  >
                    {{ $t('customers.customPricesBtn') }}
                  </NuxtLink>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    :title="$t('customers.editCustomer')"
                    :aria-label="$t('customers.editCustomer')"
                    @click="openEditModal(cust)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('customers.deleteTitle')"
                    :aria-label="$t('customers.deleteTitle')"
                    @click="pendingDelete = cust"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredCustomers.length === 0">
              <td colspan="7" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('customers.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('customers.emptyDesc') }}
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

    <!-- Create / Edit Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeModal"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 class="text-lg font-semibold text-slate-900">
            {{ editingId !== null ? $t('customers.editCustomer') : $t('customers.addCustomer') }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="saveCustomer">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <div>
            <label for="cust-name" class="block text-sm font-medium text-slate-700">
              {{ $t('customers.colName') }}
            </label>
            <input
              id="cust-name"
              v-model.trim="form.name"
              type="text"
              required
              :placeholder="$t('customers.namePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="cust-phone" class="block text-sm font-medium text-slate-700">
                {{ $t('customers.colPhone') }}
              </label>
              <input
                id="cust-phone"
                v-model.trim="form.phone"
                type="text"
                placeholder="012 345 678"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="cust-tier" class="block text-sm font-medium text-slate-700">
                {{ $t('customers.colTier') }}
              </label>
              <select
                v-if="priceLists.length > 0"
                id="cust-tier"
                v-model="form.price_list_id"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option v-for="pl in priceLists" :key="pl.id" :value="pl.id">
                  {{ pl.name }} ({{ pl.code }})
                </option>
              </select>
              <select
                v-else
                id="cust-tier"
                v-model="form.tier"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option value="normal">{{ $t('customers.tierNormal') }}</option>
                <option value="special">{{ $t('customers.tierSpecial') }}</option>
                <option value="walk_in">{{ $t('customers.tierWalkIn') }}</option>
              </select>
            </div>
          </div>

          <div class="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-2.5">
            <div>
              <p class="text-xs font-semibold text-amber-900">{{ $t('customers.allowNegStockLabel') }}</p>
              <p class="text-[11px] text-amber-700">{{ $t('customers.allowNegStockHint') }}</p>
            </div>
            <input
              v-model="form.allow_negative_stock"
              type="checkbox"
              class="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-600"
            >
          </div>

          <div>
            <label for="cust-note" class="block text-sm font-medium text-slate-700">
              {{ $t('stockIn.noteLabel') }} <span class="text-xs font-normal text-slate-400">({{ $t('common.optional') }})</span>
            </label>
            <textarea
              id="cust-note"
              v-model.trim="form.note"
              rows="2"
              :placeholder="$t('customers.notePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p class="text-sm font-medium text-slate-700">{{ $t('common.active') }}</p>
              <p class="text-xs text-slate-500">{{ $t('customers.activeHint') }}</p>
            </div>
            <input
              v-model="form.is_active"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            >
          </div>

          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              @click="closeModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="isSaving"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {{ isSaving ? $t('common.saving') : editingId !== null ? $t('customers.saveChanges') : $t('customers.createCustomer') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('customers.deleteTitle')"
      :message="$t('customers.deleteMsg', { name: pendingDelete?.name ?? '' })"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import { Pencil, Plus, RefreshCw, Search, Trash2, X } from '@lucide/vue'
import type { CustomerDTO, CustomerTier } from '~/composables/useCustomers'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('customers.headTitle')),
})

const {
  customers,
  isLoading,
  fetchCustomers,
  createCustomer,
  updateCustomer,
  toggleCustomerActive,
  deleteCustomer,
} = useCustomers()
const { priceLists, fetchPriceLists } = usePricing()

const pageError = ref('')
const pageSuccess = ref('')
const searchQuery = ref('')
const tierFilter = ref<'all' | CustomerTier>('all')

const specialCount = computed(() => customers.value.filter((c) => c.tier === 'special').length)
const normalCount = computed(() => customers.value.filter((c) => c.tier === 'normal').length)
const totalCustomerSpent = computed(() =>
  customers.value.reduce((sum, c) => sum + (Number(c.total_spent) || 0), 0),
)

const filteredCustomers = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return customers.value.filter((c) => {
    if (tierFilter.value !== 'all' && c.tier !== tierFilter.value) return false
    if (!q) return true
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? '').toLowerCase().includes(q) ||
      (c.note ?? '').toLowerCase().includes(q)
    )
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedCustomers,
  resetPage,
} = usePagination(filteredCustomers)

watch([searchQuery, tierFilter], resetPage)

function tierLabel(tier: CustomerTier): string {
  if (tier === 'special') return t('customers.tierSpecial')
  if (tier === 'normal') return t('customers.tierNormal')
  return t('customers.tierWalkIn')
}

function tierBadgeClass(tier: CustomerTier): string {
  if (tier === 'special') return 'bg-amber-50 text-amber-800 border border-amber-200'
  if (tier === 'normal') return 'bg-sky-50 text-sky-700 border border-sky-200'
  return 'bg-slate-100 text-slate-700 border border-slate-200'
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as { data?: { message?: string | string[] }; statusMessage?: string }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return fetchErr?.statusMessage || fallback
}

async function loadCustomers() {
  pageError.value = ''
  try {
    await Promise.all([fetchCustomers(), fetchPriceLists()])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('customers.loadFailed'))
  }
}

onMounted(loadCustomers)

async function handleToggleActive(cust: CustomerDTO) {
  pageError.value = ''
  try {
    await toggleCustomerActive(cust.id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('customers.saveFailed'))
  }
}

const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')
const form = reactive({
  name: '',
  phone: '',
  tier: 'normal' as CustomerTier,
  price_list_id: null as number | null,
  allow_negative_stock: false,
  note: '',
  is_active: true,
})

function openCreateModal() {
  editingId.value = null
  modalError.value = ''
  form.name = ''
  form.phone = ''
  form.tier = 'normal'
  form.price_list_id =
    priceLists.value.find((pl) => pl.code === 'WHOLESALE')?.id ??
    priceLists.value[0]?.id ??
    null
  form.allow_negative_stock = false
  form.note = ''
  form.is_active = true
  isModalOpen.value = true
}

function openEditModal(cust: CustomerDTO) {
  editingId.value = cust.id
  modalError.value = ''
  form.name = cust.name
  form.phone = cust.phone ?? ''
  form.tier = cust.tier
  form.price_list_id = cust.price_list_id ?? null
  form.allow_negative_stock = Boolean(cust.allow_negative_stock)
  form.note = cust.note ?? ''
  form.is_active = cust.is_active
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function saveCustomer() {
  if (!form.name) return
  modalError.value = ''
  pageSuccess.value = ''
  isSaving.value = true
  try {
    if (editingId.value !== null) {
      await updateCustomer(editingId.value, {
        name: form.name,
        phone: form.phone || null,
        tier: form.tier,
        price_list_id: form.price_list_id,
        allow_negative_stock: form.allow_negative_stock,
        note: form.note || null,
        is_active: form.is_active,
      })
      pageSuccess.value = t('customers.msgUpdated', { name: form.name })
    } else {
      await createCustomer({
        name: form.name,
        phone: form.phone || null,
        tier: form.tier,
        price_list_id: form.price_list_id,
        allow_negative_stock: form.allow_negative_stock,
        note: form.note || null,
        is_active: form.is_active,
      })
      pageSuccess.value = t('customers.msgCreated', { name: form.name })
    }
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('customers.saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const pendingDelete = ref<CustomerDTO | null>(null)
async function confirmDelete() {
  if (!pendingDelete.value) return
  const target = pendingDelete.value
  pendingDelete.value = null
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await deleteCustomer(target.id)
    pageSuccess.value = t('customers.msgDeleted', { name: target.name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('customers.deleteFailed'))
  }
}
</script>
