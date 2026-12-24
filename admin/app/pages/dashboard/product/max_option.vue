<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('maxOptions.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('maxOptions.subtitle') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          @click="openGenerateModal"
        >
          <Sparkles class="h-4 w-4" />
          <span>{{ $t('maxOptions.generateMatrix') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600/30"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('maxOptions.addMaxOption') }}</span>
        </button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('maxOptions.kpiCombinations') }}</p>
        <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{{ maxOptions.length }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('maxOptions.kpiTotalStock') }}</p>
        <p class="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">{{ summaryTotalStock }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('maxOptions.kpiOutOfStock') }}</p>
        <p class="mt-2 text-2xl font-bold text-rose-600 tabular-nums">{{ summaryOutOfStock }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">{{ $t('maxOptions.kpiStockValue') }}</p>
        <p class="mt-2 text-2xl font-bold text-indigo-600 tabular-nums">
          {{ formatCurrency(summaryInventoryValue) }}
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
        {{ $t('maxOptions.dismiss') }}
      </button>
    </div>

    <div
      v-if="pageError"
      class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <span>{{ pageError }}</span>
      <button type="button" class="text-xs font-semibold underline" @click="pageError = ''">
        {{ $t('maxOptions.dismiss') }}
      </button>
    </div>

    <!-- Main Table Card -->
    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <!-- Filter Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="relative w-full lg:max-w-xs">
          <Search class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            v-model.trim="searchQuery"
            type="text"
            :placeholder="$t('maxOptions.searchPlaceholder')"
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <select
            v-model="selectedProductFilter"
            :aria-label="$t('maxOptions.allProducts')"
            class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none"
          >
            <option value="all">{{ $t('maxOptions.allProducts') }}</option>
            <option v-for="prod in products" :key="prod.id" :value="String(prod.id)">
              {{ prod.name }}
            </option>
          </select>

          <select
            v-model="stockFilter"
            :aria-label="$t('maxOptions.allStock')"
            class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none"
          >
            <option value="all">{{ $t('maxOptions.allStock') }}</option>
            <option value="in_stock">{{ $t('maxOptions.inStock') }}</option>
            <option value="low_stock">{{ $t('maxOptions.lowStock') }}</option>
            <option value="out_of_stock">{{ $t('maxOptions.outOfStock') }}</option>
          </select>

          <span class="text-xs font-medium text-slate-500">
            {{ $t('maxOptions.showingSummary', { count: filteredItems.length }) }}
          </span>
        </div>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left">
          <thead class="bg-slate-50/80">
            <tr>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('maxOptions.colProduct') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('maxOptions.colCombination') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('maxOptions.colSku') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('maxOptions.colStock') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('stockIn.colCostIn') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('priceTiers.colTierPrices') }}
              </th>
              <th class="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('maxOptions.colTotalPrice') }}
              </th>
              <th class="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('common.actions') }}
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-if="isLoading && maxOptions.length === 0">
              <td colspan="7" class="px-6 py-12 text-center text-sm text-slate-500">
                {{ $t('maxOptions.loading') }}
              </td>
            </tr>

            <tr
              v-for="item in paginatedItems"
              :key="item.id"
              class="transition-colors hover:bg-slate-50/70"
            >
              <!-- Product -->
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <div class="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    <img
                      v-if="item.product_image"
                      :src="item.product_image"
                      :alt="item.product_name"
                      class="h-full w-full object-cover"
                    >
                    <div v-else class="flex h-full w-full items-center justify-center text-slate-400">
                      <Layers class="h-4 w-4" />
                    </div>
                  </div>
                  <div>
                    <p class="text-sm font-semibold text-slate-900">{{ item.product_name }}</p>
                    <p class="text-xs text-slate-500 tabular-nums">
                      {{ $t('maxOptions.basePriceLabel', { price: formatCurrency(discountedPrice(item.product_base_price, item.product_discount)) }) }}
                      <span v-if="item.product_discount > 0" class="text-rose-500">
                        (-{{ item.product_discount }}%)
                      </span>
                    </p>
                  </div>
                </div>
              </td>

              <!-- Option Combination -->
              <td class="px-5 py-3.5">
                <div class="flex flex-wrap gap-1.5">
                  <span
                    v-for="(sel, idx) in item.selected_options"
                    :key="`${item.id}-${sel.option_name}-${idx}`"
                    class="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                  >
                    <span class="font-medium text-slate-500">{{ sel.option_name }}:</span>
                    <span class="font-semibold text-slate-900">{{ sel.variant_name }}</span>
                    <span v-if="sel.price > 0" class="text-[11px] text-indigo-600 tabular-nums">
                      (+{{ formatCurrency(sel.price) }})
                    </span>
                  </span>
                </div>
              </td>

              <!-- SKU -->
              <td class="px-5 py-3.5 whitespace-nowrap">
                <span
                  v-if="item.sku"
                  class="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
                >
                  {{ item.sku }}
                </span>
                <span v-else class="text-xs text-slate-400">—</span>
              </td>

              <!-- Stock with quick adjust -->
              <td class="px-5 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    class="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    :disabled="item.stock <= 0 || adjustingStockId === item.id"
                    :aria-label="$t('maxOptions.decreaseStockAria')"
                    @click="adjustStock(item, -1)"
                  >
                    <Minus class="h-3 w-3" />
                  </button>

                  <span
                    class="inline-flex min-w-12 items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                    :class="
                      item.stock === 0
                        ? 'bg-rose-50 text-rose-700'
                        : item.stock <= 5
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                    "
                  >
                    {{ item.stock }}
                  </span>

                  <button
                    type="button"
                    class="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    :disabled="adjustingStockId === item.id"
                    :aria-label="$t('maxOptions.increaseStockAria')"
                    @click="adjustStock(item, 1)"
                  >
                    <Plus class="h-3 w-3" />
                  </button>
                </div>
              </td>

              <!-- FIFO Cost In -->
              <td class="px-5 py-3.5 whitespace-nowrap text-xs tabular-nums">
                <template v-if="item.fifo_cost_per_item > 0">
                  <p class="font-semibold text-slate-800">
                    <template v-if="item.items_per_unit > 1">
                      {{ formatCurrency(item.fifo_cost_per_unit) }} / {{ item.unit_name || $t('expiry.boxFallback') }}
                    </template>
                    <template v-else>
                      {{ formatCurrency4(item.fifo_cost_per_item) }}
                    </template>
                  </p>
                  <p v-if="item.items_per_unit > 1" class="text-[11px] text-slate-500">
                    {{ formatCurrency4(item.fifo_cost_per_item) }} / {{ item.item_unit_name || $t('expiry.pieceFallback') }}
                  </p>
                </template>
                <span v-else class="text-slate-400">—</span>
              </td>

              <!-- Tier Prices Summary -->
              <td class="px-5 py-3.5 whitespace-nowrap text-[11px] tabular-nums">
                <div class="space-y-0.5">
                  <p class="text-slate-800">
                    <span class="font-semibold">{{ $t('customers.tierWalkIn') }}:</span>
                    {{ formatCurrency(item.resolved_prices?.walk_in?.box_price ?? item.total_price) }}
                    <span v-if="item.items_per_unit > 1" class="text-slate-500">
                      ({{ formatCurrency(item.resolved_prices?.walk_in?.item_price ?? 0) }}/{{ item.item_unit_name || $t('expiry.pieceFallback') }})
                    </span>
                  </p>
                  <p class="text-sky-700">
                    <span class="font-semibold">{{ $t('customers.tierNormal') }}:</span>
                    {{ formatCurrency(item.resolved_prices?.normal?.box_price ?? item.total_price) }}
                  </p>
                  <p class="text-amber-700">
                    <span class="font-semibold">{{ $t('customers.tierSpecial') }}:</span>
                    {{ formatCurrency(item.resolved_prices?.special?.box_price ?? item.total_price) }}
                  </p>
                </div>
              </td>

              <!-- Total Price -->
              <td class="px-5 py-3.5 whitespace-nowrap">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-900 tabular-nums">
                    {{ formatCurrency(item.total_price) }}
                  </span>
                  <span
                    class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="
                      item.is_custom_price
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-indigo-50 text-indigo-700'
                    "
                  >
                    {{ item.is_custom_price ? $t('maxOptions.customBadge') : $t('maxOptions.autoBadge') }}
                  </span>
                </div>
              </td>

              <!-- Actions -->
              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                    :title="$t('priceTiers.setPricesBtn')"
                    @click="priceTierTarget = item"
                  >
                    <Tag class="h-3.5 w-3.5" />
                    <span>{{ $t('priceTiers.pricesShort') }}</span>
                  </button>
                  <button
                    type="button"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    :title="$t('maxOptions.editMaxOption')"
                    :aria-label="$t('maxOptions.editMaxOption')"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('maxOptions.deleteConfirmTitle')"
                    :aria-label="$t('maxOptions.deleteConfirmTitle')"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredItems.length === 0">
              <td colspan="7" class="px-6 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('maxOptions.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('maxOptions.emptyDesc') }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <TablePagination
        v-model:page="currentPage"
        v-model:page-size="pageSize"
        :total-items="totalItems"
      />
    </div>

    <!-- Add / Edit Max Option Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeModal"
    >
      <div class="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 class="text-lg font-semibold text-slate-900">
            {{ editingId !== null ? $t('maxOptions.editMaxOption') : $t('maxOptions.addMaxOption') }}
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

        <form class="space-y-4 px-6 py-5" @submit.prevent="saveMaxOption">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {{ modalError }}
          </div>

          <!-- Product Selector -->
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('maxOptions.colProduct') }}</label>
            <select
              v-model.number="form.product_id"
              :disabled="editingId !== null"
              required
              class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 disabled:bg-slate-100 disabled:text-slate-600"
              @change="handleProductSelectChange"
            >
              <option :value="0" disabled>{{ $t('maxOptions.selectProduct') }}</option>
              <option v-for="prod in products" :key="prod.id" :value="prod.id">
                {{ prod.name }} ({{ $t('maxOptions.optionGroupsCount', { count: prod.option.length }) }})
              </option>
            </select>
          </div>

          <!-- Option Group Variant Pickers -->
          <div class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {{ $t('maxOptions.selectVariantsHeading') }}
              </p>
              <span v-if="selectedProduct" class="text-xs text-slate-500 tabular-nums">
                {{ $t('maxOptions.basePriceLabel', { price: formatCurrency(discountedPrice(selectedProduct.price, selectedProduct.discount)) }) }}
              </span>
            </div>

            <div
              v-if="!selectedProduct || selectedProduct.option.length === 0"
              class="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-500"
            >
              {{
                selectedProduct
                  ? $t('maxOptions.noProductOptionsHint')
                  : $t('maxOptions.pickProductFirstHint')
              }}
            </div>

            <div
              v-for="opt in selectedProduct?.option ?? []"
              :key="opt.id"
              class="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:items-center sm:gap-3"
            >
              <label class="text-xs font-semibold text-slate-700">
                {{ opt.name }}
              </label>
              <select
                v-model="form.selectedByGroup[opt.name]"
                class="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option :value="0">{{ $t('maxOptions.notSelected') }}</option>
                <option
                  v-for="variant in opt.product_items"
                  :key="variant.id"
                  :value="variant.id"
                >
                  {{ variant.name }} (+{{ formatCurrency(variant.price) }})
                </option>
              </select>
            </div>
          </div>

          <!-- Stock & SKU -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('maxOptions.colStock') }}</label>
              <input
                v-model.number="form.stock"
                type="number"
                min="0"
                step="1"
                required
                class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('maxOptions.skuOptional') }}</label>
              <input
                v-model.trim="form.sku"
                type="text"
                maxlength="120"
                :placeholder="$t('maxOptions.skuPlaceholder')"
                class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>
          </div>

          <!-- Total Price Calculation & Override -->
          <div class="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs font-medium text-slate-600">{{ $t('maxOptions.autoCalculatedTotal') }}</p>
                <p class="text-lg font-bold text-indigo-700 tabular-nums">
                  {{ formatCurrency(previewCalculatedPrice) }}
                </p>
              </div>

              <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  v-model="form.use_auto_price"
                  type="checkbox"
                  class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                >
                <span>{{ $t('maxOptions.autoCalculateToggle') }}</span>
              </label>
            </div>

            <div v-if="!form.use_auto_price">
              <label class="mb-1.5 block text-xs font-medium text-slate-700">
                {{ $t('maxOptions.customTotalPrice') }}
              </label>
              <input
                v-model.number="form.total_price"
                type="number"
                min="0"
                step="0.01"
                required
                class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>
          </div>

          <!-- Actions -->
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
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {{ isSaving ? $t('common.saving') : editingId !== null ? $t('maxOptions.saveChanges') : $t('maxOptions.createMaxOption') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Generate Combinations Modal -->
    <div
      v-if="isGenerateOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="isGenerateOpen = false"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 class="text-lg font-semibold text-slate-900">{{ $t('maxOptions.generateModalTitle') }}</h2>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="isGenerateOpen = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="submitGenerate">
          <div
            v-if="generateError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {{ generateError }}
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('maxOptions.colProduct') }}</label>
            <select
              v-model.number="generateForm.product_id"
              required
              class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
              <option :value="0" disabled>{{ $t('maxOptions.selectProduct') }}</option>
              <option v-for="prod in products" :key="prod.id" :value="prod.id">
                {{ prod.name }} ({{ $t('maxOptions.combinationsEstimate', { count: estimateComboCount(prod) }) }})
              </option>
            </select>
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">
              {{ $t('maxOptions.defaultStockLabel') }}
            </label>
            <input
              v-model.number="generateForm.default_stock"
              type="number"
              min="0"
              step="1"
              required
              class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
            <p class="mt-1 text-xs text-slate-500">
              {{ $t('maxOptions.defaultStockHint') }}
            </p>
          </div>

          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              @click="isGenerateOpen = false"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="isGenerating"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {{ isGenerating ? $t('maxOptions.generating') : $t('maxOptions.generateBtn') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('maxOptions.deleteConfirmTitle')"
      :message="deleteModalMessage"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />

    <!-- Price Tiers Modal -->
    <PriceTiersModal
      :open="Boolean(priceTierTarget)"
      :max-option="priceTierTarget"
      @close="priceTierTarget = null"
      @saved="handlePriceTiersSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { Layers, Minus, Pencil, Plus, Search, Sparkles, Tag, Trash2, X } from '@lucide/vue'
import type { ProductMaxOptionDTO } from '~/composables/useProductMaxOptions'
import type { ProductDTO } from '~/composables/useProducts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Product Max Option',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('maxOptions.headTitle')),
})

