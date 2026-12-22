<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('stockIn.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('stockIn.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isPageLoading"
          @click="loadAllData"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isPageLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>
      </div>
    </div>

    <!-- Summary KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockIn.kpiTotalProducts') }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{{ products.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockIn.kpiMaxCombinations') }}</p>
        <p class="mt-2 text-2xl font-bold text-indigo-600 tabular-nums">{{ maxOptions.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockIn.kpiSellableStock') }}</p>
        <p class="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">{{ summarySellableStock }}</p>
        <p v-if="summaryExpiredStock > 0" class="mt-1 text-[11px] font-medium text-rose-600 tabular-nums">
          {{ $t('stockIn.kpiExpiredBlocked', { count: summaryExpiredStock }) }}
        </p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockIn.kpiOutOfStockCombos') }}</p>
        <p class="mt-2 text-2xl font-bold text-rose-600 tabular-nums">{{ summaryOutOfStock }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('stockIn.kpiExpiryAlerts') }}</p>
        <p
          class="mt-2 text-2xl font-bold tabular-nums"
          :class="
            summaryExpiredCombos > 0
              ? 'text-rose-600'
              : summaryExpiringSoonCombos > 0
                ? 'text-amber-600'
                : 'text-slate-900'
          "
        >
          {{ summaryExpiredCombos + summaryExpiringSoonCombos }}
        </p>
        <p class="mt-1 text-[11px] text-slate-500 tabular-nums">
          {{ $t('stockIn.kpiExpiredSoonSummary', { expired: summaryExpiredCombos, soon: summaryExpiringSoonCombos }) }}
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

    <!-- Product List Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Filter Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('stockIn.searchPlaceholder')"
              :aria-label="$t('products.searchAria')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <select
            v-model="selectedCategoryFilter"
            :aria-label="$t('products.allCategories')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">{{ $t('products.allCategories') }}</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>

          <select
            v-model="stockFilter"
            :aria-label="$t('stockIn.allStockStatus')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">{{ $t('stockIn.allStockStatus') }}</option>
            <option value="in_stock">{{ $t('stockIn.inStock') }}</option>
            <option value="low_stock">{{ $t('stockIn.lowPartialStock') }}</option>
            <option value="out_of_stock">{{ $t('stockIn.outOfStock') }}</option>
          </select>

          <select
            v-model="expiryFilter"
            :aria-label="$t('stockIn.allExpiryStatus')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">{{ $t('stockIn.allExpiryStatus') }}</option>
            <option value="fresh">{{ $t('expiry.fresh') }}</option>
            <option value="expiring_soon">{{ $t('stockIn.expiringSoonFilter') }}</option>
            <option value="expired">{{ $t('expiry.expired') }}</option>
            <option value="none">{{ $t('expiry.noExpiry') }}</option>
          </select>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('stockIn.showingSummary', { shown: filteredProducts.length, total: products.length }) }}
        </p>
      </div>

      <!-- Product Table -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-12 px-3 py-3">{{ $t('stockIn.colId') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colProduct') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colCategory') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colUnitType') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colMaxOptions') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colCurrentStock') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colStockInDate') }}</th>
              <th class="px-3 py-3">{{ $t('stockIn.colExpiredDate') }}</th>
              <th class="px-3 py-3 text-right">{{ $t('stockIn.colAction') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isPageLoading && products.length === 0">
              <td colspan="9" class="px-4 py-12 text-center text-sm text-slate-500">
                {{ $t('products.loading') }}
              </td>
            </tr>

            <template v-for="item in paginatedProducts" v-else :key="item.id">
              <tr class="transition hover:bg-slate-50/80">
                <td class="px-3 py-3 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  #{{ item.id }}
                </td>

                <td class="px-3 py-3">
                  <div class="flex items-center gap-2.5">
                    <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                      <img
                        v-if="item.image && !brokenImages[item.id]"
                        :src="item.image"
                        :alt="item.name"
                        class="h-full w-full object-cover"
                        @error="brokenImages[item.id] = true"
                      >
                      <ImageOff v-else class="h-4 w-4 text-slate-400" />
                    </div>
                    <div class="min-w-0">
                      <p class="truncate font-semibold text-slate-900">{{ item.name }}</p>
                      <p class="text-xs text-slate-500 tabular-nums">
                        {{ $t('maxOptions.basePriceLabel', { price: formatCurrency(discountedPrice(item.price, item.discount)) }) }}
                        <span v-if="item.discount > 0" class="text-rose-500">(-{{ item.discount }}%)</span>
                      </p>
                    </div>
                  </div>
                </td>

                <td class="px-3 py-3">
                  <span class="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {{ item.category_name }}
                  </span>
                </td>

                <td class="px-3 py-3 whitespace-nowrap">
                  <span
                    v-if="findUnitTypeById(item.unittype_id)"
                    class="inline-flex items-center gap-1 rounded-md border border-indigo-100 bg-indigo-50/70 px-2 py-0.5 text-xs font-medium text-indigo-700"
                  >
                    <span>{{ findUnitTypeById(item.unittype_id)?.name }}</span>
                    <span class="text-indigo-500 tabular-nums">
                      ({{ findUnitTypeById(item.unittype_id)?.item }} {{ findUnitTypeById(item.unittype_id)?.item_name || $t('expiry.itemFallback') }})
                    </span>
                  </span>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>

                <td class="px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    @click="toggleExpand(item.id)"
                  >
                    <span class="font-semibold tabular-nums">
                      {{ $t('stockIn.viewStock') }}
                    </span>
                    <ChevronDown
                      class="h-3.5 w-3.5 text-slate-400 transition-transform duration-150"
                      :class="{ 'rotate-180': expandedRows[item.id] }"
                    />
                  </button>
                </td>

                <td class="px-3 py-3 whitespace-nowrap">
                  <div class="flex flex-col items-start gap-0.5">
                    <span
                      class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                      :class="
                        productSellableStock(item.id) === 0
                          ? 'bg-rose-50 text-rose-700'
                          : productHasOutOfStock(item.id)
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                      "
                    >
                      {{ $t('stockIn.inStockCount', { count: productSellableStock(item.id) }) }}
                    </span>
                    <span
                      v-if="(findUnitTypeById(item.unittype_id)?.item ?? 1) > 1"
                      class="pl-1 text-[11px] text-slate-500 tabular-nums"
                    >
                      {{ formatStockCompact(productSellableStock(item.id), findUnitTypeById(item.unittype_id)) }}
                    </span>
                    <span
                      v-if="productExpiredStock(item.id) > 0"
                      class="pl-1 text-[11px] font-semibold text-rose-600 tabular-nums"
                    >
                      {{ $t('stockIn.expiredCount', { count: productExpiredStock(item.id) }) }}
                    </span>
                  </div>
                </td>

                <td class="px-3 py-3 whitespace-nowrap">
                  <div v-if="productLatestStockInDate(item.id)" class="flex flex-col gap-0.5">
                    <span class="text-xs font-medium text-slate-800 tabular-nums">
                      {{ formatDateShort(productLatestStockInDate(item.id)) }}
                    </span>
                    <span class="text-[11px] text-slate-400 tabular-nums">
                      {{ $t('stockIn.activeBatchesCount', { count: productActiveBatchCount(item.id) }) }}
                    </span>
                  </div>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>

                <td class="px-3 py-3 whitespace-nowrap">
                  <div v-if="productEarliestExpiry(item.id).date" class="flex flex-col items-start gap-1">
                    <span class="text-xs font-medium text-slate-800 tabular-nums">
                      {{ formatDateShort(productEarliestExpiry(item.id).date) }}
                    </span>
                    <span
                      class="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                      :class="getExpiryBadgeInfo(productEarliestExpiry(item.id).status, productEarliestExpiry(item.id).days).badgeClass"
                    >
                      {{ getExpiryBadgeInfo(productEarliestExpiry(item.id).status, productEarliestExpiry(item.id).days).label }}
                    </span>
                  </div>
                  <span
                    v-else-if="productTotalStock(item.id) > 0"
                    class="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500"
                  >
                    {{ $t('expiry.noExpiry') }}
                  </span>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>

                <td class="px-3 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/25"
                    @click="openStockInModal(item)"
                  >
                    <PackagePlus class="h-3.5 w-3.5" />
                    <span>{{ $t('stockIn.stockInBtn') }}</span>
                  </button>
                </td>
              </tr>

              <!-- Expanded Flat Stock & FEFO Batch Table -->
              <tr v-if="expandedRows[item.id]" class="bg-slate-50/70">
                <td colspan="9" class="px-4 py-3.5">
                  <div
                    v-if="productMaxOptions(item.id).length > 0"
                    class="overflow-x-auto rounded-xl border border-slate-200 bg-white"
                  >
                    <table class="w-full border-collapse text-left text-xs">
                      <thead class="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colOptionCombination') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colBatch') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colSku') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colPrice') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colStock') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colStockInDate') }}</th>
                          <th class="px-3 py-2.5">{{ $t('stockIn.colExpiredDate') }}</th>
                          <th class="px-3 py-2.5">{{ $t('common.status') }}</th>
                          <th class="px-3 py-2.5 text-right">{{ $t('stockIn.colAction') }}</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        <tr
                          v-for="row in flattenedStockRows(item.id)"
                          :key="row.key"
                          class="transition hover:bg-slate-50/70"
                          :class="
                            row.expiryStatus === 'expired'
                              ? 'bg-rose-50/25'
                              : row.expiryStatus === 'expiring_soon'
                                ? 'bg-amber-50/25'
                                : ''
                          "
                        >
                          <td class="px-3 py-2.5">
                            <div v-if="row.maxOpt.selected_options.length > 0" class="flex flex-wrap gap-1">
                              <span
                                v-for="(sel, idx) in row.maxOpt.selected_options"
                                :key="`${row.key}-${sel.option_name}-${idx}`"
                                class="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                              >
                                <span class="text-slate-500">{{ sel.option_name }}:</span>
                                <span class="font-semibold text-slate-900">{{ sel.variant_name }}</span>
                              </span>
                            </div>
                            <span
                              v-else
                              class="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                            >
                              {{ row.maxOpt.label || $t('products.defaultLabel') }}
                            </span>
                          </td>

                          <td class="px-3 py-2.5 whitespace-nowrap">
                            <div class="flex flex-col gap-0.5">
                              <span
                                class="inline-flex w-fit items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold"
                                :class="
                                  row.batch
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'bg-slate-100 text-slate-500'
                                "
                              >
                                {{ row.batchLabel }}
                              </span>
                              <span
                                v-if="row.batch?.note"
                                class="max-w-[140px] truncate text-[10px] text-slate-400"
                                :title="row.batch.note"
                              >
                                {{ row.batch.note }}
                              </span>
                            </div>
                          </td>

                          <td class="px-3 py-2.5 whitespace-nowrap">
                            <span
                              v-if="row.maxOpt.sku"
                              class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                            >
                              {{ row.maxOpt.sku }}
                            </span>
                            <span v-else class="text-slate-400">—</span>
                          </td>

                          <td class="px-3 py-2.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {{ formatCurrency(row.maxOpt.total_price) }}
                          </td>

                          <td class="px-3 py-2.5 whitespace-nowrap">
                            <div class="flex flex-col items-start gap-0.5">
                              <div class="flex items-center gap-1.5">
                                <span
                                  class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                                  :class="
                                    row.qtyRemaining === 0
                                      ? 'bg-rose-50 text-rose-700'
                                      : row.expiryStatus === 'expired'
                                        ? 'bg-rose-50 text-rose-700'
                                        : 'bg-emerald-50 text-emerald-700'
                                  "
                                >
                                  {{ row.batch ? `${row.batch.qty_remaining} / ${row.batch.qty_in}` : row.qtyRemaining }}
                                </span>
                              </div>
                              <span
                                v-if="row.qtyRemaining > 0 && (findUnitTypeById(item.unittype_id)?.item ?? 1) > 1"
                                class="text-[11px] text-slate-500 tabular-nums"
                              >
                                {{ formatStockCompact(row.qtyRemaining, findUnitTypeById(item.unittype_id)) }}
                              </span>
                            </div>
                          </td>

                          <td class="px-3 py-2.5 text-slate-700 tabular-nums whitespace-nowrap">
                            {{ formatDateShort(row.stockInDate) }}
                          </td>

                          <td
                            class="px-3 py-2.5 font-medium tabular-nums whitespace-nowrap"
                            :class="
                              row.expiryStatus === 'expired'
                                ? 'text-rose-700'
                                : row.expiryStatus === 'expiring_soon'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                            "
                          >
                            {{ row.expiredDate ? formatDateShort(row.expiredDate) : '—' }}
                          </td>

                          <td class="px-3 py-2.5 whitespace-nowrap">
                            <span
                              v-if="row.expiredDate"
                              class="inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                              :class="getExpiryBadgeInfo(row.expiryStatus, row.daysUntilExpiry).badgeClass"
                            >
                              {{ getExpiryBadgeInfo(row.expiryStatus, row.daysUntilExpiry).label }}
                            </span>
                            <span
                              v-else-if="row.qtyRemaining > 0"
                              class="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500"
                            >
                              {{ $t('expiry.noExpiry') }}
                            </span>
                            <span
                              v-else
                              class="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-600"
                            >
                              {{ $t('stockIn.outOfStockBadge') }}
                            </span>
                          </td>

                          <td class="px-3 py-2.5 text-right whitespace-nowrap">
                            <div class="inline-flex items-center justify-end gap-1.5">
                              <button
                                v-if="row.batch"
                                type="button"
                                class="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                                @click="openEditBatchModal(item, row.maxOpt, row.batch)"
                              >
                                <Pencil class="h-3 w-3" />
                                <span>{{ $t('common.update') }}</span>
                              </button>
                              <button
                                v-if="row.batch && row.batch.expiry_status === 'expired' && row.batch.qty_remaining > 0"
                                type="button"
                                :disabled="writingOffBatchId === row.batch.id"
                                class="inline-flex items-center rounded-md border border-rose-300 bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                                @click="handleWriteOffBatch(row.batch.id)"
                              >
                                {{ writingOffBatchId === row.batch.id ? $t('stockIn.writingOff') : $t('stockIn.writeOff') }}
                              </button>
                              <button
                                type="button"
                                class="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                @click="openStockInModal(item, row.maxOpt.id)"
                              >
                                <Plus class="h-3 w-3" />
                                <span>{{ $t('common.add') }}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div
                    v-else
                    class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-xs text-slate-500"
                  >
                    <span>{{ $t('stockIn.noCombosForProduct') }}</span>
                    <button
                      type="button"
                      class="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
                      :disabled="generatingProductId === item.id"
                      @click="handleGenerateForProduct(item.id)"
                    >
                      {{
                        generatingProductId === item.id
                          ? $t('maxOptions.generating')
                          : item.option.length === 0
                            ? $t('stockIn.createDefaultStockItem')
                            : $t('stockIn.generateMaxOptions')
                      }}
                    </button>
                  </div>
                </td>
              </tr>
            </template>

            <tr v-if="!isPageLoading && filteredProducts.length === 0">
              <td colspan="9" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('stockIn.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('stockIn.emptyDesc') }}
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

    <!-- Stock In Modal -->
    <div
      v-if="isStockInModalOpen && activeProduct"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeStockInModal"
    >
      <div class="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <!-- Modal Header -->
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                v-if="activeProduct.image && !brokenImages[activeProduct.id]"
                :src="activeProduct.image"
                :alt="activeProduct.name"
                class="h-full w-full object-cover"
              >
              <ImageOff v-else class="h-4 w-4 text-slate-400" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-slate-900">
                {{ $t('stockIn.modalTitle', { name: activeProduct.name }) }}
              </h2>
              <p class="text-xs text-slate-500">
                {{ activeProduct.category_name }}
                <span v-if="findUnitTypeById(activeProduct.unittype_id)">
                  · {{ findUnitTypeById(activeProduct.unittype_id)?.name }}
                </span>
                · {{ $t('stockIn.currentTotalStock') }}
                <span class="font-semibold text-slate-800 tabular-nums">
                  {{ productTotalStock(activeProduct.id) }}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="closeStockInModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="submitStockIn">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <!-- Empty Max Options Fallback -->
          <div
            v-if="activeMaxOptions.length === 0"
            class="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center"
          >
            <p class="text-sm font-medium text-slate-700">
              {{
                generatingProductId === activeProduct.id
                  ? $t('stockIn.preparingEntry', { name: activeProduct.name })
                  : $t('stockIn.noEntryYet', { name: activeProduct.name })
              }}
            </p>
            <p class="text-xs text-slate-500">
              {{
                activeProduct.option.length > 0
                  ? $t('stockIn.generateOptionsHint')
                  : $t('stockIn.createDefaultHint')
              }}
            </p>
            <div class="flex justify-center gap-2 pt-1">
              <button
                type="button"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                :disabled="generatingProductId === activeProduct.id"
                @click="handleGenerateForProduct(activeProduct.id)"
              >
                {{
                  generatingProductId === activeProduct.id
                    ? $t('maxOptions.generating')
                    : activeProduct.option.length > 0
                      ? $t('stockIn.generateNowBtn')
                      : $t('stockIn.createDefaultEntryBtn')
                }}
              </button>
            </div>
          </div>

          <!-- Combination Stock Input List -->
          <template v-else>
            <!-- Stock-In Unit Selector (Box / Piece) -->
            <div class="grid grid-cols-1 gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label
                  for="stock-in-unit-select"
                  class="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {{ $t('stockIn.stockUnitSelectLabel') }}
                </label>
                <select
                  id="stock-in-unit-select"
                  v-model="selectedStockUnitKey"
                  class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  <option value="piece">{{ $t('stockIn.pieceOneItem') }}</option>
                  <option
                    v-for="unit in availableModalUnitTypes"
                    :key="unit.id"
                    :value="String(unit.id)"
                  >
                    {{ unit.name }} ({{ unit.item }} {{ unit.item_name || $t('expiry.pieceFallback') }})
                  </option>
                </select>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200/70 bg-white px-3 py-2 text-xs">
                <span class="text-slate-500">{{ $t('stockIn.conversionLabel') }}</span>
                <span class="font-semibold text-indigo-700 tabular-nums">
                  <template v-if="selectedItemsPerUnit > 1">
                    1 {{ selectedContainerLabel }} = {{ selectedItemsPerUnit }} {{ selectedItemLabel }}
                  </template>
                  <template v-else>
                    {{ $t('stockIn.oneItemEqual', { label: selectedItemLabel }) }}
                  </template>
                </span>
              </div>
            </div>

            <!-- Quick Apply All -->
            <div class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
              <div class="text-xs text-slate-600">
                {{ $t('stockIn.quickApplyHint', { unit: selectedItemsPerUnit > 1 ? `${selectedContainerLabel} & ${selectedItemLabel}` : selectedItemLabel }) }}
              </div>
              <div class="flex flex-wrap items-end gap-2.5">
                <label v-if="selectedItemsPerUnit > 1" class="flex flex-col gap-1 text-[11px] text-slate-600">
                  <span class="font-medium capitalize">{{ selectedContainerLabel }}</span>
                  <input
                    v-model.number="applyAllUnits"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    :aria-label="selectedContainerLabel"
                    class="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  >
                </label>

                <label class="flex flex-col gap-1 text-[11px] text-slate-600">
                  <span class="font-medium capitalize">{{ selectedItemLabel }}</span>
                  <input
                    v-model.number="applyAllItems"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    :aria-label="selectedItemLabel"
                    class="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  >
                </label>

                <label class="flex flex-col gap-1 text-[11px] text-slate-600">
                  <span class="font-medium">{{ $t('stockIn.colStockInDate') }}</span>
                  <input
                    v-model="applyAllStockInDate"
                    type="date"
                    :aria-label="$t('stockIn.colStockInDate')"
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                  >
                </label>

                <label class="flex flex-col gap-1 text-[11px] text-slate-600">
                  <span class="font-medium">{{ $t('stockIn.expiredDateOpt') }}</span>
                  <input
                    v-model="applyAllExpiredDate"
                    type="date"
                    :min="applyAllStockInDate || undefined"
                    :aria-label="$t('stockIn.colExpiredDate')"
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                  >
                </label>

                <button
                  type="button"
                  class="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
                  @click="applyQtyToAll"
                >
                  {{ $t('stockIn.applyToAll') }}
                </button>
              </div>
            </div>

            <div class="overflow-x-auto rounded-xl border border-slate-200">
              <table class="w-full border-collapse text-left text-xs">
                <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-4 py-2.5">{{ $t('stockIn.colOptionCombination') }}</th>
                    <th class="px-4 py-2.5">{{ $t('stockIn.colCurrent') }}</th>
                    <th class="px-4 py-2.5">
                      {{ $t('stockIn.colAddQty', { unit: selectedItemsPerUnit > 1 ? `${selectedContainerLabel} / ${selectedItemLabel}` : selectedItemLabel }) }}
                    </th>
                    <th class="px-4 py-2.5">{{ $t('stockIn.colStockInDate') }}</th>
                    <th class="px-4 py-2.5">{{ $t('stockIn.colExpiredDate') }}</th>
                    <th class="px-4 py-2.5">{{ $t('stockIn.colCountItems') }}</th>
                    <th class="px-4 py-2.5 text-right">{{ $t('stockIn.colNewStock') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  <tr
                    v-for="maxOpt in activeMaxOptions"
                    :key="maxOpt.id"
                    :class="
                      focusedMaxOptionId === maxOpt.id
                        ? 'bg-emerald-50/50'
                        : 'hover:bg-slate-50/60'
                    "
                  >
                    <td class="px-4 py-3">
                      <div v-if="maxOpt.selected_options.length > 0" class="flex flex-wrap gap-1">
                        <span
                          v-for="(sel, idx) in maxOpt.selected_options"
                          :key="`${maxOpt.id}-${sel.option_name}-${idx}`"
                          class="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                        >
                          <span class="text-slate-500">{{ sel.option_name }}:</span>
                          <span class="font-semibold text-slate-900">{{ sel.variant_name }}</span>
                        </span>
                      </div>
                      <span
                        v-else
                        class="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                      >
                        {{ maxOpt.label || $t('products.defaultLabel') }}
                      </span>
                      <p v-if="maxOpt.sku" class="mt-1 font-mono text-[10px] text-slate-400">
                        SKU: {{ maxOpt.sku }}
                      </p>
                      <p class="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {{ formatCurrency(maxOpt.total_price) }}
                      </p>
                    </td>

                    <td class="px-4 py-3 whitespace-nowrap">
                      <div class="flex flex-col items-start gap-0.5">
                        <span
                          class="inline-flex rounded-full px-2 py-0.5 font-semibold tabular-nums"
                          :class="
                            maxOpt.sellable_stock > 0
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-50 text-rose-700'
                          "
                        >
                          {{ maxOpt.sellable_stock }}
                        </span>
                        <span
                          v-if="maxOpt.expired_stock > 0"
                          class="text-[10px] font-medium text-rose-600 tabular-nums"
                        >
                          +{{ $t('stockIn.expiredCount', { count: maxOpt.expired_stock }) }}
                        </span>
                      </div>
                    </td>

                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2">
                        <div v-if="selectedItemsPerUnit > 1" class="w-20">
                          <label class="mb-0.5 block text-[10px] font-medium capitalize text-slate-500">
                            {{ selectedContainerLabel }}
                          </label>
                          <input
                            v-model.number="stockUnitsById[maxOpt.id]"
                            type="number"
                            min="0"
                            step="1"
                            :aria-label="selectedContainerLabel"
                            class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                          >
                        </div>

                        <div class="w-20">
                          <label class="mb-0.5 block text-[10px] font-medium capitalize text-slate-500">
                            {{ selectedItemLabel }}
                          </label>
                          <input
                            v-model.number="stockItemsById[maxOpt.id]"
                            type="number"
                            min="0"
                            step="1"
                            :aria-label="selectedItemLabel"
                            class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                          >
                        </div>
                      </div>
                    </td>

                    <td class="px-4 py-3 whitespace-nowrap">
                      <input
                        v-model="stockInDateById[maxOpt.id]"
                        type="date"
                        :aria-label="$t('stockIn.colStockInDate')"
                        class="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                      >
                    </td>

                    <td class="px-4 py-3 whitespace-nowrap">
                      <div class="flex flex-col gap-1">
                        <input
                          v-model="expiredDateById[maxOpt.id]"
                          type="date"
                          :min="stockInDateById[maxOpt.id] || undefined"
                          :aria-label="$t('stockIn.colExpiredDate')"
                          class="rounded-lg border px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2"
                          :class="
                            isRowDateRangeInvalid(maxOpt.id)
                              ? 'border-rose-400 bg-rose-50 focus:border-rose-600 focus:ring-rose-600/15'
                              : 'border-slate-300 bg-white focus:border-emerald-600 focus:ring-emerald-600/15'
                          "
                        >
                        <span
                          v-if="isRowDateRangeInvalid(maxOpt.id)"
                          class="text-[10px] font-medium text-rose-600"
                        >
                          {{ $t('stockIn.dateMustBeAfter') }}
                        </span>
                        <span
                          v-else-if="rowExpiryPreview(maxOpt.id)"
                          class="text-[10px] font-medium"
                          :class="rowExpiryPreview(maxOpt.id)?.textClass"
                        >
                          {{ rowExpiryPreview(maxOpt.id)?.label }}
                        </span>
                      </div>
                    </td>

                    <td class="px-4 py-3 whitespace-nowrap">
                      <span
                        class="inline-flex rounded-full px-2 py-0.5 font-semibold tabular-nums"
                        :class="
                          rowAddItems(maxOpt.id) > 0
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-slate-100 text-slate-400'
                        "
                      >
                        {{ $t('stockIn.plusItems', { count: rowAddItems(maxOpt.id) }) }}
                      </span>
                    </td>

                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <div class="flex flex-col items-end gap-0.5">
                        <span
                          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold tabular-nums"
                          :class="
                            rowAddItems(maxOpt.id) > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          "
                        >
                          {{ maxOpt.stock + rowAddItems(maxOpt.id) }}
                        </span>
                        <span
                          v-if="selectedItemsPerUnit > 1 && selectedStockUnit"
                          class="text-[10px] text-slate-500 tabular-nums"
                        >
                          {{ formatStockByUnit(maxOpt.stock + rowAddItems(maxOpt.id), selectedStockUnit) }}
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Modal Summary -->
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs">
              <div class="flex flex-wrap items-center gap-3 text-slate-600">
                <span v-if="selectedItemsPerUnit > 1">
                  {{ selectedContainerLabel }}:
                  <span class="font-bold text-slate-900 tabular-nums">+{{ totalAddingContainers }}</span>
                </span>
                <span>
                  {{ selectedItemLabel }}:
                  <span class="font-bold text-slate-900 tabular-nums">+{{ totalAddingLooseItems }}</span>
                </span>
                <span>
                  {{ $t('stockIn.countItemsSummary') }}
                  <span class="font-bold text-emerald-700 tabular-nums">{{ $t('stockIn.plusItems', { count: totalAddingQty }) }}</span>
                </span>
              </div>
              <span class="text-slate-600">
                {{ $t('stockIn.updatedProductStock') }}
                <span class="font-bold text-slate-900 tabular-nums">
                  {{ productTotalStock(activeProduct.id) + totalAddingQty }}
                </span>
              </span>
            </div>
          </template>

          <!-- Footer Actions -->
          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              @click="closeStockInModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              v-if="activeMaxOptions.length > 0"
              type="submit"
              :disabled="isSaving || totalAddingQty <= 0"
              class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <PackagePlus class="h-4 w-4" />
              <span>{{ isSaving ? $t('stockIn.savingStock') : $t('stockIn.confirmStockIn') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Update Stock Batch Modal -->
    <div
      v-if="isEditBatchModalOpen && editingBatch && editingBatchProduct && editingBatchOption"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeEditBatchModal"
    >
      <div class="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 class="text-base font-semibold text-slate-900">
              {{ $t('stockIn.updateBatchTitle', { id: editingBatch.id }) }}
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              {{ editingBatchProduct.name }} · {{ editingBatchOption.label || $t('products.defaultLabel') }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="closeEditBatchModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="submitEditBatch">
          <div
            v-if="editBatchError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ editBatchError }}
          </div>

          <!-- Remaining Qty -->
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-slate-700">{{ $t('stockIn.remainingQtyHeading') }}</span>
              <span class="text-slate-500 tabular-nums">
                {{ $t('stockIn.currentLabel') }} <strong class="text-slate-800">{{ editingBatch.qty_remaining }}</strong>
              </span>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div v-if="editBatchItemsPerUnit > 1">
                <label
                  for="edit-batch-units"
                  class="mb-1 block text-[11px] font-medium capitalize text-slate-600"
                >
                  {{ editBatchContainerLabel }} ({{ editBatchItemsPerUnit }} {{ editBatchItemLabel }})
                </label>
                <input
                  id="edit-batch-units"
                  v-model.number="editBatchForm.units"
                  type="number"
                  min="0"
                  step="1"
                  class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
              </div>

              <div :class="editBatchItemsPerUnit > 1 ? '' : 'sm:col-span-2'">
                <label
                  for="edit-batch-items"
                  class="mb-1 block text-[11px] font-medium capitalize text-slate-600"
                >
                  {{ editBatchItemLabel }}
                </label>
                <input
                  id="edit-batch-items"
                  v-model.number="editBatchForm.items"
                  type="number"
                  min="0"
                  step="1"
                  class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
              <span class="text-slate-500">
                {{ $t('stockIn.newBatchRemaining') }}
                <strong class="text-indigo-700 tabular-nums">{{ $t('stockIn.itemsCountLabel', { count: editBatchTotalItems }) }}</strong>
              </span>
              <span
                class="font-semibold tabular-nums"
                :class="
                  editBatchTotalItems - editingBatch.qty_remaining > 0
                    ? 'text-emerald-600'
                    : editBatchTotalItems - editingBatch.qty_remaining < 0
                      ? 'text-amber-600'
                      : 'text-slate-400'
                "
              >
                {{
                  editBatchTotalItems - editingBatch.qty_remaining >= 0
                    ? `+${editBatchTotalItems - editingBatch.qty_remaining}`
                    : editBatchTotalItems - editingBatch.qty_remaining
                }}
              </span>
            </div>
          </div>

          <!-- Dates -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="edit-batch-in-date" class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('stockIn.colStockInDate') }}
              </label>
              <input
                id="edit-batch-in-date"
                v-model="editBatchForm.stock_in_date"
                type="date"
                required
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <div class="mb-1 flex items-center justify-between">
                <label for="edit-batch-exp-date" class="text-xs font-semibold text-slate-700">
                  {{ $t('stockIn.colExpiredDate') }}
                </label>
                <button
                  v-if="editBatchForm.expired_date"
                  type="button"
                  class="text-[11px] font-semibold text-slate-500 hover:text-slate-700"
                  @click="editBatchForm.expired_date = ''"
                >
                  {{ $t('common.clear') }}
                </button>
              </div>
              <input
                id="edit-batch-exp-date"
                v-model="editBatchForm.expired_date"
                type="date"
                :min="editBatchForm.stock_in_date || undefined"
                class="w-full rounded-lg border px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2"
                :class="
                  isEditBatchDateInvalid
                    ? 'border-rose-400 bg-rose-50 focus:border-rose-600 focus:ring-rose-600/15'
                    : 'border-slate-300 bg-white focus:border-indigo-600 focus:ring-indigo-600/15'
                "
              >
              <p v-if="isEditBatchDateInvalid" class="mt-1 text-[11px] font-medium text-rose-600">
                {{ $t('stockIn.dateInvalidMsg') }}
              </p>
            </div>
          </div>

          <!-- Note -->
          <div>
            <label for="edit-batch-note" class="mb-1 block text-xs font-semibold text-slate-700">
              {{ $t('stockIn.noteLabel') }} <span class="font-normal text-slate-400">({{ $t('common.optional') }})</span>
            </label>
            <input
              id="edit-batch-note"
              v-model.trim="editBatchForm.note"
              type="text"
              maxlength="255"
              :placeholder="$t('stockIn.notePlaceholder')"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              @click="closeEditBatchModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="isSavingBatch || isEditBatchDateInvalid"
              class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span>{{ isSavingBatch ? $t('common.updating') : $t('stockIn.saveBatchUpdate') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ChevronDown,
  ImageOff,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from '@lucide/vue'
import {
  formatDateShort,
  getExpiryBadgeInfo,
  getLocalTodayDateString,
  type ExpiryStatus,
  type ProductMaxOptionDTO,
  type StockBatchDTO,
} from '~/composables/useProductMaxOptions'
import type { ProductDTO } from '~/composables/useProducts'
import { formatStockByUnit, splitBaseUnits, toBaseUnits } from '~/composables/useUnitTypes'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Stock In',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('stockIn.headTitle')),
})

const { products, isLoading: productsLoading, fetchProducts } = useProducts()
const {
  maxOptions,
  isLoading: maxOptionsLoading,
  fetchMaxOptions,
  stockIn,
  writeOffBatch,
  updateStockBatch,
  generateMaxOptions,
} = useProductMaxOptions()
const { categories, fetchCategories } = useCategories()
const { unitTypes, activeUnitTypes, findUnitTypeById, fetchUnitTypes } = useUnitTypes()

const pageError = ref('')
const pageSuccess = ref('')
const generatingProductId = ref<number | null>(null)
const writingOffBatchId = ref<number | null>(null)
const isPageLoading = computed(() => productsLoading.value || maxOptionsLoading.value)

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

async function loadAllData() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchProducts(),
      fetchMaxOptions(),
      fetchCategories(),
      fetchUnitTypes(),
    ])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockIn.loadFailed'))
  }
}

onMounted(loadAllData)

// Group max options by product_id
const maxOptionsByProduct = computed(() => {
  const map = new Map<number, ProductMaxOptionDTO[]>()
  for (const row of maxOptions.value) {
    const list = map.get(row.product_id) ?? []
    list.push(row)
    map.set(row.product_id, list)
  }
  return map
})

function productMaxOptions(productId: number): ProductMaxOptionDTO[] {
  return maxOptionsByProduct.value.get(productId) ?? []
}

function productTotalStock(productId: number): number {
  return productMaxOptions(productId).reduce((sum, item) => sum + (Number(item.stock) || 0), 0)
}

function productSellableStock(productId: number): number {
  return productMaxOptions(productId).reduce(
    (sum, item) => sum + (Number(item.sellable_stock ?? item.stock) || 0),
    0,
  )
}

function productExpiredStock(productId: number): number {
  return productMaxOptions(productId).reduce(
    (sum, item) => sum + (Number(item.expired_stock) || 0),
    0,
  )
}

function productHasOutOfStock(productId: number): boolean {
  const items = productMaxOptions(productId)
  return items.length > 0 && items.some((item) => (item.sellable_stock ?? item.stock) === 0)
}

function productLatestStockInDate(productId: number): string | null {
  let latest: string | null = null
  for (const opt of productMaxOptions(productId)) {
    if (opt.stock_in_date && (!latest || opt.stock_in_date > latest)) {
      latest = opt.stock_in_date
    }
  }
  return latest
}

function productActiveBatchCount(productId: number): number {
  return productMaxOptions(productId).reduce(
    (sum, opt) => sum + (opt.batches ?? []).filter((b) => b.qty_remaining > 0).length,
    0,
  )
}

function productEarliestExpiry(productId: number): {
  date: string | null
  status: ExpiryStatus
  days: number | null
} {
  let chosen: ProductMaxOptionDTO | null = null
  for (const opt of productMaxOptions(productId)) {
    if (opt.stock <= 0 || !opt.expired_date) continue
    if (!chosen || !chosen.expired_date || opt.expired_date < chosen.expired_date) {
      chosen = opt
    }
  }
  if (!chosen || !chosen.expired_date) {
    return { date: null, status: 'none', days: null }
  }
  return {
    date: chosen.expired_date,
    status: chosen.expiry_status,
    days: chosen.days_until_expiry,
  }
}

function activeBatchesForOption(opt: ProductMaxOptionDTO): StockBatchDTO[] {
  return (opt.batches ?? []).filter((b) => b.qty_remaining > 0)
}

function formatStockCompact(
  totalItems: number,
  unitType?: { name: string; item: number; item_name?: string | null } | null,
): string {
  const perUnit = Number(unitType?.item ?? 1)
  if (!unitType || perUnit <= 1) return `${totalItems}`
  const { units, items } = splitBaseUnits(totalItems, Math.floor(perUnit))
  const itemLabel = unitType.item_name || t('expiry.itemFallback')
  const parts: string[] = []
  if (units > 0) parts.push(`${units} ${unitType.name}`)
  if (items > 0) parts.push(`${items} ${itemLabel}`)
  return parts.join(' ') || `0 ${itemLabel}`
}

interface FlattenedStockRow {
  key: string
  maxOpt: ProductMaxOptionDTO
  batch: StockBatchDTO | null
  batchLabel: string
  qtyRemaining: number
  stockInDate: string | null
  expiredDate: string | null
  expiryStatus: ExpiryStatus
  daysUntilExpiry: number | null
}

function flattenedStockRows(productId: number): FlattenedStockRow[] {
  const rows: FlattenedStockRow[] = []
  for (const maxOpt of productMaxOptions(productId)) {
    const batches = activeBatchesForOption(maxOpt)
    const batchedTotal = batches.reduce((sum, b) => sum + b.qty_remaining, 0)
    const unbatchedQty = Math.max(0, (Number(maxOpt.stock) || 0) - batchedTotal)

    batches.forEach((batch, idx) => {
      rows.push({
        key: `opt-${maxOpt.id}-batch-${batch.id}`,
        maxOpt,
        batch,
        batchLabel: t('stockIn.batchNumber', { num: idx + 1 }),
        qtyRemaining: batch.qty_remaining,
        stockInDate: batch.stock_in_date,
        expiredDate: batch.expired_date,
        expiryStatus: batch.expiry_status,
        daysUntilExpiry: batch.days_until_expiry,
      })
    })

    if (batches.length === 0 || unbatchedQty > 0) {
      rows.push({
        key: `opt-${maxOpt.id}-opening`,
        maxOpt,
        batch: null,
        batchLabel: batches.length > 0 || unbatchedQty > 0 ? t('stockIn.openingBatch') : '—',
        qtyRemaining: unbatchedQty,
        stockInDate: null,
        expiredDate: null,
        expiryStatus: 'none',
        daysUntilExpiry: null,
      })
    }
  }
  return rows
}

// KPIs
const summarySellableStock = computed(() =>
  maxOptions.value.reduce((sum, item) => sum + (Number(item.sellable_stock ?? item.stock) || 0), 0),
)
const summaryExpiredStock = computed(() =>
  maxOptions.value.reduce((sum, item) => sum + (Number(item.expired_stock) || 0), 0),
)
const summaryOutOfStock = computed(
  () => maxOptions.value.filter((item) => (item.sellable_stock ?? item.stock) === 0).length,
)
const summaryExpiredCombos = computed(
  () => maxOptions.value.filter((item) => item.expiry_status === 'expired').length,
)
const summaryExpiringSoonCombos = computed(
  () => maxOptions.value.filter((item) => item.expiry_status === 'expiring_soon').length,
)

// Filters & Pagination
const searchQuery = ref('')
const selectedCategoryFilter = ref<'all' | number>('all')
const stockFilter = ref<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all')
const expiryFilter = ref<'all' | ExpiryStatus>('all')
const brokenImages = reactive<Record<number, boolean>>({})
const expandedRows = reactive<Record<number, boolean>>({})

const filteredProducts = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return products.value.filter((item) => {
    const combos = productMaxOptions(item.id)
    const sellableStock = combos.reduce(
      (sum, c) => sum + (Number(c.sellable_stock ?? c.stock) || 0),
      0,
    )

    const matchesCategory =
      selectedCategoryFilter.value === 'all' || item.category_id === selectedCategoryFilter.value

    const matchesStock =
      stockFilter.value === 'all' ||
      (stockFilter.value === 'in_stock' && sellableStock > 0) ||
      (stockFilter.value === 'low_stock' &&
        combos.some((c) => (c.sellable_stock ?? c.stock) > 0 && (c.sellable_stock ?? c.stock) <= 5)) ||
      (stockFilter.value === 'out_of_stock' && (combos.length === 0 || sellableStock === 0))

    const productExpiry = productEarliestExpiry(item.id)
    const matchesExpiry =
      expiryFilter.value === 'all' ||
      (expiryFilter.value === 'none' &&
        combos.some((c) => c.stock > 0 && c.expiry_status === 'none')) ||
      (expiryFilter.value !== 'none' &&
        (productExpiry.status === expiryFilter.value ||
          combos.some((c) => c.stock > 0 && c.expiry_status === expiryFilter.value)))

    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.category_name.toLowerCase().includes(query) ||
      String(item.id).includes(query) ||
      combos.some(
        (c) =>
          c.label.toLowerCase().includes(query) ||
          (c.sku ?? '').toLowerCase().includes(query),
      )

    return matchesCategory && matchesStock && matchesExpiry && matchesQuery
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedProducts,
  resetPage,
} = usePagination(filteredProducts)

watch([searchQuery, selectedCategoryFilter, stockFilter, expiryFilter], resetPage)

function toggleExpand(productId: number) {
  expandedRows[productId] = !expandedRows[productId]
}

function discountedPrice(price: number, discount: number): number {
  if (!discount || discount <= 0) return price
  return Math.max(0, price * (1 - discount / 100))
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

async function handleGenerateForProduct(productId: number) {
  generatingProductId.value = productId
  pageError.value = ''
  modalError.value = ''
  try {
    const result = await generateMaxOptions({
      product_id: productId,
      default_stock: 0,
    })
    await fetchProducts()
    const today = getLocalTodayDateString()
    for (const row of result.max_options) {
      if (stockUnitsById[row.id] === undefined) {
        stockUnitsById[row.id] = 0
      }
      if (stockItemsById[row.id] === undefined) {
        stockItemsById[row.id] = 0
      }
      if (stockInDateById[row.id] === undefined) {
        stockInDateById[row.id] = applyAllStockInDate.value || today
      }
      if (expiredDateById[row.id] === undefined) {
        expiredDateById[row.id] = applyAllExpiredDate.value || ''
      }
    }
    pageSuccess.value = t('maxOptions.generatedSuccess', { created: result.created_count })
  } catch (err: unknown) {
    const msg = extractApiError(err, t('maxOptions.generateFailed'))
    if (isStockInModalOpen.value) {
      modalError.value = msg
    } else {
      pageError.value = msg
    }
  } finally {
    generatingProductId.value = null
  }
}

async function handleWriteOffBatch(batchId: number) {
  if (writingOffBatchId.value !== null) return
  writingOffBatchId.value = batchId
  pageError.value = ''
  try {
    await writeOffBatch(batchId)
    await fetchProducts()
    pageSuccess.value = t('stockIn.writeOffSuccess')
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('stockIn.writeOffFailed'))
  } finally {
    writingOffBatchId.value = null
  }
}

// Stock In Modal State
const isStockInModalOpen = ref(false)
const activeProduct = ref<ProductDTO | null>(null)
const focusedMaxOptionId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')
const selectedStockUnitKey = ref<string>('piece')
const applyAllUnits = ref<number>(0)
const applyAllItems = ref<number>(0)
const applyAllStockInDate = ref<string>(getLocalTodayDateString())
const applyAllExpiredDate = ref<string>('')
const stockUnitsById = reactive<Record<number, number>>({})
const stockItemsById = reactive<Record<number, number>>({})
const stockInDateById = reactive<Record<number, string>>({})
const expiredDateById = reactive<Record<number, string>>({})

const activeMaxOptions = computed(() =>
  activeProduct.value ? productMaxOptions(activeProduct.value.id) : [],
)

const availableModalUnitTypes = computed(() => {
  const active = activeUnitTypes.value
  const currentId = activeProduct.value?.unittype_id
  if (currentId === undefined || currentId === null) return active
  if (active.some((unit) => unit.id === currentId)) return active
  const current = findUnitTypeById(currentId)
  return current ? [current, ...active] : active
})

const selectedStockUnit = computed(() => {
  if (selectedStockUnitKey.value === 'piece') return null
  const id = Number(selectedStockUnitKey.value)
  return unitTypes.value.find((u) => u.id === id) ?? null
})

const selectedItemsPerUnit = computed(() => {
  const perUnit = Number(selectedStockUnit.value?.item ?? 1)
  return perUnit > 1 ? Math.floor(perUnit) : 1
})

const selectedContainerLabel = computed(
  () => selectedStockUnit.value?.name || t('expiry.boxFallback'),
)

const selectedItemLabel = computed(
  () => selectedStockUnit.value?.item_name || t('expiry.pieceFallback'),
)

function nonNegativeInt(value: unknown): number {
  const raw = Number(value)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.floor(raw)
}

function rowAddItems(maxOptionId: number): number {
  const units = selectedItemsPerUnit.value > 1 ? nonNegativeInt(stockUnitsById[maxOptionId]) : 0
  const items = nonNegativeInt(stockItemsById[maxOptionId])
  return toBaseUnits(units, items, selectedItemsPerUnit.value)
}

const totalAddingContainers = computed(() =>
  activeMaxOptions.value.reduce((sum, opt) => sum + nonNegativeInt(stockUnitsById[opt.id]), 0),
)

const totalAddingLooseItems = computed(() =>
  activeMaxOptions.value.reduce((sum, opt) => sum + nonNegativeInt(stockItemsById[opt.id]), 0),
)

const totalAddingQty = computed(() =>
  activeMaxOptions.value.reduce((sum, opt) => sum + rowAddItems(opt.id), 0),
)

function clearStockInputs() {
  for (const key of Object.keys(stockUnitsById)) {
    delete stockUnitsById[Number(key)]
  }
  for (const key of Object.keys(stockItemsById)) {
    delete stockItemsById[Number(key)]
  }
  for (const key of Object.keys(stockInDateById)) {
    delete stockInDateById[Number(key)]
  }
  for (const key of Object.keys(expiredDateById)) {
    delete expiredDateById[Number(key)]
  }
}

function isRowDateRangeInvalid(maxOptionId: number): boolean {
  const inDate = stockInDateById[maxOptionId]
  const expDate = expiredDateById[maxOptionId]
  if (!expDate || !inDate) return false
  return expDate < inDate
}

function rowExpiryPreview(maxOptionId: number): { label: string; textClass: string } | null {
  const expDate = expiredDateById[maxOptionId]
  if (!expDate) return null
  const today = getLocalTodayDateString()
  const expParts = expDate.split('-').map(Number)
  const todayParts = today.split('-').map(Number)
  if (expParts.length !== 3 || todayParts.length !== 3) return null
  const diffDays = Math.round(
    (Date.UTC(expParts[0]!, expParts[1]! - 1, expParts[2]!) -
      Date.UTC(todayParts[0]!, todayParts[1]! - 1, todayParts[2]!)) /
      86_400_000,
  )
  if (diffDays < 0) {
    return {
      label: t('stockIn.alreadyExpiredPreview', { days: Math.abs(diffDays) }),
      textClass: 'text-rose-600',
    }
  }
  if (diffDays <= 7) {
    return {
      label:
        diffDays === 0
          ? t('expiry.expiresToday')
          : t('stockIn.expiringSoonPreview', { days: diffDays }),
      textClass: 'text-amber-600',
    }
  }
  return {
    label: t('stockIn.freshShelfLifePreview', { days: diffDays }),
    textClass: 'text-emerald-600',
  }
}

async function openStockInModal(product: ProductDTO, focusMaxOptionId?: number) {
  activeProduct.value = product
  focusedMaxOptionId.value = focusMaxOptionId ?? null
  modalError.value = ''
  const today = getLocalTodayDateString()
  const matchedUnit = findUnitTypeById(product.unittype_id)
  selectedStockUnitKey.value = matchedUnit ? String(matchedUnit.id) : 'piece'
  applyAllUnits.value = 0
  applyAllItems.value = 0
  applyAllStockInDate.value = today
  applyAllExpiredDate.value = ''
  clearStockInputs()

  isStockInModalOpen.value = true

  if (productMaxOptions(product.id).length === 0) {
    await handleGenerateForProduct(product.id)
  }

  for (const opt of productMaxOptions(product.id)) {
    stockUnitsById[opt.id] = 0
    stockItemsById[opt.id] = 0
    stockInDateById[opt.id] = today
    expiredDateById[opt.id] = ''
  }
}

function closeStockInModal() {
  isStockInModalOpen.value = false
  activeProduct.value = null
  focusedMaxOptionId.value = null
}

function applyQtyToAll() {
  const units = selectedItemsPerUnit.value > 1 ? nonNegativeInt(applyAllUnits.value) : 0
  const items = nonNegativeInt(applyAllItems.value)
  const inDate = applyAllStockInDate.value || getLocalTodayDateString()
  const expDate = applyAllExpiredDate.value || ''
  for (const opt of activeMaxOptions.value) {
    stockUnitsById[opt.id] = units
    stockItemsById[opt.id] = items
    stockInDateById[opt.id] = inDate
    expiredDateById[opt.id] = expDate
  }
}

async function submitStockIn() {
  if (!activeProduct.value) return
  const today = getLocalTodayDateString()
  const updates = activeMaxOptions.value
    .map((opt) => ({
      opt,
      addQty: rowAddItems(opt.id),
      stockInDate: stockInDateById[opt.id] || today,
      expiredDate: expiredDateById[opt.id] || null,
    }))
    .filter((entry) => entry.addQty > 0)

  if (updates.length === 0) {
    modalError.value = t('stockIn.errEnterQty')
    return
  }

  const invalidEntry = updates.find(
    (entry) => entry.expiredDate && entry.expiredDate < entry.stockInDate,
  )
  if (invalidEntry) {
    modalError.value = t('stockIn.errDateOrder', {
      label: invalidEntry.opt.label || t('products.defaultLabel'),
    })
    return
  }

  modalError.value = ''
  isSaving.value = true
  try {
    await stockIn({
      items: updates.map((entry) => ({
        product_max_option_id: entry.opt.id,
        qty: entry.addQty,
        stock_in_date: entry.stockInDate,
        expired_date: entry.expiredDate,
      })),
    })
    await fetchProducts()
    const addedUnits = updates.reduce((sum, entry) => sum + entry.addQty, 0)
    const productName = activeProduct.value.name
    closeStockInModal()
    pageSuccess.value = t('stockIn.stockInSuccess', {
      added: addedUnits,
      combos: updates.length,
      name: productName,
    })
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('stockIn.stockInFailed'))
  } finally {
    isSaving.value = false
  }
}

// Update Stock Batch Modal State
const isEditBatchModalOpen = ref(false)
const editingBatch = ref<StockBatchDTO | null>(null)
const editingBatchProduct = ref<ProductDTO | null>(null)
const editingBatchOption = ref<ProductMaxOptionDTO | null>(null)
const isSavingBatch = ref(false)
const editBatchError = ref('')
const editBatchForm = reactive({
  units: 0,
  items: 0,
  stock_in_date: '',
  expired_date: '',
  note: '',
})

const editBatchUnitType = computed(() =>
  editingBatchProduct.value ? findUnitTypeById(editingBatchProduct.value.unittype_id) : null,
)
const editBatchItemsPerUnit = computed(() => {
  const perUnit = Number(editBatchUnitType.value?.item ?? 1)
  return perUnit > 1 ? Math.floor(perUnit) : 1
})
const editBatchContainerLabel = computed(
  () => editBatchUnitType.value?.name || t('expiry.boxFallback'),
)
const editBatchItemLabel = computed(
  () => editBatchUnitType.value?.item_name || t('expiry.pieceFallback'),
)

const editBatchTotalItems = computed(() =>
  toBaseUnits(
    editBatchItemsPerUnit.value > 1 ? nonNegativeInt(editBatchForm.units) : 0,
    nonNegativeInt(editBatchForm.items),
    editBatchItemsPerUnit.value,
  ),
)

const isEditBatchDateInvalid = computed(() => {
  if (!editBatchForm.expired_date || !editBatchForm.stock_in_date) return false
  return editBatchForm.expired_date < editBatchForm.stock_in_date
})

function openEditBatchModal(
  product: ProductDTO,
  maxOpt: ProductMaxOptionDTO,
  batch: StockBatchDTO,
) {
  editingBatchProduct.value = product
  editingBatchOption.value = maxOpt
  editingBatch.value = batch
  editBatchError.value = ''

  const perUnit = Number(findUnitTypeById(product.unittype_id)?.item ?? 1)
  const itemsPerUnit = perUnit > 1 ? Math.floor(perUnit) : 1
  if (itemsPerUnit > 1) {
    const split = splitBaseUnits(batch.qty_remaining, itemsPerUnit)
    editBatchForm.units = split.units
    editBatchForm.items = split.items
  } else {
    editBatchForm.units = 0
    editBatchForm.items = batch.qty_remaining
  }

  editBatchForm.stock_in_date = batch.stock_in_date
  editBatchForm.expired_date = batch.expired_date ?? ''
  editBatchForm.note = batch.note ?? ''
  isEditBatchModalOpen.value = true
}

function closeEditBatchModal() {
  isEditBatchModalOpen.value = false
  editingBatch.value = null
  editingBatchProduct.value = null
  editingBatchOption.value = null
}

async function submitEditBatch() {
  if (!editingBatch.value) return
  if (!editBatchForm.stock_in_date) {
    editBatchError.value = t('stockIn.errStockInDateReq')
    return
  }
  if (isEditBatchDateInvalid.value) {
    editBatchError.value = t('stockIn.dateInvalidMsg')
    return
  }

  editBatchError.value = ''
  isSavingBatch.value = true
  try {
    await updateStockBatch(editingBatch.value.id, {
      qty_remaining: editBatchTotalItems.value,
      stock_in_date: editBatchForm.stock_in_date,
      expired_date: editBatchForm.expired_date || null,
      note: editBatchForm.note.trim() ? editBatchForm.note.trim() : null,
    })
    await fetchProducts()
    const batchId = editingBatch.value.id
    closeEditBatchModal()
    pageSuccess.value = t('stockIn.batchUpdatedSuccess', { id: batchId })
  } catch (err: unknown) {
    editBatchError.value = extractApiError(err, t('stockIn.batchUpdateFailed'))
  } finally {
    isSavingBatch.value = false
  }
}
</script>
