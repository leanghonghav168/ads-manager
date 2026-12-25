<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('products.title') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('products.subtitle') }}
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadAllData"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('products.addProduct') }}</span>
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

    <!-- Product Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('products.searchPlaceholder')"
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
            v-model="selectedUnitTypeFilter"
            :aria-label="$t('products.allUnitTypes')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">{{ $t('products.allUnitTypes') }}</option>
            <option value="none">{{ $t('products.noUnitType') }}</option>
            <option v-for="unit in unitTypes" :key="unit.id" :value="unit.id">
              {{ unit.name }} ({{ unit.item }} {{ unit.item_name || $t('unitTypes.itemsFallback') }})
            </option>
          </select>

          <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            <button
              v-for="tab in sellTabs"
              :key="tab.value"
              type="button"
              class="rounded-md px-2.5 py-1.5 transition"
              :class="
                sellFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="sellFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('products.showingSummary', { shown: filteredProducts.length, total: products.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1000px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-16 px-5 py-3.5">{{ $t('products.colId') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colProduct') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colBarcode') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colCategory') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colUnitType') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colPriceDiscount') }}</th>
              <th class="px-4 py-3.5">{{ $t('products.colMaxOptions') }}</th>
              <th class="px-4 py-3.5 whitespace-nowrap">{{ $t('products.colOnSell') }}</th>
              <th class="w-36 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && products.length === 0">
              <td colspan="9" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('products.loading') }}
              </td>
            </tr>

            <template v-for="item in paginatedProducts" v-else :key="item.id">
              <tr class="transition hover:bg-slate-50/80">
                <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  #{{ item.id }}
                </td>

                <td class="px-4 py-3.5">
                  <div class="flex items-center gap-3">
                    <div class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      <img
                        v-if="item.image && !brokenImages[item.id]"
                        :src="item.image"
                        :alt="item.name"
                        class="h-full w-full object-cover"
                        @error="brokenImages[item.id] = true"
                      >
                      <ImageOff v-else class="h-5 w-5 text-slate-400" />
                    </div>
                    <div class="min-w-0">
                      <p class="truncate font-semibold text-slate-900">{{ item.name }}</p>
                      <p class="text-xs text-slate-500">
                        {{ $t('products.optionsVariantsSummary', { options: item.option.length, variants: totalOptionItems(item) }) }}
                      </p>
                    </div>
                  </div>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span
                    v-if="item.barcode"
                    class="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700"
                  >
                    <ScanBarcode class="h-3.5 w-3.5 text-slate-400" />
                    <span>{{ item.barcode }}</span>
                  </span>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>

                <td class="px-4 py-3.5">
                  <span class="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {{ item.category_name }}
                  </span>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span
                    v-if="findUnitTypeById(item.unittype_id)"
                    class="inline-flex items-center gap-1.5 rounded-md border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-700"
                  >
                    <span>{{ findUnitTypeById(item.unittype_id)?.name }}</span>
                    <span class="text-indigo-500 tabular-nums">
                      ({{ findUnitTypeById(item.unittype_id)?.item }} {{ findUnitTypeById(item.unittype_id)?.item_name || $t('unitTypes.itemsFallback') }})
                    </span>
                  </span>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>

                <td class="px-4 py-3.5 tabular-nums">
                  <div class="flex items-center gap-2">
                    <span class="font-semibold text-slate-900">
                      {{ formatCurrency(discountedPrice(item.price, item.discount)) }}
                    </span>
                    <span
                      v-if="item.discount > 0"
                      class="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600"
                    >
                      -{{ item.discount }}%
                    </span>
                  </div>
                  <p v-if="item.discount > 0" class="text-xs text-slate-400 line-through">
                    {{ formatCurrency(item.price) }}
                  </p>
                </td>

                <td class="px-4 py-3.5">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    @click="toggleExpand(item.id)"
                  >
                    <span class="tabular-nums font-semibold">
                      {{ $t('products.combinationsCount', { count: (item.max_options ?? []).length }) }}
                    </span>
                    <ChevronDown
                      class="mt-0.5 h-3.5 w-3.5 text-slate-400 transition-transform duration-150"
                      :class="{ 'rotate-180': expandedRows[item.id] }"
                    />
                  </button>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <div class="inline-flex items-center gap-2.5">
                    <button
                      type="button"
                      role="switch"
                      :aria-checked="item.on_sell"
                      :aria-label="$t('products.toggleSellAria', { name: item.name })"
                      class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                      :class="item.on_sell ? 'bg-emerald-500' : 'bg-slate-300'"
                      @click="toggleOnSell(item.id)"
                    >
                      <span
                        class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                        :class="item.on_sell ? 'translate-x-5' : 'translate-x-0'"
                      />
                    </button>
                    <span
                      class="text-xs font-semibold"
                      :class="item.on_sell ? 'text-emerald-700' : 'text-slate-500'"
                    >
                      {{ item.on_sell ? $t('products.on') : $t('products.off') }}
                    </span>
                  </div>
                </td>

                <td class="px-5 py-3.5 text-right">
                  <div class="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      class="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                      :title="$t('productUnits.manageUnitsBtn')"
                      @click="unitModalProduct = item"
                    >
                      {{ $t('productUnits.unitsBtn') }}
                    </button>
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                      :title="$t('products.editProduct')"
                      :aria-label="$t('products.editProduct')"
                      @click="openEditModal(item)"
                    >
                      <Pencil class="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      :title="$t('products.deleteProductTitle')"
                      :aria-label="$t('products.deleteProductTitle')"
                      @click="requestDeleteProduct(item)"
                    >
                      <Trash2 class="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Expanded Product Max Options Row -->
              <tr v-if="expandedRows[item.id]" class="bg-slate-50/70">
                <td colspan="9" class="px-5 py-4">
                  <div class="mb-2.5 flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2">
                      <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-700">
                        {{ $t('products.expandedHeading') }}
                      </h3>
                      <span class="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
                        {{ (item.max_options ?? []).length }}
                      </span>
                    </div>
                    <NuxtLink
                      to="/dashboard/stock/in_stock"
                      class="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
                    >
                      {{ $t('products.manageStockInLink') }}
                    </NuxtLink>
                  </div>

                  <div
                    v-if="(item.max_options ?? []).length > 0"
                    class="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <table class="w-full border-collapse text-left text-xs">
                      <thead class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th class="px-4 py-2.5">{{ $t('products.colOptionCombination') }}</th>
                          <th class="px-4 py-2.5">{{ $t('maxOptions.colSku') }}</th>
                          <th class="px-4 py-2.5">{{ $t('maxOptions.colTotalPrice') }}</th>
                          <th class="px-4 py-2.5 text-right">{{ $t('common.actions') }}</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        <tr
                          v-for="maxOpt in item.max_options"
                          :key="maxOpt.id"
                          class="hover:bg-slate-50/60"
                        >
                          <td class="px-4 py-2.5">
                            <div v-if="maxOpt.selected_options.length > 0" class="flex flex-wrap gap-1.5">
                              <span
                                v-for="(sel, idx) in maxOpt.selected_options"
                                :key="`${maxOpt.id}-${sel.option_name}-${idx}`"
                                class="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                              >
                                <span class="text-slate-500">{{ sel.option_name }}:</span>
                                <span class="font-semibold text-slate-900">{{ sel.variant_name }}</span>
                              </span>
                            </div>
                            <span
                              v-else
                              class="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700"
                            >
                              {{ maxOpt.label || $t('products.defaultLabel') }}
                            </span>
                          </td>
                          <td class="px-4 py-2.5 whitespace-nowrap">
                            <span
                              v-if="maxOpt.sku"
                              class="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                            >
                              {{ maxOpt.sku }}
                            </span>
                            <span v-else class="text-slate-400">—</span>
                          </td>
                          <td class="px-4 py-2.5 whitespace-nowrap">
                            <div class="inline-flex items-center gap-1.5">
                              <span class="font-semibold text-slate-900 tabular-nums">
                                {{ formatCurrency(maxOpt.total_price) }}
                              </span>
                              <span
                                class="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                                :class="
                                  maxOpt.is_custom_price
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-indigo-50 text-indigo-700'
                                "
                              >
                                {{ maxOpt.is_custom_price ? $t('maxOptions.customBadge') : $t('maxOptions.autoBadge') }}
                              </span>
                            </div>
                          </td>
                          <td class="px-4 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              class="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                              @click="openTierPricesForCombo(item.id, maxOpt.id)"
                            >
                              <Tag class="h-3 w-3" />
                              <span>{{ $t('priceTiers.setPricesBtn') }}</span>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p v-else class="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                    {{ $t('products.noMaxOptionsYet') }}
                  </p>
                </td>
              </tr>
            </template>

            <tr v-if="!isLoading && filteredProducts.length === 0">
              <td colspan="9" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('products.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('products.emptyDesc') }}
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

    <!-- Add / Edit Product Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="product-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? $t('products.editProduct') : $t('products.addProduct') }}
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

        <form class="flex-1 space-y-5 overflow-y-auto px-6 py-5" @submit.prevent="saveProduct">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <!-- Basic Info -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="product-name" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.nameLabel') }}
              </label>
              <input
                id="product-name"
                v-model.trim="form.name"
                type="text"
                required
                :placeholder="$t('products.namePlaceholder')"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="product-barcode" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.barcodeLabel') }}
              </label>
              <div class="mt-1 flex items-center gap-2">
                <div class="relative flex-1">
                  <ScanBarcode class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    id="product-barcode"
                    v-model.trim="form.barcode"
                    type="text"
                    maxlength="120"
                    :placeholder="$t('products.barcodePlaceholder')"
                    class="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  >
                </div>
                <button
                  type="button"
                  class="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  @click="generateBarcode"
                >
                  {{ $t('products.generateBarcode') }}
                </button>
              </div>
            </div>

            <div>
              <label for="product-category" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.colCategory') }}
              </label>
              <select
                id="product-category"
                v-model="form.category_id"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option :value="null">{{ $t('products.noCategory') }}</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
            </div>

            <div>
              <label for="product-unit-type" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.colUnitType') }}
              </label>
              <select
                id="product-unit-type"
                v-model="form.unittype_id"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option :value="null">{{ $t('products.noUnitType') }}</option>
                <option v-for="unit in availableUnitTypesForForm" :key="unit.id" :value="unit.id">
                  {{ unit.name }} ({{ unit.item }} {{ unit.item_name || $t('unitTypes.itemsFallback') }}){{ unit.active ? '' : $t('unitTypes.inactiveSuffix') }}
                </option>
              </select>
            </div>

            <Base64ImageUpload
              v-model="form.image"
              class="sm:col-span-2"
              input-id="product-image-file"
              :label="$t('products.imageLabel')"
              :error="imageError"
              @clear-error="imageError = ''"
            />

            <div>
              <label for="product-price" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.basePriceUsd') }}
              </label>
              <input
                id="product-price"
                v-model.number="form.price"
                type="number"
                min="0"
                step="0.01"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="product-discount" class="block text-sm font-semibold text-slate-700">
                {{ $t('products.discountPercent') }}
              </label>
              <input
                id="product-discount"
                v-model.number="form.discount"
                type="number"
                min="0"
                max="100"
                step="1"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div class="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span class="text-slate-500">{{ $t('products.finalPrice') }} </span>
                <span class="font-bold text-slate-900 tabular-nums">
                  {{ formatCurrency(discountedPrice(form.price || 0, form.discount || 0)) }}
                </span>
              </div>
            </div>

            <div class="inline-flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                :aria-checked="form.on_sell"
                :aria-label="$t('products.colOnSell')"
                class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                :class="form.on_sell ? 'bg-emerald-500' : 'bg-slate-300'"
                @click="form.on_sell = !form.on_sell"
              >
                <span
                  class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                  :class="form.on_sell ? 'translate-x-5' : 'translate-x-0'"
                />
              </button>
              <span class="text-sm font-medium text-slate-700">
                {{ form.on_sell ? $t('products.onSellTab') : $t('products.offSellTab') }}
              </span>
            </div>
          </div>

          <!-- Options & Items Builder -->
          <div class="space-y-3 border-t border-slate-200 pt-4">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-semibold text-slate-900">{{ $t('products.optionsSectionTitle') }}</h3>
                <p class="text-xs text-slate-500">{{ $t('products.optionsSectionDesc') }}</p>
              </div>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                @click="addOption"
              >
                <Plus class="h-3.5 w-3.5" />
                <span>{{ $t('products.addOptionBtn') }}</span>
              </button>
            </div>

            <div v-if="form.option.length === 0" class="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
              {{ $t('products.noOptionsHint') }}
            </div>

            <div
              v-for="(opt, optIdx) in form.option"
              :key="opt.id"
              class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div class="flex items-center gap-2">
                <select
                  v-if="optionsList.length > 0"
                  v-model="opt.name"
                  required
                  :aria-label="$t('options.nameLabel')"
                  class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  @change="handleOptionChange(optIdx)"
                >
                  <option value="" disabled>{{ $t('products.selectOptionPlaceholder') }}</option>
                  <option v-for="masterOpt in optionsList" :key="masterOpt.id" :value="masterOpt.name">
                    {{ masterOpt.name }} ({{ $t('options.variantCount', { count: masterOpt.product_items.length }) }})
                  </option>
                  <option
                    v-if="opt.name && !findOptionByName(opt.name)"
                    :value="opt.name"
                  >
                    {{ opt.name }} {{ $t('unitTypes.customSuffix') }}
                  </option>
                </select>
                <input
                  v-else
                  v-model.trim="opt.name"
                  type="text"
                  required
                  :placeholder="$t('products.optionNameInputPlaceholder')"
                  :aria-label="$t('options.nameLabel')"
                  class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                <button
                  v-if="optionsList.length > 0"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
                  :title="$t('products.fetchItemsHint')"
                  @click="fetchVariantsIntoOption(optIdx)"
                >
                  <RefreshCw class="h-3.5 w-3.5" />
                  <span>{{ $t('products.fetchItems') }}</span>
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  :title="$t('products.removeOption')"
                  :aria-label="$t('products.removeOption')"
                  @click="requestRemoveOption(optIdx)"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>

              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{{ $t('products.variantItems') }}</span>
                  <button
                    type="button"
                    class="font-semibold text-indigo-600 hover:text-indigo-700"
                    @click="addOptionItem(optIdx)"
                  >
                    {{ $t('products.addItemBtn') }}
                  </button>
                </div>

                <div
                  v-for="(sub, subIdx) in opt.product_items"
                  :key="sub.id"
                  class="rounded-xl border border-slate-200 bg-white p-2.5"
                >
                  <div class="grid grid-cols-12 items-end gap-2.5">
                    <div class="col-span-12 sm:col-span-3">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">{{ $t('products.variantImage') }}</label>
                      <div class="flex items-center gap-2">
                        <label
                          :for="`variant-image-${opt.id}-${sub.id}`"
                          class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition hover:border-indigo-400"
                          :title="$t('products.variantImage')"
                        >
                          <img
                            v-if="sub.image"
                            :src="sub.image"
                            :alt="sub.name || $t('products.variantImage')"
                            class="h-full w-full object-cover"
                          >
                          <Upload v-else class="h-4 w-4 text-slate-400" />
                        </label>
                        <input
                          :id="`variant-image-${opt.id}-${sub.id}`"
                          type="file"
                          accept="image/*"
                          class="hidden"
                          @change="handleVariantImageChange($event, optIdx, subIdx)"
                        >
                        <div class="flex flex-col gap-1">
                          <label
                            :for="`variant-image-${opt.id}-${sub.id}`"
                            class="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                          >
                            {{ sub.image ? $t('common.change') : $t('products.upload') }}
                          </label>
                          <button
                            v-if="sub.image"
                            type="button"
                            class="text-left text-[11px] font-medium text-red-600 hover:text-red-700"
                            @click="clearVariantImage(optIdx, subIdx)"
                          >
                            {{ $t('common.remove') }}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div class="col-span-12 sm:col-span-5">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">{{ $t('products.variantName') }}</label>
                      <select
                        v-if="getVariantChoices(opt.name, sub.name).length > 0"
                        v-model="sub.name"
                        required
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="" disabled>{{ $t('products.selectVariantPlaceholder') }}</option>
                        <option
                          v-for="variantName in getVariantChoices(opt.name, sub.name)"
                          :key="variantName"
                          :value="variantName"
                        >
                          {{ variantName }}
                        </option>
                      </select>
                      <input
                        v-else
                        v-model.trim="sub.name"
                        type="text"
                        required
                        :placeholder="$t('products.variantNamePlaceholder')"
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                      >
                    </div>

                    <div class="col-span-10 sm:col-span-3">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">{{ $t('products.priceUsdShort') }}</label>
                      <input
                        v-model.number="sub.price"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                      >
                    </div>

                    <div class="col-span-2 flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        class="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        :title="$t('products.removeItem')"
                        :aria-label="$t('products.removeItem')"
                        @click="removeOptionItem(optIdx, subIdx)"
                      >
                        <X class="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p v-if="variantImageErrors[sub.id]" class="mt-1.5 text-[11px] font-medium text-red-600">
                    {{ variantImageErrors[sub.id] }}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-200 pt-4">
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
              {{ isSaving ? $t('common.saving') : editingId !== null ? $t('products.saveChanges') : $t('products.createProduct') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="deleteModalTitle"
      :message="deleteModalMessage"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />

    <!-- Price Tiers Modal -->
    <PriceTiersModal
      :open="Boolean(priceTierTarget)"
      :max-option="priceTierTarget"
      @close="priceTierTarget = null"
      @saved="handlePriceTiersSaved"
    />

    <!-- Product Unit Conversions Modal -->
    <ProductUnitsModal
      :open="Boolean(unitModalProduct)"
      :product="unitModalProduct"
      @close="unitModalProduct = null"
      @saved="handleProductUnitsSaved"
    />
  </div>
</template>

<script setup lang="ts">
import {
  ChevronDown,
  ImageOff,
  Pencil,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from '@lucide/vue'
import type { ProductMaxOptionDTO } from '~/composables/useProductMaxOptions'
import type { ProductDTO, ProductOption } from '~/composables/useProducts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Product',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('products.headTitle')),
})

const {
  products,
  isLoading,
  fetchProducts,
  createProduct,
  updateProduct,
  toggleProductSell,
  deleteProduct,
} = useProducts()
const { optionsList, findOptionByName, fetchOptionVariants, fetchOptions } = useProductOptions()
const { categories, fetchCategories } = useCategories()
const { unitTypes, activeUnitTypes, findUnitTypeById, fetchUnitTypes } = useUnitTypes()
const { maxOptions: fullMaxOptions, fetchMaxOptions } = useProductMaxOptions()

const priceTierTarget = ref<ProductMaxOptionDTO | null>(null)

async function openTierPricesForCombo(productId: number, maxOptionId: number) {
  let found = fullMaxOptions.value.find((m) => m.id === maxOptionId) ?? null
  if (!found) {
    await fetchMaxOptions(productId)
    found = fullMaxOptions.value.find((m) => m.id === maxOptionId) ?? null
  }
  if (found) {
    priceTierTarget.value = found
  }
}

async function handlePriceTiersSaved() {
  priceTierTarget.value = null
  await fetchProducts()
}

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

async function loadAllData() {
  pageError.value = ''
  try {
    await Promise.all([fetchProducts(), fetchCategories(), fetchUnitTypes(), fetchOptions()])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('products.loadFailed'))
  }
}