const {
  maxOptions,
  isLoading,
  fetchMaxOptions,
  createMaxOption,
  generateMaxOptions,
  updateMaxOption,
  deleteMaxOption,
} = useProductMaxOptions()
const { products, fetchProducts } = useProducts()

const pageError = ref('')
const pageSuccess = ref('')
const adjustingStockId = ref<number | null>(null)

onMounted(async () => {
  try {
    await Promise.all([fetchProducts(), fetchMaxOptions()])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('maxOptions.loadFailed'))
  }
})

// KPIs
const summaryTotalStock = computed(() =>
  maxOptions.value.reduce((sum, item) => sum + (Number(item.stock) || 0), 0),
)
const summaryOutOfStock = computed(
  () => maxOptions.value.filter((item) => item.stock === 0).length,
)
const summaryInventoryValue = computed(() =>
  maxOptions.value.reduce(
    (sum, item) => sum + (Number(item.stock) || 0) * (Number(item.total_price) || 0),
    0,
  ),
)

// Filters & Pagination
const searchQuery = ref('')
const selectedProductFilter = ref('all')
const stockFilter = ref<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all')

const filteredItems = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return maxOptions.value.filter((item) => {
    const matchesSearch =
      !query ||
      item.product_name.toLowerCase().includes(query) ||
      item.label.toLowerCase().includes(query) ||
      (item.sku ?? '').toLowerCase().includes(query)

    const matchesProduct =
      selectedProductFilter.value === 'all' ||
      String(item.product_id) === selectedProductFilter.value

    const matchesStock =
      stockFilter.value === 'all' ||
      (stockFilter.value === 'in_stock' && item.stock > 0) ||
      (stockFilter.value === 'low_stock' && item.stock > 0 && item.stock <= 5) ||
      (stockFilter.value === 'out_of_stock' && item.stock === 0)

    return matchesSearch && matchesProduct && matchesStock
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems,
  resetPage,
} = usePagination(filteredItems)

watch([searchQuery, selectedProductFilter, stockFilter], resetPage)

// Helpers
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

function formatCurrency4(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value)
}

