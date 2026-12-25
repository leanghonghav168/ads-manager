<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('profitReport.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('profitReport.subtitle') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <select
          v-model="selectedDays"
          :aria-label="$t('dashboard.dateRangeAria')"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-600 focus:outline-none"
          @change="loadReport"
        >
          <option value="7">{{ $t('dashboard.last7Days') }}</option>
          <option value="30">{{ $t('dashboard.last30Days') }}</option>
          <option value="90">{{ $t('dashboard.last90Days') }}</option>
          <option value="all">{{ $t('common.all') }}</option>
        </select>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadReport"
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

    <template v-if="report">
      <!-- Top Financial & Inventory KPIs -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('profitReport.kpiNetRevenue') }}
          </p>
          <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {{ formatCurrency(report.summary.net_revenue) }}
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums">
            {{ $t('profitReport.ordersUnitsSub', { orders: report.summary.orders_count, units: report.summary.units_sold }) }}
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('profitReport.kpiTotalCost') }}
          </p>
          <p class="mt-2 text-2xl font-bold text-slate-800 tabular-nums">
            {{ formatCurrency(report.summary.total_cost) }}
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums">
            {{ $t('profitReport.discountsSub', { amount: formatCurrency(report.summary.discounts) }) }}
          </p>
        </div>

        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {{ $t('profitReport.kpiGrossProfit') }}
          </p>
          <p
            class="mt-2 text-2xl font-bold tabular-nums"
            :class="report.summary.gross_profit >= 0 ? 'text-emerald-700' : 'text-rose-600'"
          >
            {{ formatCurrency(report.summary.gross_profit) }}
          </p>
          <p class="mt-1 text-xs text-emerald-700/80 tabular-nums">
            {{ $t('profitReport.marginMarkupSub', { margin: report.summary.margin_percent.toFixed(1), markup: report.summary.markup_percent.toFixed(1) }) }}
          </p>
        </div>

        <div class="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-700">
            {{ $t('profitReport.kpiStockValue') }}
          </p>
          <p class="mt-2 text-2xl font-bold text-indigo-700 tabular-nums">
            {{ formatCurrency(report.inventory.total_stock_value) }}
          </p>
          <p class="mt-1 text-xs text-indigo-700/80 tabular-nums">
            {{ $t('profitReport.sellableItemsSub', { count: report.inventory.total_sellable_items }) }}
          </p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('profitReport.kpiPotentialRev') }}
          </p>
          <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {{ formatCurrency(report.inventory.potential_walk_in_revenue) }}
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums">
            {{ $t('profitReport.activeBatchesSub', { batches: report.inventory.active_batches_count, below: report.summary.below_cost_orders_count }) }}
          </p>
        </div>
      </div>

      <!-- Sales by Customer Tier & Low-Margin Alerts -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Customer Tiers Breakdown -->
        <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-5">
          <div class="border-b border-slate-200 px-5 py-4">
            <h2 class="text-base font-bold text-slate-900">{{ $t('profitReport.byTierTitle') }}</h2>
            <p class="text-xs text-slate-500">{{ $t('profitReport.byTierSubtitle') }}</p>
          </div>
          <div class="divide-y divide-slate-100">
            <div
              v-for="row in report.by_tier"
              :key="row.tier"
              class="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
            >
              <div>
                <p class="font-semibold text-slate-900">{{ tierLabel(row.tier) }}</p>
                <p class="text-xs text-slate-500 tabular-nums">
                  {{ $t('customers.ordersCount', { count: row.orders_count }) }}
                  · {{ $t('profitReport.costInline', { cost: formatCurrency(row.cost) }) }}
                </p>
              </div>
              <div class="text-right tabular-nums">
                <p class="font-bold text-slate-900">{{ formatCurrency(row.revenue) }}</p>
                <p
                  class="text-xs font-semibold"
                  :class="row.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ row.profit >= 0 ? '+' : '' }}{{ formatCurrency(row.profit) }} ({{ row.margin_percent.toFixed(1) }}%)
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Low / Negative Margin Price Alerts -->
        <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 class="text-base font-bold text-slate-900">{{ $t('profitReport.alertsTitle') }}</h2>
              <p class="text-xs text-slate-500">{{ $t('profitReport.alertsSubtitle') }}</p>
            </div>
            <span
              v-if="report.low_margin_alerts.length > 0"
              class="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700"
            >
              {{ report.low_margin_alerts.length }}
            </span>
          </div>

          <div v-if="report.low_margin_alerts.length === 0" class="px-5 py-10 text-center text-xs text-slate-500">
            {{ $t('profitReport.noAlerts') }}
          </div>

          <div v-else class="max-h-72 overflow-y-auto divide-y divide-slate-100">
            <div
              v-for="alert in report.low_margin_alerts"
              :key="`${alert.max_option_id}-${alert.customer_tier}`"
              class="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
            >
              <div>
                <p class="font-semibold text-slate-900">
                  {{ alert.product_name }}
                  <span class="font-normal text-slate-500">({{ alert.option_label }})</span>
                </p>
                <p class="mt-0.5 text-slate-500 tabular-nums">
                  <span class="font-semibold text-slate-700">{{ tierLabel(alert.customer_tier) }}</span>
                  · {{ $t('profitReport.sellVsCost', { sell: formatCurrency(alert.box_price), cost: formatCurrency(alert.fifo_cost_per_unit) }) }}
                </p>
              </div>
              <span
                class="rounded-full px-2.5 py-0.5 font-bold tabular-nums"
                :class="alert.is_below_cost ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'"
              >
                {{ alert.margin_percent.toFixed(1) }}%
              </span>
            </div>
          </div>
        </section>
      </div>

      <!-- Profit by Product -->
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div class="border-b border-slate-200 px-5 py-4">
          <h2 class="text-base font-bold text-slate-900">{{ $t('profitReport.byProductTitle') }}</h2>
          <p class="text-xs text-slate-500">{{ $t('profitReport.byProductSubtitle') }}</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-5 py-3">{{ $t('stockIn.colProduct') }}</th>
                <th class="px-4 py-3">{{ $t('stockIn.colOptionCombination') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colSoldItems') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colRevenue') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colCost') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colProfit') }}</th>
                <th class="px-5 py-3 text-right">{{ $t('profitReport.colMargin') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-if="report.by_product.length === 0">
                <td colspan="7" class="px-5 py-10 text-center text-sm text-slate-500">
                  {{ $t('profitReport.noSalesInRange') }}
                </td>
              </tr>
              <tr v-for="row in report.by_product" :key="`${row.product_name}-${row.option_label}`" class="hover:bg-slate-50/70">
                <td class="px-5 py-3 font-semibold text-slate-900">{{ row.product_name }}</td>
                <td class="px-4 py-3 text-xs text-slate-600">{{ row.option_label }}</td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-700">{{ row.units_sold }}</td>
                <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{{ formatCurrency(row.revenue) }}</td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatCurrency(row.cost) }}</td>
                <td
                  class="px-4 py-3 text-right font-bold tabular-nums"
                  :class="row.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ formatCurrency(row.profit) }}
                </td>
                <td class="px-5 py-3 text-right tabular-nums text-xs font-semibold text-slate-700">
                  {{ row.margin_percent.toFixed(1) }}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Profit by Customer -->
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div class="border-b border-slate-200 px-5 py-4">
          <h2 class="text-base font-bold text-slate-900">{{ $t('profitReport.byCustomerTitle') }}</h2>
          <p class="text-xs text-slate-500">{{ $t('profitReport.byCustomerSubtitle') }}</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-5 py-3">{{ $t('customers.colName') }}</th>
                <th class="px-4 py-3">{{ $t('customers.colTier') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('orderHistory.kpiTotalOrders') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colSoldItems') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colRevenue') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colCost') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('profitReport.colProfit') }}</th>
                <th class="px-5 py-3 text-right">{{ $t('profitReport.colMargin') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-if="!report.by_customer || report.by_customer.length === 0">
                <td colspan="8" class="px-5 py-10 text-center text-sm text-slate-500">
                  {{ $t('profitReport.noSalesInRange') }}
                </td>
              </tr>
              <tr
                v-for="cust in report.by_customer"
                :key="`${cust.customer_id ?? 'anon'}-${cust.customer_name}`"
                class="hover:bg-slate-50/70"
              >
                <td class="px-5 py-3 font-semibold text-slate-900">{{ cust.customer_name }}</td>
                <td class="px-4 py-3 text-xs text-slate-600">{{ tierLabel(cust.customer_tier) }}</td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-700">{{ cust.orders_count }}</td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-700">{{ cust.units_sold }}</td>
                <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{{ formatCurrency(cust.revenue) }}</td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatCurrency(cust.cost) }}</td>
                <td
                  class="px-4 py-3 text-right font-bold tabular-nums"
                  :class="cust.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ formatCurrency(cust.profit) }}
                </td>
                <td class="px-5 py-3 text-right tabular-nums text-xs font-semibold text-slate-700">
                  {{ cust.margin_percent.toFixed(1) }}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import type { CustomerTier } from '~/composables/useCustomers'
import type { ProfitReportDTO } from '~/composables/useOrders'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('profitReport.headTitle')),
})

const { fetchProfitReport } = useOrders()

const selectedDays = ref('30')
const isLoading = ref(false)
const pageError = ref('')
const report = ref<ProfitReportDTO | null>(null)

function tierLabel(tier: CustomerTier): string {
  if (tier === 'special') return t('customers.tierSpecial')
  if (tier === 'normal') return t('customers.tierNormal')
  return t('customers.tierWalkIn')
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

async function loadReport() {
  isLoading.value = true
  pageError.value = ''
  try {
    report.value = await fetchProfitReport(selectedDays.value)
  } catch (err: unknown) {
    const fetchErr = err as { data?: { message?: string }; statusMessage?: string }
    pageError.value = fetchErr?.data?.message || fetchErr?.statusMessage || t('profitReport.loadFailed')
  } finally {
    isLoading.value = false
  }
}

onMounted(loadReport)
</script>
