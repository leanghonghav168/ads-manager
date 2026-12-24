<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('orderHistory.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('orderHistory.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadOrders"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <NuxtLink
          to="/dashboard/sell"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <ShoppingCart class="h-4 w-4" />
          <span>{{ $t('orderHistory.openPos') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Summary KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('orderHistory.kpiTotalOrders') }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{{ orders.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('orderHistory.kpiCompleted') }}</p>
        <p class="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">{{ completedCount }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('orderHistory.kpiCancelled') }}</p>
        <p class="mt-2 text-2xl font-bold text-rose-600 tabular-nums">{{ cancelledCount }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('orderHistory.kpiCompletedRevenue') }}</p>
        <p class="mt-2 text-2xl font-bold text-indigo-600 tabular-nums">
          {{ formatCurrency(completedRevenue) }}
        </p>
      </div>
      <div class="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-emerald-700">{{ $t('orderHistory.kpiCompletedProfit') }}</p>
        <p
          class="mt-2 text-2xl font-bold tabular-nums"
          :class="completedProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'"
        >
          {{ formatCurrency(completedProfit) }}
        </p>
        <p class="mt-0.5 text-[11px] font-medium text-emerald-700/80 tabular-nums">
          {{ $t('orderHistory.profitMarginSub', { margin: completedMarginPct.toFixed(1), cost: formatCurrency(completedCost) }) }}
        </p>
      </div>
    </div>

    <!-- Banners -->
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

    <!-- Orders Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Filter Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('orderHistory.searchPlaceholder')"
              :aria-label="$t('orderHistory.searchAria')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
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

          <select
            v-model="paymentFilter"
            :aria-label="$t('orderHistory.allPayments')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">{{ $t('orderHistory.allPayments') }}</option>
            <option value="Cash">{{ $t('pos.payCash') }}</option>
            <option value="Card">{{ $t('pos.payCard') }}</option>
            <option value="QR / Bank">{{ $t('pos.payQrBank') }}</option>
          </select>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('orderHistory.showingSummary', { shown: filteredOrders.length, total: orders.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('orderHistory.colOrderNum') }}</th>
              <th class="px-4 py-3.5">{{ $t('orderHistory.colCustomer') }}</th>
              <th class="px-4 py-3.5">{{ $t('orderHistory.colItems') }}</th>
              <th class="px-4 py-3.5">{{ $t('orderHistory.colPayment') }}</th>
              <th class="px-4 py-3.5">{{ $t('orderHistory.colTotal') }}</th>
              <th class="px-4 py-3.5">{{ $t('common.status') }}</th>
              <th class="px-4 py-3.5">{{ $t('orderHistory.colDate') }}</th>
              <th class="px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && orders.length === 0">
              <td colspan="8" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('orderHistory.loading') }}
              </td>
            </tr>

            <template v-for="order in paginatedOrders" v-else :key="order.id">
              <tr class="transition hover:bg-slate-50/80">
                <td class="px-5 py-3.5 whitespace-nowrap">
                  <span class="font-mono text-xs font-bold text-slate-900">
                    {{ order.order_number }}
                  </span>
                </td>

                <td class="px-4 py-3.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <p class="font-semibold text-slate-900">{{ order.customer_name }}</p>
                    <span
                      class="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      :class="tierBadgeClass(order.customer_tier)"
                    >
                      {{ tierLabel(order.customer_tier) }}
                    </span>
                  </div>
                  <p v-if="order.note" class="truncate text-xs text-slate-400">
                    {{ order.note }}
                  </p>
                </td>

                <td class="px-4 py-3.5">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    @click="toggleExpand(order.id)"
                  >
                    <span class="font-semibold tabular-nums">
                      {{ $t('orderHistory.itemsCount', { count: orderItemUnits(order) }) }}
                    </span>
                    <ChevronDown
                      class="h-3.5 w-3.5 text-slate-400 transition-transform duration-150"
                      :class="{ 'rotate-180': expandedRows[order.id] }"
                    />
                  </button>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span class="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {{ paymentLabel(order.payment_method) }}
                  </span>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap tabular-nums">
                  <p class="font-bold text-slate-900">{{ formatCurrency(order.total) }}</p>
                  <p v-if="order.discount > 0" class="text-[11px] text-rose-600">
                    {{ $t('orderHistory.discShort', { amount: formatCurrency(order.discount) }) }}
                  </p>
                  <div v-if="order.status === 'completed'" class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="text-slate-500">
                      {{ $t('orderHistory.costShort', { cost: formatCurrency(order.total_cost || 0) }) }}
                    </span>
                    <span
                      class="font-semibold"
                      :class="(order.profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                    >
                      {{ $t('orderHistory.profitShort', { profit: formatCurrency(order.profit || 0) }) }}
                    </span>
                    <span
                      v-if="order.has_below_cost"
                      class="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700"
                    >
                      {{ $t('orderHistory.belowCostBadge') }}
                    </span>
                  </div>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    :class="
                      order.status === 'cancelled'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    "
                  >
                    {{ statusLabel(order.status) }}
                  </span>
                </td>

                <td class="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                  {{ formatDateTime(order.created_at) }}
                </td>

                <td class="px-5 py-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      @click="activeOrder = order"
                    >
                      <ReceiptText class="h-3.5 w-3.5" />
                      <span>{{ $t('orderHistory.receiptBtn') }}</span>
                    </button>

                    <button
                      v-if="order.status === 'completed'"
                      type="button"
                      class="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      :disabled="cancellingOrderId === order.id"
                      @click="pendingCancelOrder = order"
                    >
                      <RotateCcw class="h-3.5 w-3.5" />
                      <span>{{ cancellingOrderId === order.id ? $t('pos.cancelling') : $t('common.cancel') }}</span>
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Expanded Order Items Breakdown -->
              <tr v-if="expandedRows[order.id]" class="bg-slate-50/70">
                <td colspan="8" class="px-5 py-4">
                  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <table class="w-full border-collapse text-left text-xs">
                      <thead class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th class="px-4 py-2.5">{{ $t('stockIn.colProduct') }}</th>
                          <th class="px-4 py-2.5">{{ $t('stockIn.colOptionCombination') }}</th>
                          <th class="px-4 py-2.5">{{ $t('stockIn.colSku') }}</th>
                          <th class="px-4 py-2.5">{{ $t('orderHistory.colUnitPrice') }}</th>
                          <th class="px-4 py-2.5">{{ $t('orderHistory.colQty') }}</th>
                          <th class="px-4 py-2.5 text-right">{{ $t('orderHistory.colLineTotal') }}</th>
                          <th class="px-4 py-2.5 text-right">{{ $t('orderHistory.colCost') }}</th>
                          <th class="px-4 py-2.5 text-right">{{ $t('orderHistory.colProfit') }}</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        <tr v-for="item in order.items" :key="item.id">
                          <td class="px-4 py-2.5 font-semibold text-slate-900">
                            {{ item.product_name }}
                          </td>
                          <td class="px-4 py-2.5 text-slate-600">
                            {{ item.option_label }}
                          </td>
                          <td class="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                            {{ item.sku || '—' }}
                          </td>
                          <td class="px-4 py-2.5 tabular-nums text-slate-700">
                            {{ formatCurrency(item.unit_price) }}
                          </td>
                          <td class="px-4 py-2.5 font-semibold tabular-nums text-slate-900">
                            {{ formatOrderItemQty(item) }}
                          </td>
                          <td class="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                            {{ formatCurrency(item.line_total) }}
                          </td>
                          <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">
                            {{ formatCurrency(item.total_cost || 0) }}
                          </td>
                          <td
                            class="px-4 py-2.5 text-right font-semibold tabular-nums"
                            :class="(item.profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                          >
                            {{ formatCurrency(item.profit || 0) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>
            </template>

            <tr v-if="!isLoading && filteredOrders.length === 0">
              <td colspan="8" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('orderHistory.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('orderHistory.emptyDesc') }}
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

    <!-- Order Receipt Modal -->
    <div
      v-if="activeOrder"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="activeOrder = null"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div class="flex items-start justify-between">
          <div>
            <h3 class="text-base font-bold text-slate-900">
              {{ $t('orderHistory.receiptTitle', { number: activeOrder.order_number }) }}
            </h3>
            <p class="text-xs text-slate-500">
              {{ formatDateTime(activeOrder.created_at) }}
            </p>
          </div>

          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="activeOrder = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="mt-4 space-y-2 border-y border-slate-200 py-3 text-xs">
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('pos.customer') }}</span>
            <span class="font-semibold text-slate-800">{{ activeOrder.customer_name }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('customers.colTier') }}</span>
            <span
              class="rounded-md px-2 py-0.5 text-[11px] font-semibold"
              :class="tierBadgeClass(activeOrder.customer_tier)"
            >
              {{ tierLabel(activeOrder.customer_tier) }}
            </span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('pos.payment') }}</span>
            <span class="font-semibold text-slate-800">{{ paymentLabel(activeOrder.payment_method) }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('common.status') }}</span>
            <span
              class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="
                activeOrder.status === 'cancelled'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              "
            >
              {{ statusLabel(activeOrder.status) }}
            </span>
          </div>
        </div>

        <div class="max-h-56 divide-y divide-slate-100 overflow-y-auto py-2 text-xs">
          <div
            v-for="item in activeOrder.items"
            :key="item.id"
            class="flex items-center justify-between gap-2 py-2"
          >
            <div>
              <p class="font-semibold text-slate-900">
                {{ item.product_name }}
                <span class="text-slate-500">× {{ formatOrderItemQty(item) }}</span>
              </p>
              <p class="text-[11px] text-slate-500">{{ item.option_label }}</p>
            </div>
            <span class="font-semibold text-slate-900 tabular-nums">
              {{ formatCurrency(item.line_total) }}
            </span>
          </div>
        </div>

        <div class="space-y-1 border-t border-slate-200 pt-3 text-xs">
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('pos.subtotal') }}</span>
            <span class="tabular-nums">{{ formatCurrency(activeOrder.subtotal) }}</span>
          </div>
          <div v-if="activeOrder.discount > 0" class="flex justify-between text-rose-600">
            <span>{{ $t('pos.discount') }}</span>
            <span class="tabular-nums">-{{ formatCurrency(activeOrder.discount) }}</span>
          </div>
          <div class="flex justify-between pt-1 text-sm font-bold text-slate-900">
            <span>{{ $t('pos.total') }}</span>
            <span class="text-indigo-600 tabular-nums">{{ formatCurrency(activeOrder.total) }}</span>
          </div>
          <div v-if="activeOrder.status === 'completed'" class="mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-[11px] text-slate-500">
            <span>{{ $t('orderHistory.costShort', { cost: formatCurrency(activeOrder.total_cost || 0) }) }}</span>
            <span
              class="font-semibold"
              :class="(activeOrder.profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'"
            >
              {{ $t('orderHistory.profitShort', { profit: formatCurrency(activeOrder.profit || 0) }) }}
            </span>
          </div>
        </div>

        <div class="mt-5 flex justify-end gap-2">
          <button
            v-if="activeOrder.status === 'completed'"
            type="button"
            class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            @click="promptCancelFromReceipt(activeOrder)"
          >
            {{ $t('orderHistory.cancelAndRestore') }}
          </button>
          <button
            type="button"
            class="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            @click="activeOrder = null"
          >
            {{ $t('common.close') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Cancel Order Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingCancelOrder)"
      :title="$t('orderHistory.cancelModalTitle')"
      :message="cancelModalMessage"
      :confirm-text="$t('orderHistory.cancelOrderBtn')"
      :cancel-text="$t('orderHistory.keepOrderBtn')"
      variant="danger"
      @confirm="confirmCancelOrder"
      @cancel="pendingCancelOrder = null"
    />
  </div>
</template>

<script setup lang="ts">
import {
  ChevronDown,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  X,
} from '@lucide/vue'
import type { OrderDTO, OrderItemDTO } from '~/composables/useOrders'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Order History',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('orderHistory.headTitle')),
})