onMounted(loadAllData)

const searchQuery = ref('')
const selectedCategoryFilter = ref<'all' | number>('all')
const selectedUnitTypeFilter = ref<'all' | 'none' | number>('all')
const sellFilter = ref<'all' | 'on' | 'off'>('all')
const sellTabs = computed<Array<{ label: string; value: 'all' | 'on' | 'off' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('products.onSellTab'), value: 'on' },
  { label: t('products.offSellTab'), value: 'off' },
])

const brokenImages = reactive<Record<number, boolean>>({})
const expandedRows = reactive<Record<number, boolean>>({})

const filteredProducts = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return products.value.filter((item) => {
    const matchesCategory =
      selectedCategoryFilter.value === 'all' || item.category_id === selectedCategoryFilter.value
    const matchesUnitType =
      selectedUnitTypeFilter.value === 'all' ||
      (selectedUnitTypeFilter.value === 'none'
        ? item.unittype_id === undefined || item.unittype_id === null
        : item.unittype_id === selectedUnitTypeFilter.value)
    const matchesSell =
      sellFilter.value === 'all' ||
      (sellFilter.value === 'on' && item.on_sell) ||
      (sellFilter.value === 'off' && !item.on_sell)
    const unitTypeName = findUnitTypeById(item.unittype_id)?.name.toLowerCase() ?? ''
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      (item.barcode ?? '').toLowerCase().includes(query) ||
      item.category_name.toLowerCase().includes(query) ||
      unitTypeName.includes(query) ||
      String(item.id).includes(query) ||
      item.option.some(
        (opt) =>
          opt.name.toLowerCase().includes(query) ||
          opt.product_items.some((sub) => sub.name.toLowerCase().includes(query)),
      )

    return matchesCategory && matchesUnitType && matchesSell && matchesQuery
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedProducts,
  resetPage,
} = usePagination(filteredProducts)

watch([searchQuery, selectedCategoryFilter, selectedUnitTypeFilter, sellFilter], resetPage)

function totalOptionItems(product: ProductDTO): number {
  return product.option.reduce((sum, opt) => sum + opt.product_items.length, 0)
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

function toggleExpand(id: number) {
  expandedRows[id] = !expandedRows[id]
}

async function toggleOnSell(id: number) {
  pageError.value = ''
  try {
    await toggleProductSell(id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('products.toggleFailed'))
  }
}

type PendingDelete =
  | { type: 'product'; id: number; label: string }
  | { type: 'option'; index: number; label: string }

const pendingDelete = ref<PendingDelete | null>(null)

const deleteModalTitle = computed(() => {
  if (!pendingDelete.value) return t('confirm.defaultTitle')
  return pendingDelete.value.type === 'product'
    ? t('products.deleteProductTitle')
    : t('products.deleteOptionTitle')
})

const deleteModalMessage = computed(() => {
  if (!pendingDelete.value) return ''
  if (pendingDelete.value.type === 'product') {
    return t('products.deleteProductMsg', { label: pendingDelete.value.label })
  }
  return t('products.deleteOptionMsg', { label: pendingDelete.value.label })
})

function requestDeleteProduct(item: ProductDTO) {
  pendingDelete.value = {
    type: 'product',
    id: item.id,
    label: item.name,
  }
}

function requestRemoveOption(index: number) {
  const opt = form.option[index]
  pendingDelete.value = {
    type: 'option',
    index,
    label: opt?.name || t('products.optionFallbackLabel', { num: index + 1 }),
  }
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return

  if (pendingDelete.value.type === 'product') {
    const targetId = pendingDelete.value.id
    pageError.value = ''
    try {
      await deleteProduct(targetId)
    } catch (err: unknown) {
      pageError.value = extractApiError(err, t('products.deleteFailed'))
    }
  } else {
    form.option.splice(pendingDelete.value.index, 1)
  }

  pendingDelete.value = null
}

// Modal Form State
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
  barcode: string
  image: string
  price: number
  discount: number
  on_sell: boolean
  category_id: number | null
  unittype_id: number | null
  option: ProductOption[]
}>({
  name: '',
  barcode: '',
  image: '',
  price: 0,
  discount: 0,
  on_sell: true,
  category_id: null,
  unittype_id: null,
  option: [],
})

function generateBarcode() {
  const digits = Array.from({ length: 12 }, (_, idx) =>
    idx === 0 ? Math.floor(Math.random() * 9) + 1 : Math.floor(Math.random() * 10),
  )
  const sum = digits.reduce((acc, d, idx) => acc + d * (idx % 2 === 0 ? 1 : 3), 0)
  const checkDigit = (10 - (sum % 10)) % 10
  form.barcode = [...digits, checkDigit].join('')
}

const availableUnitTypesForForm = computed(() => {
  const active = activeUnitTypes.value
  if (form.unittype_id === null) return active
  if (active.some((unit) => unit.id === form.unittype_id)) return active
  const current = findUnitTypeById(form.unittype_id)
  return current ? [current, ...active] : active
})

const variantImageErrors = reactive<Record<number, string>>({})

function handleVariantImageChange(event: Event, optionIndex: number, itemIndex: number) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const sub = form.option[optionIndex]?.product_items[itemIndex]
  if (!file || !sub) return

  variantImageErrors[sub.id] = ''

  if (!file.type.startsWith('image/')) {
    variantImageErrors[sub.id] = t('upload.invalidType')
    input.value = ''
    return
  }

  const maxBytes = 5 * 1024 * 1024
  if (file.size > maxBytes) {
    variantImageErrors[sub.id] = t('products.variantImgTooLarge')
    input.value = ''
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      sub.image = reader.result
    }
  }
  reader.onerror = () => {
    variantImageErrors[sub.id] = t('upload.readFailed')
  }
  reader.readAsDataURL(file)
}