const priceTierTarget = ref<ProductMaxOptionDTO | null>(null)
function handlePriceTiersSaved(updated: ProductMaxOptionDTO) {
  priceTierTarget.value = null
  pageSuccess.value = t('priceTiers.savedMsg', {
    name: updated.product_name,
    label: updated.label || t('products.defaultLabel'),
  })
}

function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const data = (err as { data?: { message?: string | string[] } }).data
    if (typeof data?.message === 'string') return data.message
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return data.message.join(', ')
    }
    if ('message' in err && typeof (err as { message?: unknown }).message === 'string') {
      return (err as { message: string }).message
    }
  }
  return fallback
}

function estimateComboCount(product: ProductDTO): number {
  const counts = product.option
    .map((opt) => opt.product_items.length)
    .filter((count) => count > 0)
  if (counts.length === 0) return 0
  return counts.reduce((acc, count) => acc * count, 1)
}

async function adjustStock(item: ProductMaxOptionDTO, delta: number) {
  const nextStock = Math.max(0, item.stock + delta)
  if (nextStock === item.stock) return
  adjustingStockId.value = item.id
  pageError.value = ''
  try {
    await updateMaxOption(item.id, { stock: nextStock })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('maxOptions.stockUpdateFailed'))
  } finally {
    adjustingStockId.value = null
  }
}

