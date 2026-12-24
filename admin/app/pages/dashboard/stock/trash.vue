<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('stockTrash.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('stockTrash.subtitle', { days: trashRetentionDays }) }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <NuxtLink
          to="/dashboard/stock/in_stock"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <ArrowLeft class="h-4 w-4" />
          <span>{{ $t('stockTrash.backToStockIn') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isTrashLoading"
          @click="loadTrash"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isTrashLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          v-if="trashItems.length > 0"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
          :disabled="isEmptying"
          @click="isConfirmEmptyOpen = true"
        >
          <Trash2 class="h-4 w-4" />
          <span>{{ $t('stockTrash.emptyTrashBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Summary KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockTrash.kpiRecords') }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{{ trashItems.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockTrash.kpiTotalQty') }}</p>
        <p class="mt-2 text-2xl font-bold text-rose-600 tabular-nums">{{ totalRemovedItems }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockTrash.kpiCostValue') }}</p>
        <p class="mt-2 text-2xl font-bold text-indigo-600 tabular-nums">{{ formatCurrency(totalTrashCost) }}</p>
      </div>
      <div class="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-amber-700">{{ $t('stockTrash.kpiRetention') }}</p>
        <p class="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
          {{ $t('stockTrash.retentionDaysValue', { days: trashRetentionDays }) }}
        </p>
      </div>
    </div>

    <!-- Status Banners -->
    <div
      v-if="pageSuccess"
      class="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    >
      <span>{{ pageSuccess }}</span>
      <button type="button" class="text-xs font-semibold underline" @click="pageSuccess = ''">
        {{ $t('stockIn.dismiss') }}
      </button>
    </div>

    <div
      v-if="pageError"
      class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      <span>{{ pageError }}</span>
      <button type="button" class="text-xs font-semibold underline" @click="pageError = ''">
        {{ $t('stockIn.dismiss') }}
      </button>
    </div>

    <!-- Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative flex-1 sm:max-w-sm">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model.trim="searchQuery"
            type="search"
            :placeholder="$t('stockTrash.searchPlaceholder')"
            :aria-label="$t('stockTrash.searchAria')"
            class="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('stockTrash.showingSummary', { shown: filteredTrash.length, total: trashItems.length }) }}
        </p>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('stockIn.colProduct') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockTrash.colSource') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockTrash.colQtyRemoved') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockIn.colCostIn') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockTrash.colReason') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockTrash.colRemovedAt') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockTrash.colAutoDelete') }}</th>
              <th class="px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isTrashLoading && trashItems.length === 0">
              <td colspan="8" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('stockTrash.loading') }}
              </td>
            </tr>

            <tr v-for="entry in paginatedTrash" :key="entry.id" class="transition hover:bg-slate-50/70">
              <td class="px-5 py-3.5">
                <p class="font-semibold text-slate-900">{{ entry.product_name }}</p>
                <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>{{ entry.option_label }}</span>
                  <span
                    v-if="entry.sku"
                    class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
                  >
                    {{ entry.sku }}
                  </span>
                </div>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold"
                  :class="
                    entry.source_type === 'batch'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'bg-slate-100 text-slate-600'
                  "
                >
                  {{
                    entry.source_type === 'batch' && entry.stock_batch_id
                      ? $t('stockTrash.sourceBatch', { id: entry.stock_batch_id })
                      : $t('stockIn.openingBatch')
                  }}
                </span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap tabular-nums">
                <p class="font-bold text-rose-700">
                  {{ entry.qty_removed }} {{ entry.item_unit_name || $t('expiry.pieceFallback') }}
                </p>
                <p v-if="entry.items_per_unit > 1" class="text-[11px] text-slate-500">
                  {{ formatEntryCompactQty(entry) }}
                </p>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap tabular-nums">
                <template v-if="entry.total_cost > 0">
                  <p class="font-semibold text-slate-900">{{ formatCurrency(entry.total_cost) }}</p>
                  <p class="text-[11px] text-slate-500">
                    {{ formatCurrency4(entry.cost_per_item) }} / {{ entry.item_unit_name || $t('expiry.pieceFallback') }}
                  </p>
                </template>
                <span v-else class="text-slate-400">—</span>
              </td>

              <td class="px-4 py-3.5 max-w-[220px]">
                <p class="truncate text-xs text-slate-700" :title="entry.reason || ''">
                  {{ entry.reason || '—' }}
                </p>
                <p v-if="entry.removed_by" class="text-[11px] text-slate-400">
                  {{ $t('stockTrash.byUser', { user: entry.removed_by }) }}
                </p>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                {{ formatDateTime(entry.deleted_at) }}
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                  :class="retentionBadgeClass(entry.days_remaining)"
                >
                  {{
                    entry.days_remaining <= 1
                      ? $t('stockTrash.expiresSoonDay', { days: entry.days_remaining })
                      : $t('stockTrash.daysLeft', { days: entry.days_remaining })
                  }}
                </span>
              </td>

              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    :disabled="busyTrashId === entry.id"
                    class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                    @click="handleRestore(entry)"
                  >
                    <RotateCcw class="h-3.5 w-3.5" />
                    <span>{{ $t('stockTrash.restoreBtn') }}</span>
                  </button>

                  <button
                    type="button"
                    :disabled="busyTrashId === entry.id"
                    class="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    @click="pendingDeleteEntry = entry"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                    <span>{{ $t('common.delete') }}</span>
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isTrashLoading && filteredTrash.length === 0">
              <td colspan="8" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('stockTrash.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">{{ $t('stockTrash.emptyDesc') }}</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <TablePagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total-items="totalItems"
      />
    </section>

    <ConfirmModal
      :open="Boolean(pendingDeleteEntry)"
      :title="$t('stockTrash.deleteModalTitle')"
      :message="deleteModalMsg"
      :confirm-text="$t('stockTrash.deleteForeverBtn')"
      variant="danger"
      @confirm="confirmPermanentDelete"
      @cancel="pendingDeleteEntry = null"
    />

    <ConfirmModal
      :open="isConfirmEmptyOpen"
      :title="$t('stockTrash.emptyModalTitle')"
      :message="$t('stockTrash.emptyModalMsg', { count: trashItems.length })"
      :confirm-text="$t('stockTrash.emptyTrashBtn')"
      variant="danger"
      @confirm="confirmEmptyTrash"
      @cancel="isConfirmEmptyOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, RefreshCw, RotateCcw, Search, Trash2 } from '@lucide/vue'
import type { TrashStockDTO } from '~/composables/useProductMaxOptions'
import { splitBaseUnits } from '~/composables/useUnitTypes'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Stock Trash',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('stockTrash.headTitle')),
})