const { orders, isLoading, fetchOrders, cancelOrder } = useOrders()

const pageError = ref('')
const pageSuccess = ref('')
const cancellingOrderId = ref<number | null>(null)
const expandedRows = reactive<Record<number, boolean>>({})
const activeOrder = ref<OrderDTO | null>(null)
const pendingCancelOrder = ref<OrderDTO | null>(null)

function paymentLabel(method: string): string {
  if (method === 'Cash') return t('pos.payCash')
  if (method === 'Card') return t('pos.payCard')
  if (method === 'QR / Bank') return t('pos.payQrBank')
  return method
}

function statusLabel(status: string): string {
  if (status === 'cancelled') return t('orderHistory.statusCancelled')
  if (status === 'completed') return t('orderHistory.statusCompleted')
  return status
}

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

async function loadOrders() {
  pageError.value = ''
  try {
    await fetchOrders()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('orderHistory.loadFailed'))
  }
}

onMounted(loadOrders)

// KPIs
const completedCount = computed(
  () => orders.value.filter((order) => order.status === 'completed').length,
)
const cancelledCount = computed(
  () => orders.value.filter((order) => order.status === 'cancelled').length,
)
const completedRevenue = computed(() =>
  orders.value
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0),
)
const completedCost = computed(() =>
  orders.value
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + (Number(order.total_cost) || 0), 0),
)
const completedProfit = computed(() =>
  orders.value
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + (Number(order.profit) || 0), 0),
)
const completedMarginPct = computed(() =>
  completedRevenue.value > 0 ? (completedProfit.value / completedRevenue.value) * 100 : 0,
)