function clearVariantImage(optionIndex: number, itemIndex: number) {
  const sub = form.option[optionIndex]?.product_items[itemIndex]
  if (!sub) return
  sub.image = ''
  variantImageErrors[sub.id] = ''
}

function cloneOptions(options: ProductOption[]): ProductOption[] {
  return options.map((opt) => ({
    id: opt.id,
    name: opt.name,
    product_items: opt.product_items.map((sub) => ({ ...sub, image: sub.image || '' })),
  }))
}

function getVariantChoices(optionName: string, currentName?: string): string[] {
  const names = fetchOptionVariants(optionName).map((item) => item.name)
  if (currentName && !names.includes(currentName)) {
    return [currentName, ...names]
  }
  return names
}

function handleOptionChange(optionIndex: number) {
  const opt = form.option[optionIndex]
  if (!opt) return
  const masterOpt = findOptionByName(opt.name)
  if (!masterOpt) return

  opt.id = masterOpt.id
  opt.product_items = masterOpt.product_items.map((variant) => ({
    id: variant.id,
    name: variant.name,
    image: '',
    stock: 0,
    option_id: masterOpt.id,
    option_item_id: variant.id,
    price: form.price || 0,
  }))
}

function fetchVariantsIntoOption(optionIndex: number) {
  const opt = form.option[optionIndex]
  if (!opt) return
  const masterVariants = fetchOptionVariants(opt.name)
  if (!masterVariants.length) return

  const existingByName = new Map(
    opt.product_items.map((item) => [item.name.toLowerCase(), item]),
  )
  const masterOpt = findOptionByName(opt.name)
  const optionId = masterOpt?.id ?? opt.id
  opt.id = optionId

  opt.product_items = masterVariants.map((variant) => {
    const prev = existingByName.get(variant.name.toLowerCase())
    return {
      id: prev?.id ?? variant.id,
      name: variant.name,
      image: prev?.image ?? '',
      stock: prev?.stock ?? 0,
      option_id: optionId,
      option_item_id: variant.id,
      price: prev?.price ?? (form.price || 0),
    }
  })
}