// Add / Edit Modal State
const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')

const form = reactive<{
  product_id: number
  sku: string
  stock: number
  use_auto_price: boolean
  total_price: number
  selectedByGroup: Record<string, number>
}>({
  product_id: 0,
  sku: '',
  stock: 0,
  use_auto_price: true,
  total_price: 0,
  selectedByGroup: {},
})

const selectedProduct = computed(
  () => products.value.find((item) => item.id === form.product_id) ?? null,
)

const previewCalculatedPrice = computed(() => {
  const prod = selectedProduct.value
  if (!prod) return 0
  const baseEffective = discountedPrice(prod.price, prod.discount)
  let optionSum = 0
  for (const opt of prod.option) {
    const pickedId = form.selectedByGroup[opt.name]
    if (!pickedId) continue
    const variant = opt.product_items.find((item) => item.id === pickedId)
    if (variant) {
      optionSum += Number(variant.price) || 0
    }
  }
  return Math.round((baseEffective + optionSum + Number.EPSILON) * 100) / 100
})

function resetGroupSelections(product: ProductDTO | null, pickFirst = true) {
  for (const key of Object.keys(form.selectedByGroup)) {
    delete form.selectedByGroup[key]
  }
  if (!product) return
  for (const opt of product.option) {
    form.selectedByGroup[opt.name] = pickFirst ? (opt.product_items[0]?.id ?? 0) : 0
  }
}