function tierLabel(tier?: string): string {
  if (tier === 'special') return t('customers.tierSpecial')
  if (tier === 'normal') return t('customers.tierNormal')
  return t('customers.tierWalkIn')
}

function tierBadgeClass(tier?: string): string {
  if (tier === 'special') return 'bg-amber-50 text-amber-700 border border-amber-200'
  if (tier === 'normal') return 'bg-indigo-50 text-indigo-700 border border-indigo-200'
  return 'bg-slate-100 text-slate-600 border border-slate-200'
}

// Filters & Pagination
const searchQuery = ref('')
const statusFilter = ref<'all' | 'completed' | 'cancelled'>('all')
const statusTabs = computed<Array<{ label: string; value: 'all' | 'completed' | 'cancelled' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('orderHistory.statusCompleted'), value: 'completed' },
  { label: t('orderHistory.statusCancelled'), value: 'cancelled' },
])
const paymentFilter = ref<'all' | 'Cash' | 'Card' | 'QR / Bank'>('all')

const filteredOrders = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return orders.value.filter((order) => {
    const matchesStatus =
      statusFilter.value === 'all' || order.status === statusFilter.value

    const matchesPayment =
      paymentFilter.value === 'all' || order.payment_method === paymentFilter.value

    const matchesQuery =
      !query ||
      order.order_number.toLowerCase().includes(query) ||
      order.customer_name.toLowerCase().includes(query) ||
      (order.note ?? '').toLowerCase().includes(query) ||
      order.items.some(
        (item) =>
          item.product_name.toLowerCase().includes(query) ||
          item.option_label.toLowerCase().includes(query) ||
          (item.sku ?? '').toLowerCase().includes(query),
      )

    return matchesStatus && matchesPayment && matchesQuery
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedOrders,
  resetPage,
} = usePagination(filteredOrders)

watch([searchQuery, statusFilter, paymentFilter], resetPage)

function toggleExpand(orderId: number) {
  expandedRows[orderId] = !expandedRows[orderId]
}

function orderItemUnits(order: OrderDTO): number {
  return order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
}

function formatOrderItemQty(item: OrderItemDTO): string {
  if (item.items_per_unit > 1) {
    const parts: string[] = []
    if (item.unit_qty > 0) parts.push(`${item.unit_qty} ${item.unit_name || t('expiry.boxFallback')}`)
    if (item.item_qty > 0) parts.push(`${item.item_qty} ${item.item_unit_name || t('expiry.pieceFallback')}`)
    const breakdown = parts.join(' + ')
    return breakdown ? `${item.qty} (${breakdown})` : String(item.qty)
  }
  return String(item.qty)
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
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

const cancelModalMessage = computed(() => {
  if (!pendingCancelOrder.value) return ''
  return t('orderHistory.cancelModalMsg', { number: pendingCancelOrder.value.order_number })
})

function promptCancelFromReceipt(order: OrderDTO) {
  activeOrder.value = null
  pendingCancelOrder.value = order
}

async function confirmCancelOrder() {
  if (!pendingCancelOrder.value) return
  const target = pendingCancelOrder.value
  pendingCancelOrder.value = null
  cancellingOrderId.value = target.id
  pageError.value = ''
  try {
    const updated = await cancelOrder(target.id)
    pageSuccess.value = t('orderHistory.cancelSuccess', { number: updated.order_number })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('pos.cancelFailed'))
  } finally {
    cancellingOrderId.value = null
  }
}
</script>