const imageError = ref('')

function clearVariantErrors() {
  for (const key of Object.keys(variantImageErrors)) {
    delete variantImageErrors[Number(key)]
  }
}

function openCreateModal() {
  editingId.value = null
  modalError.value = ''
  form.name = ''
  form.barcode = ''
  form.image = ''
  imageError.value = ''
  clearVariantErrors()
  form.price = 0
  form.discount = 0
  form.on_sell = true
  form.category_id = categories.value[0]?.id ?? null
  form.unittype_id = activeUnitTypes.value[0]?.id ?? null

  const defaultOpt = optionsList.value[0]
  if (defaultOpt) {
    form.option = [
      {
        id: defaultOpt.id,
        name: defaultOpt.name,
        product_items: defaultOpt.product_items.slice(0, 2).map((variant) => ({
          id: variant.id,
          name: variant.name,
          image: '',
          stock: 0,
          option_id: defaultOpt.id,
          option_item_id: variant.id,
          price: form.price,
        })),
      },
    ]
  } else {
    form.option = []
  }
  isModalOpen.value = true
}

function openEditModal(item: ProductDTO) {
  editingId.value = item.id
  modalError.value = ''
  form.name = item.name
  form.barcode = item.barcode ?? ''
  form.image = item.image
  imageError.value = ''
  clearVariantErrors()
  form.price = item.price
  form.discount = item.discount
  form.on_sell = item.on_sell
  form.category_id = item.category_id ?? null
  form.unittype_id = item.unittype_id ?? null
  form.option = cloneOptions(item.option)
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

function addOption() {
  const usedNames = new Set(form.option.map((opt) => opt.name.toLowerCase()))
  const nextMaster =
    optionsList.value.find((opt) => !usedNames.has(opt.name.toLowerCase())) ??
    optionsList.value[0]

  if (nextMaster) {
    form.option.push({
      id: nextMaster.id,
      name: nextMaster.name,
      product_items: nextMaster.product_items.map((variant) => ({
        id: variant.id,
        name: variant.name,
        image: '',
        stock: 0,
        option_id: nextMaster.id,
        option_item_id: variant.id,
        price: form.price || 0,
      })),
    })
    return
  }

  const optionId = nextTempId()
  form.option.push({
    id: optionId,
    name: '',
    product_items: [
      {
        id: nextTempId(),
        name: '',
        image: '',
        stock: 0,
        option_id: optionId,
        price: form.price || 0,
      },
    ],
  })
}

function addOptionItem(optionIndex: number) {
  const opt = form.option[optionIndex]
  if (!opt) return
  const masterVariants = fetchOptionVariants(opt.name)
  const used = new Set(opt.product_items.map((sub) => sub.name.toLowerCase()))
  const nextVariant = masterVariants.find((v) => !used.has(v.name.toLowerCase()))

  opt.product_items.push({
    id: nextVariant?.id ?? nextTempId(),
    name: nextVariant?.name ?? '',
    image: '',
    stock: 0,
    option_id: opt.id,
    option_item_id: nextVariant?.id ?? null,
    price: form.price || 0,
  })
}

function removeOptionItem(optionIndex: number, itemIndex: number) {
  const opt = form.option[optionIndex]
  if (!opt) return
  const removed = opt.product_items[itemIndex]
  if (removed) {
    delete variantImageErrors[removed.id]
  }
  opt.product_items.splice(itemIndex, 1)
}

async function saveProduct() {
  if (!form.name) return
  if (!form.image) {
    imageError.value = t('products.imageRequired')
    return
  }

  modalError.value = ''
  isSaving.value = true

  try {
    const payload = {
      name: form.name,
      barcode: form.barcode.trim() ? form.barcode.trim() : null,
      image: form.image,
      price: Number(form.price) || 0,
      discount: Number(form.discount) || 0,
      on_sell: form.on_sell,
      category_id: form.category_id,
      unittype_id: form.unittype_id,
      option: form.option.map((opt) => ({
        name: opt.name.trim(),
        product_items: opt.product_items
          .filter((sub) => sub.name.trim().length > 0)
          .map((sub) => ({
            name: sub.name.trim(),
            image: sub.image ? sub.image : null,
            price: Math.max(0, Number(sub.price) || 0),
          })),
      })),
    }

    if (editingId.value !== null) {
      const updated = await updateProduct(editingId.value, payload)
      brokenImages[updated.id] = false
    } else {
      await createProduct(payload)
    }

    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('products.saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const unitModalProduct = ref<ProductDTO | null>(null)
async function handleProductUnitsSaved() {
  unitModalProduct.value = null
  await fetchProducts()
}
</script>