const {
  trashItems,
  trashRetentionDays,
  isTrashLoading,
  fetchTrashStock,
  restoreTrashStock,
  deleteTrashItem,
  emptyTrash,
} = useProductMaxOptions()

const searchQuery = ref('')
const pageSuccess = ref('')
const pageError = ref('')
const busyTrashId = ref<number | null>(null)
const isEmptying = ref(false)
const pendingDeleteEntry = ref<TrashStockDTO | null>(null)
const isConfirmEmptyOpen = ref(false)

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as {
    data?: { message?: string | string[]; statusMessage?: string }
    statusMessage?: string
    message?: string
  }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return fetchErr?.data?.statusMessage || fetchErr?.statusMessage || fetchErr?.message || fallback
}

async function loadTrash() {
  pageError.value = ''
  try {
    await fetchTrashStock()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockTrash.loadFailed'))
  }
}

onMounted(loadTrash)

const totalRemovedItems = computed(() =>
  trashItems.value.reduce((sum, entry) => sum + (Number(entry.qty_removed) || 0), 0),
)

const totalTrashCost = computed(() =>
  trashItems.value.reduce((sum, entry) => sum + (Number(entry.total_cost) || 0), 0),
)

const filteredTrash = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return trashItems.value
  return trashItems.value.filter(
    (entry) =>
      entry.product_name.toLowerCase().includes(q) ||
      entry.option_label.toLowerCase().includes(q) ||
      (entry.sku ?? '').toLowerCase().includes(q) ||
      (entry.reason ?? '').toLowerCase().includes(q) ||
      (entry.removed_by ?? '').toLowerCase().includes(q),
  )
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedTrash,
  resetPage,
} = usePagination(filteredTrash)

watch(searchQuery, resetPage)

function formatEntryCompactQty(entry: TrashStockDTO): string {
  const split = splitBaseUnits(entry.qty_removed, entry.items_per_unit)
  const parts: string[] = []
  if (split.units > 0) parts.push(`${split.units} ${entry.unit_name || t('expiry.boxFallback')}`)
  if (split.items > 0) parts.push(`${split.items} ${entry.item_unit_name || t('expiry.pieceFallback')}`)
  return parts.join(' + ')
}

function retentionBadgeClass(daysRemaining: number): string {
  if (daysRemaining <= 3) return 'border-rose-200 bg-rose-50 text-rose-700'
  if (daysRemaining <= 7) return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-slate-200 bg-slate-100 text-slate-700'
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function formatCurrency4(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value)
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString(locale.value === 'en' ? 'en-US' : 'km-KH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function handleRestore(entry: TrashStockDTO) {
  busyTrashId.value = entry.id
  pageError.value = ''
  pageSuccess.value = ''
  try {
    const res = await restoreTrashStock(entry.id)
    pageSuccess.value = t('stockTrash.restoreSuccess', {
      count: res.restored_qty,
      name: entry.product_name,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockTrash.restoreFailed'))
  } finally {
    busyTrashId.value = null
  }
}

const deleteModalMsg = computed(() => {
  if (!pendingDeleteEntry.value) return ''
  return t('stockTrash.deleteModalMsg', {
    name: pendingDeleteEntry.value.product_name,
    count: pendingDeleteEntry.value.qty_removed,
  })
})

async function confirmPermanentDelete() {
  if (!pendingDeleteEntry.value) return
  const target = pendingDeleteEntry.value
  pendingDeleteEntry.value = null
  busyTrashId.value = target.id
  pageError.value = ''
  try {
    await deleteTrashItem(target.id)
    pageSuccess.value = t('stockTrash.deleteSuccess', { name: target.product_name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockTrash.deleteFailed'))
  } finally {
    busyTrashId.value = null
  }
}

async function confirmEmptyTrash() {
  isConfirmEmptyOpen.value = false
  isEmptying.value = true
  pageError.value = ''
  try {
    const deletedCount = await emptyTrash()
    pageSuccess.value = t('stockTrash.emptySuccess', { count: deletedCount })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockTrash.deleteFailed'))
  } finally {
    isEmptying.value = false
  }
}
</script>
