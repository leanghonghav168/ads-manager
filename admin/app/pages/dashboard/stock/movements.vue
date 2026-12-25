<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('stockMovements.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">{{ $t('stockMovements.subtitle') }}</p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadAll"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>
      </div>
    </div>

    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
      <button
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
        :class="
          activeTab === 'movements'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = 'movements'"
      >
        {{ $t('stockMovements.tabMovements') }} ({{ filteredMovements.length }})
      </button>

      <button
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
        :class="
          activeTab === 'purchases'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = 'purchases'"
      >
        {{ $t('stockMovements.tabPurchases') }} ({{ filteredPurchases.length }})
      </button>
    </div>

    <!-- Toolbar -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-72">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('stockMovements.searchPlaceholder')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
            >
          </div>

          <select
            v-if="activeTab === 'movements'"
            v-model="movementTypeFilter"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">{{ $t('stockMovements.allTypes') }}</option>
            <option value="purchase_in">{{ $t('stockMovements.typePurchaseIn') }}</option>
            <option value="sale_out">{{ $t('stockMovements.typeSaleOut') }}</option>
            <option value="sale_cancel_in">{{ $t('stockMovements.typeSaleCancelIn') }}</option>
            <option value="trash_out">{{ $t('stockMovements.typeTrashOut') }}</option>
            <option value="trash_restore_in">{{ $t('stockMovements.typeTrashRestoreIn') }}</option>
            <option value="write_off">{{ $t('stockMovements.typeWriteOff') }}</option>
            <option value="adjustment">{{ $t('stockMovements.typeAdjustment') }}</option>
          </select>
        </div>
      </div>

      <!-- Movements Table -->
      <div v-if="activeTab === 'movements'" class="overflow-x-auto">
        <table class="w-full min-w-[900px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('orderHistory.colDate') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockIn.colProduct') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockMovements.colType') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockMovements.colQtyDelta') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockMovements.colBalanceAfter') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockIn.colCostIn') }}</th>
              <th class="px-5 py-3.5">{{ $t('stockTrash.colReason') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="mov in paginatedMovements" :key="mov.id" class="hover:bg-slate-50/70">
              <td class="px-5 py-3 text-slate-500 tabular-nums whitespace-nowrap">{{ formatDateTime(mov.created_at) }}</td>
              <td class="px-4 py-3">
                <p class="font-semibold text-slate-900">{{ mov.product_name }}</p>
                <p class="text-[11px] text-slate-500">{{ mov.option_label }}</p>
              </td>
              <td class="px-4 py-3 whitespace-nowrap">
                <span class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="typeBadgeClass(mov.movement_type)">
                  {{ typeLabel(mov.movement_type) }}
                </span>
              </td>
              <td
                class="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap"
                :class="mov.qty_change_base >= 0 ? 'text-emerald-600' : 'text-rose-600'"
              >
                {{ mov.qty_change_base >= 0 ? `+${mov.qty_change_base}` : mov.qty_change_base }}
              </td>
              <td class="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                {{ mov.balance_after_base }}
              </td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                {{ formatCurrency(mov.total_cost) }}
                <span class="block text-[10px] text-slate-400">{{ formatCurrency4(mov.unit_cost_base) }}</span>
              </td>
              <td class="px-5 py-3 text-slate-600">
                {{ mov.reason || '—' }}
                <span v-if="mov.reference_type && mov.reference_id" class="block font-mono text-[10px] text-slate-400">
                  {{ mov.reference_type }} #{{ mov.reference_id }}
                </span>
              </td>
            </tr>
            <tr v-if="!isLoading && filteredMovements.length === 0">
              <td colspan="7" class="px-5 py-10 text-center text-slate-500">{{ $t('stockMovements.emptyMovements') }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Immutable Purchase History Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[900px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('stockIn.colStockInDate') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockIn.colProduct') }}</th>
              <th class="px-4 py-3.5">{{ $t('stockIn.supplierOptLabel') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockMovements.colBaseQty') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockMovements.colUnitPurchase') }}</th>
              <th class="px-4 py-3.5 text-right">{{ $t('stockIn.grandTotalCostLabel') }}</th>
              <th class="px-5 py-3.5">{{ $t('stockIn.noteLabel') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="pur in paginatedPurchases" :key="pur.id" class="hover:bg-slate-50/70">
              <td class="px-5 py-3 text-slate-600 tabular-nums whitespace-nowrap">{{ pur.purchase_date }}</td>
              <td class="px-4 py-3">
                <p class="font-semibold text-slate-900">{{ pur.product_name }}</p>
                <p class="text-[11px] text-slate-500">{{ pur.option_label }}</p>
              </td>
              <td class="px-4 py-3 text-slate-700">{{ pur.supplier_name || '—' }}</td>
              <td class="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                {{ pur.qty_base + pur.free_qty_base }}
                <span v-if="pur.free_qty_base > 0" class="block text-[10px] text-emerald-600">
                  +{{ pur.free_qty_base }} free
                </span>
              </td>
              <td class="px-4 py-3 text-right text-slate-700 tabular-nums">
                {{ formatCurrency4(pur.cost_per_base_unit) }} / base
              </td>
              <td class="px-4 py-3 text-right font-bold text-indigo-700 tabular-nums">
                {{ formatCurrency(pur.total_cost) }}
              </td>
              <td class="px-5 py-3 text-slate-500">{{ pur.note || '—' }}</td>
            </tr>
            <tr v-if="!isLoading && filteredPurchases.length === 0">
              <td colspan="7" class="px-5 py-10 text-center text-slate-500">{{ $t('stockMovements.emptyPurchases') }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <TablePagination
        v-if="activeTab === 'movements'"
        v-model:current-page="movPage"
        v-model:page-size="movPageSize"
        :total-items="movTotal"
      />
      <TablePagination
        v-else
        v-model:current-page="purPage"
        v-model:page-size="purPageSize"
        :total-items="purTotal"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { RefreshCw, Search } from '@lucide/vue'
import type {
  PurchaseItemDTO,
  StockMovementDTO,
  StockMovementType,
} from '~/composables/useProductMaxOptions'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Stock Movements',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('stockMovements.headTitle')),
})

const { fetchStockMovements, fetchPurchaseHistory } = useProductMaxOptions()

const activeTab = ref<'movements' | 'purchases'>('movements')
const movements = ref<StockMovementDTO[]>([])
const purchases = ref<PurchaseItemDTO[]>([])
const isLoading = ref(false)
const pageError = ref('')
const searchQuery = ref('')
const movementTypeFilter = ref<'all' | StockMovementType>('all')

async function loadAll() {
  isLoading.value = true
  pageError.value = ''
  try {
    const [mov, pur] = await Promise.all([
      fetchStockMovements(undefined, 300),
      fetchPurchaseHistory(undefined, 300),
    ])
    movements.value = mov
    purchases.value = pur
  } catch (err: unknown) {
    pageError.value = err instanceof Error ? err.message : t('stockMovements.loadFailed')
  } finally {
    isLoading.value = false
  }
}

onMounted(loadAll)

const filteredMovements = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return movements.value.filter((m) => {
    if (movementTypeFilter.value !== 'all' && m.movement_type !== movementTypeFilter.value) {
      return false
    }
    if (!q) return true
    return (
      m.product_name.toLowerCase().includes(q) ||
      m.option_label.toLowerCase().includes(q) ||
      (m.reason ?? '').toLowerCase().includes(q)
    )
  })
})

const filteredPurchases = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return purchases.value
  return purchases.value.filter(
    (p) =>
      p.product_name.toLowerCase().includes(q) ||
      p.option_label.toLowerCase().includes(q) ||
      (p.supplier_name ?? '').toLowerCase().includes(q) ||
      (p.note ?? '').toLowerCase().includes(q),
  )
})

const {
  currentPage: movPage,
  pageSize: movPageSize,
  totalItems: movTotal,
  paginatedItems: paginatedMovements,
  resetPage: resetMovPage,
} = usePagination(filteredMovements)

const {
  currentPage: purPage,
  pageSize: purPageSize,
  totalItems: purTotal,
  paginatedItems: paginatedPurchases,
  resetPage: resetPurPage,
} = usePagination(filteredPurchases)

watch([searchQuery, movementTypeFilter], () => {
  resetMovPage()
  resetPurPage()
})

function typeLabel(type: StockMovementType): string {
  const map: Record<StockMovementType, string> = {
    purchase_in: t('stockMovements.typePurchaseIn'),
    sale_out: t('stockMovements.typeSaleOut'),
    sale_cancel_in: t('stockMovements.typeSaleCancelIn'),
    trash_out: t('stockMovements.typeTrashOut'),
    trash_restore_in: t('stockMovements.typeTrashRestoreIn'),
    write_off: t('stockMovements.typeWriteOff'),
    adjustment: t('stockMovements.typeAdjustment'),
  }
  return map[type] ?? type
}

function typeBadgeClass(type: StockMovementType): string {
  if (type === 'purchase_in' || type === 'sale_cancel_in' || type === 'trash_restore_in') {
    return 'bg-emerald-50 text-emerald-700'
  }
  if (type === 'sale_out') return 'bg-indigo-50 text-indigo-700'
  if (type === 'write_off' || type === 'trash_out') return 'bg-rose-50 text-rose-700'
  return 'bg-amber-50 text-amber-700'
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
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(locale.value === 'en' ? 'en-US' : 'km-KH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
</script>