function handleProductSelectChange() {
  resetGroupSelections(selectedProduct.value, true)
  if (form.use_auto_price) {
    form.total_price = previewCalculatedPrice.value
  }
}

function openCreateModal() {
  editingId.value = null
  modalError.value = ''
  const defaultProduct = products.value.find((p) => p.option.length > 0) ?? products.value[0] ?? null
  form.product_id = defaultProduct?.id ?? 0
  form.sku = ''
  form.stock = 0
  form.use_auto_price = true
  resetGroupSelections(defaultProduct, true)
  form.total_price = previewCalculatedPrice.value
  isModalOpen.value = true
}

function openEditModal(item: ProductMaxOptionDTO) {
  editingId.value = item.id
  modalError.value = ''
  form.product_id = item.product_id
  form.sku = item.sku ?? ''
  form.stock = item.stock
  form.use_auto_price = !item.is_custom_price
  form.total_price = item.total_price

  const prod = products.value.find((p) => p.id === item.product_id) ?? null
  resetGroupSelections(prod, false)
  if (prod) {
    for (const sel of item.selected_options) {
      const optGroup = prod.option.find(
        (opt) => opt.name.toLowerCase() === sel.option_name.toLowerCase(),
      )
      if (!optGroup) continue
      const matchedVariant =
        optGroup.product_items.find((v) => v.id === sel.variant_id) ??
        optGroup.product_items.find(
          (v) => v.name.toLowerCase() === sel.variant_name.toLowerCase(),
        )
      if (matchedVariant) {
        form.selectedByGroup[optGroup.name] = matchedVariant.id
      }
    }
  }
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function saveMaxOption() {
  if (!form.product_id) {
    modalError.value = t('maxOptions.errSelectProduct')
    return
  }

  const variantIds = Object.values(form.selectedByGroup).filter((id) => Number(id) > 0)
  if (variantIds.length === 0) {
    modalError.value = t('maxOptions.errSelectVariant')
    return
  }

  modalError.value = ''
  isSaving.value = true
  try {
    if (editingId.value !== null) {
      await updateMaxOption(editingId.value, {
        sku: form.sku ? form.sku : null,
        variant_ids: variantIds,
        stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
        use_auto_price: form.use_auto_price,
        ...(form.use_auto_price ? {} : { total_price: Math.max(0, Number(form.total_price) || 0) }),
      })
    } else {
      await createMaxOption({
        product_id: form.product_id,
        sku: form.sku ? form.sku : null,
        variant_ids: variantIds,
        stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
        use_auto_price: form.use_auto_price,
        ...(form.use_auto_price ? {} : { total_price: Math.max(0, Number(form.total_price) || 0) }),
      })
    }
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('maxOptions.saveFailed'))
  } finally {
    isSaving.value = false
  }
}

// Generate Matrix Modal
const isGenerateOpen = ref(false)
const isGenerating = ref(false)
const generateError = ref('')
const generateForm = reactive<{ product_id: number; default_stock: number }>({
  product_id: 0,
  default_stock: 0,
})

function openGenerateModal() {
  generateError.value = ''
  const defaultProduct = products.value.find((p) => p.option.length > 0) ?? products.value[0] ?? null
  generateForm.product_id = defaultProduct?.id ?? 0
  generateForm.default_stock = 0
  isGenerateOpen.value = true
}

async function submitGenerate() {
  if (!generateForm.product_id) {
    generateError.value = t('maxOptions.errSelectProduct')
    return
  }
  generateError.value = ''
  isGenerating.value = true
  try {
    const result = await generateMaxOptions({
      product_id: generateForm.product_id,
      default_stock: Math.max(0, Math.floor(Number(generateForm.default_stock) || 0)),
    })
    isGenerateOpen.value = false
    pageSuccess.value =
      result.skipped_count > 0
        ? t('maxOptions.generatedWithSkipped', {
            created: result.created_count,
            skipped: result.skipped_count,
          })
        : t('maxOptions.generatedSuccess', { created: result.created_count })
  } catch (err: unknown) {
    generateError.value = extractApiError(err, t('maxOptions.generateFailed'))
  } finally {
    isGenerating.value = false
  }
}

// Delete Confirmation
const pendingDelete = ref<ProductMaxOptionDTO | null>(null)
const deleteModalMessage = computed(() => {
  if (!pendingDelete.value) return ''
  return t('maxOptions.deleteConfirmMsg', {
    product: pendingDelete.value.product_name,
    label: pendingDelete.value.label,
  })
})

function requestDelete(item: ProductMaxOptionDTO) {
  pendingDelete.value = item
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  pageError.value = ''
  try {
    await deleteMaxOption(targetId)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('maxOptions.deleteFailed'))
  }
  pendingDelete.value = null
}
</script>
