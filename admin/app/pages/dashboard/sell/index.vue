<template>
  <div class="space-y-5">
    <!-- Header -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('pos.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('pos.subtitle') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
          @click="openScannerModal"
        >
          <ScanBarcode class="h-4 w-4" />
          <span>{{ $t('pos.scanBarcode') }}</span>
        </button>

        <button
          v-if="orders.length > 0"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          @click="isHistoryOpen = true"
        >
          <ReceiptText class="h-4 w-4 text-indigo-600" />
          <span>{{ $t('pos.recentSales', { count: orders.length }) }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isPageLoading"
          @click="loadCatalog"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isPageLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>
      </div>
    </div>

    <!-- Error Banner -->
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

    <!-- Full-Screen Product Cards Catalog -->
    <section class="w-full space-y-4">
      <!-- Search & Filters -->
      <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-1 items-center gap-2">
            <div class="relative flex-1">
              <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                v-model.trim="searchQuery"
                type="search"
                :placeholder="$t('pos.searchPlaceholder')"
                :aria-label="$t('pos.searchAria')"
                class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @keydown.enter.prevent="onSearchEnter"
              >
            </div>

            <button
              type="button"
              class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              :title="$t('pos.scanBarcode')"
              @click="openScannerModal"
            >
              <ScanBarcode class="h-4 w-4" />
              <span class="hidden sm:inline">{{ $t('pos.scanShort') }}</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Dynamic Price List Switcher (falls back to legacy tiers) -->
            <div
              v-if="priceLists.length > 0"
              class="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
            >
              <button
                v-for="pl in activePriceLists"
                :key="pl.id"
                type="button"
                class="rounded-md px-2.5 py-1.5 transition"
                :class="
                  selectedPriceListId === pl.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                "
                @click="onQuickPriceListSelect(pl)"
              >
                {{ pl.name }}
              </button>
            </div>
            <div v-else class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <button
                v-for="tierOpt in tierOptions"
                :key="tierOpt.value"
                type="button"
                class="rounded-md px-2.5 py-1.5 transition"
                :class="
                  selectedTier === tierOpt.value
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                "
                @click="onQuickTierSelect(tierOpt.value)"
              >
                {{ tierOpt.label }}
              </button>
            </div>

            <label class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <input
                v-model="inStockOnly"
                type="checkbox"
                class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              >
              <span>{{ $t('pos.inStockOnly') }}</span>
            </label>

            <span class="text-xs font-medium text-slate-500 whitespace-nowrap">
              {{ $t('pos.productsCount', { count: filteredProducts.length }) }}
            </span>
          </div>
        </div>

        <!-- Category Filter Pills -->
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="rounded-full border px-3 py-1 text-xs font-semibold transition"
            :class="
              selectedCategory === 'all'
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            "
            @click="selectedCategory = 'all'"
          >
            {{ $t('products.allCategories') }}
          </button>

          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition"
            :class="
              selectedCategory === cat.id
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            "
            @click="selectedCategory = cat.id"
          >
            <span>{{ cat.name }}</span>
          </button>
        </div>
      </div>

      <!-- Loading Skeleton / Empty -->
      <div
        v-if="isPageLoading && products.length === 0"
        class="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500 shadow-xs"
      >
        {{ $t('products.loading') }}
      </div>

      <div
        v-else-if="filteredProducts.length === 0"
        class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs"
      >
        <Package class="mx-auto h-9 w-9 text-slate-300" />
        <p class="mt-3 text-sm font-semibold text-slate-700">{{ $t('pos.emptyTitle') }}</p>
        <p class="mt-1 text-xs text-slate-400">
          {{ $t('pos.emptyDesc') }}
        </p>
      </div>

      <!-- Product Card Grid -->
      <div v-else class="grid grid-cols-3 gap-2.5 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
        <article
          v-for="product in filteredProducts"
          :key="product.id"
          role="button"
          tabindex="0"
          class="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
          @click="openProductModal(product)"
          @keydown.enter.prevent="openProductModal(product)"
          @keydown.space.prevent="openProductModal(product)"
        >
          <!-- Product Image Header -->
          <div class="relative aspect-square w-full overflow-hidden bg-slate-100">
            <img
              v-if="product.image && !brokenImages[product.id]"
              :src="product.image"
              :alt="product.name"
              class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              @error="brokenImages[product.id] = true"
            >
            <div v-else class="flex h-full w-full items-center justify-center text-slate-400">
              <ImageOff class="h-6 w-6" />
            </div>

            <!-- Badges -->
            <span
              v-if="product.discount > 0"
              class="absolute top-1.5 left-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs"
            >
              -{{ product.discount }}%
            </span>

            <span
              class="absolute top-1.5 right-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold shadow-xs backdrop-blur-xs"
              :class="
                productTotalSellableStock(product.id) > 0
                  ? 'bg-emerald-500/90 text-white'
                  : productTotalExpiredStock(product.id) > 0
                    ? 'bg-rose-600/90 text-white'
                    : 'bg-slate-900/75 text-slate-100'
              "
            >
              {{
                productTotalSellableStock(product.id) > 0
                  ? $t('pos.leftInStock', { count: productTotalSellableStock(product.id) })
                  : productTotalExpiredStock(product.id) > 0
                    ? $t('expiry.expired')
                    : $t('pos.outShort')
              }}
            </span>

            <span
              v-if="cartQtyForProduct(product.id) > 0"
              class="absolute right-1.5 bottom-1.5 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs tabular-nums"
            >
              {{ $t('pos.inCartBadge', { count: cartQtyForProduct(product.id) }) }}
            </span>
          </div>

          <!-- Card Content -->
          <div class="flex flex-1 flex-col justify-between gap-2 p-2.5">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-1">
                <span class="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {{ product.category_name }}
                </span>
                <span
                  v-if="findUnitTypeById(product.unittype_id)"
                  class="truncate rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
                >
                  {{ findUnitTypeById(product.unittype_id)?.name }} ({{ findUnitTypeById(product.unittype_id)?.item }})
                </span>
              </div>

              <h2 class="line-clamp-1 text-xs font-bold text-slate-900" :title="product.name">
                {{ product.name }}
              </h2>

              <!-- Expiry Alert Pill -->
              <div v-if="productCardExpiryAlert(product)" class="flex flex-wrap gap-1">
                <span
                  class="inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-semibold"
                  :class="productCardExpiryAlert(product)?.badgeClass"
                >
                  {{ productCardExpiryAlert(product)?.label }}
                </span>
              </div>

              <p
                v-if="product.option && product.option.length > 0"
                class="line-clamp-1 text-[10px] text-slate-500"
              >
                {{ product.option.map((o) => o.name).join(' · ') }}
              </p>
            </div>

            <!-- Price Footer -->
            <div class="flex items-center justify-between gap-1 border-t border-slate-100 pt-2">
              <p class="text-xs font-bold text-slate-900 tabular-nums">
                {{ productCardPriceLabel(product) }}
              </p>
              <span class="text-[10px] font-semibold text-indigo-600 opacity-0 transition group-hover:opacity-100">
                {{ $t('pos.selectArrow') }}
              </span>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Right-Side Cart Drawer Backdrop -->
    <div
      v-if="isCartOpen"
      class="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-[1px]"
      aria-hidden="true"
      @click="isCartOpen = false"
    />

    <!-- Right-Side Fixed-Width Cart Drawer -->
    <aside
      v-if="isCartOpen"
      class="fixed inset-y-0 right-0 z-40 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl sm:max-w-md"
      :aria-label="$t('pos.cartDrawerAria')"
    >
      <div class="flex h-full flex-col overflow-hidden bg-white">
        <!-- Cart Header -->
        <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <ShoppingCart class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-sm font-bold text-slate-900">{{ $t('pos.orderCart') }}</h2>
              <p class="text-xs text-slate-500 tabular-nums">
                {{ $t('pos.itemsSelected', { count: totalCartItems }) }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              v-if="cartItems.length > 0"
              type="button"
              class="rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
              @click="clearCart"
            >
              {{ $t('common.clear') }}
            </button>
            <button
              type="button"
              class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              :title="$t('pos.closeCart')"
              :aria-label="$t('pos.closeCart')"
              @click="isCartOpen = false"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </div>

        <!-- Cart Items List -->
        <div class="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
          <div
            v-if="cartItems.length === 0"
            class="flex flex-col items-center justify-center py-12 text-center"
          >
            <div class="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ShoppingBag class="h-6 w-6" />
            </div>
            <p class="mt-3 text-sm font-semibold text-slate-700">{{ $t('pos.cartEmptyTitle') }}</p>
            <p class="mt-1 max-w-xs text-xs text-slate-400">
              {{ $t('pos.cartEmptyDesc') }}
            </p>
          </div>

          <div
            v-for="line in cartItems"
            :key="line.maxOptionId"
            class="flex gap-3 py-3.5"
          >
            <div class="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                v-if="line.productImage && !brokenImages[line.productId]"
                :src="line.productImage"
                :alt="line.productName"
                class="h-full w-full object-cover"
              >
              <div v-else class="flex h-full w-full items-center justify-center text-slate-400">
                <ImageOff class="h-4 w-4" />
              </div>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="truncate text-xs font-bold text-slate-900">
                    {{ line.productName }}
                  </p>
                  <p class="mt-0.5 truncate text-[11px] text-slate-500">
                    {{ line.optionLabel }}
                  </p>
                </div>

                <button
                  type="button"
                  class="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  :title="$t('common.remove')"
                  :aria-label="$t('common.remove')"
                  @click="removeCartItem(line.maxOptionId)"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </button>
              </div>

              <div class="mt-2.5 space-y-2">
                <!-- Box + Item inputs when product has container unit -->
                <div v-if="line.itemsPerUnit > 1" class="flex flex-wrap items-center gap-2">
                  <label class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                    <span class="font-semibold capitalize">{{ line.unitName || $t('expiry.boxFallback') }}</span>
                    <input
                      :value="line.unitQty"
                      type="number"
                      min="0"
                      :max="Math.floor(line.maxStock / line.itemsPerUnit)"
                      :aria-label="line.unitName || $t('expiry.boxFallback')"
                      class="w-11 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                      @change="onUnitOrItemInput(line.maxOptionId, 'unit', $event)"
                    >
                  </label>

                  <label class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                    <span class="font-semibold capitalize">{{ line.itemUnitName }}</span>
                    <input
                      :value="line.itemQty"
                      type="number"
                      min="0"
                      :max="line.maxStock"
                      :aria-label="line.itemUnitName"
                      class="w-11 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                      @change="onUnitOrItemInput(line.maxOptionId, 'item', $event)"
                    >
                  </label>

                  <button
                    type="button"
                    class="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
                    :disabled="line.qty + line.itemsPerUnit > line.maxStock"
                    @click="updateCartQty(line.maxOptionId, line.qty + line.itemsPerUnit)"
                  >
                    +1 {{ line.unitName || $t('expiry.boxFallback') }}
                  </button>
                </div>

                <div class="flex items-center justify-between gap-2">
                  <!-- Simple Item Qty Stepper -->
                  <div class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      class="flex h-7 w-7 items-center justify-center text-slate-600 transition hover:bg-slate-100"
                      :aria-label="$t('maxOptions.decreaseStockAria')"
                      @click="updateCartQty(line.maxOptionId, line.qty - 1)"
                    >
                      <Minus class="h-3 w-3" />
                    </button>
                    <input
                      :value="line.qty"
                      type="number"
                      min="1"
                      :max="line.maxStock"
                      :aria-label="$t('pos.quantity')"
                      class="w-11 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                      @change="onQtyInput(line.maxOptionId, $event)"
                    >
                    <button
                      type="button"
                      class="flex h-7 w-7 items-center justify-center text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      :disabled="line.qty >= line.maxStock"
                      :aria-label="$t('maxOptions.increaseStockAria')"
                      @click="updateCartQty(line.maxOptionId, line.qty + 1)"
                    >
                      <Plus class="h-3 w-3" />
                    </button>
                  </div>

                  <div class="text-right">
                    <p class="text-xs font-bold text-slate-900 tabular-nums">
                      {{ formatCurrency(lineTotalFor(line)) }}
                    </p>
                    <p class="text-[10px] text-slate-400 tabular-nums">
                      <template v-if="line.itemsPerUnit > 1">
                        {{ formatCurrency(line.boxPrice) }}/{{ line.unitName || $t('expiry.boxFallback') }} · {{ formatCurrency(line.itemPrice) }}/{{ line.itemUnitName }}
                      </template>
                      <template v-else>
                        {{ $t('pos.eachMax', { price: formatCurrency(line.itemPrice), max: line.maxStock }) }}
                      </template>
                    </p>
                    <p
                      v-if="line.fifoCostPerItem > 0 && lineTotalFor(line) < line.fifoCostPerItem * line.qty"
                      class="text-[10px] font-bold text-rose-600"
                    >
                      {{ $t('priceTiers.belowCostWarning') }}
                    </p>
                  </div>
                </div>

                <!-- Price Source & Authorized Inline Price Override -->
                <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="priceSourceBadgeClass(line.manualUnitPrice !== null ? 'manual_override' : line.priceSource)"
                  >
                    {{ priceSourceLabel(line.manualUnitPrice !== null ? 'manual_override' : line.priceSource) }}
                  </span>

                  <div v-if="isAuthorizedRole" class="flex items-center gap-1.5">
                    <label class="text-[10px] font-medium text-slate-500">
                      {{ $t('pos.overridePriceLabel') }}
                    </label>
                    <input
                      :value="line.manualUnitPrice ?? ''"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Auto"
                      class="w-20 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right text-[11px] font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none"
                      @change="onCartManualPriceInput(line.maxOptionId, $event)"
                    >
                  </div>
                </div>

                <div v-if="isAuthorizedRole && line.manualUnitPrice !== null" class="pt-1">
                  <input
                    v-model.trim="line.overrideReason"
                    type="text"
                    maxlength="255"
                    :placeholder="$t('pos.overrideReasonPlaceholder')"
                    class="w-full rounded border border-amber-200 bg-amber-50/40 px-2 py-1 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                  >
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Checkout Footer -->
        <div class="space-y-3 border-t border-slate-200 bg-slate-50/60 p-5">
          <!-- Saved Customer & Price Tier Selection -->
          <div class="grid grid-cols-1 gap-2.5">
            <div>
              <label for="pos-saved-customer" class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {{ $t('pos.savedCustomerLabel') }}
              </label>
              <select
                id="pos-saved-customer"
                v-model="selectedCustomerId"
                class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
                @change="onCustomerSelectChange"
              >
                <option :value="null">{{ $t('pos.manualWalkInCustomer') }}</option>
                <option v-for="cust in activeCustomers" :key="cust.id" :value="cust.id">
                  {{ cust.name }}{{ cust.phone ? ` (${cust.phone})` : '' }} — {{ tierLabel(cust.tier) }}
                </option>
              </select>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {{ $t('pos.customerNoteLabel') }}
                </label>
                <input
                  v-model.trim="customerName"
                  type="text"
                  :placeholder="$t('pos.walkInCustomer')"
                  class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                >
              </div>

              <div>
                <label for="pos-tier-select" class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {{ $t('customers.colTier') }}
                </label>
                <select
                  v-if="priceLists.length > 0"
                  id="pos-tier-select"
                  v-model="selectedPriceListId"
                  class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 focus:border-indigo-600 focus:outline-none"
                  @change="onPriceListDropdownChange"
                >
                  <option v-for="pl in activePriceLists" :key="pl.id" :value="pl.id">
                    {{ pl.name }}
                  </option>
                </select>
                <select
                  v-else
                  id="pos-tier-select"
                  v-model="selectedTier"
                  class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 focus:border-indigo-600 focus:outline-none"
                >
                  <option v-for="tierOpt in tierOptions" :key="tierOpt.value" :value="tierOpt.value">
                    {{ tierOpt.label }}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <!-- Payment Method -->
          <div>
            <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('pos.paymentMethod') }}
            </p>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="method in paymentMethods"
                :key="method.value"
                type="button"
                class="rounded-lg border py-1.5 text-xs font-semibold transition"
                :class="
                  paymentMethod === method.value
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                "
                @click="paymentMethod = method.value"
              >
                {{ method.label }}
              </button>
            </div>
          </div>

          <!-- Totals & Profit Breakdown -->
          <div class="space-y-1.5 border-t border-slate-200 pt-3 text-xs">
            <div class="flex items-center justify-between text-slate-600">
              <span>{{ $t('pos.subtotal') }}</span>
              <span class="font-semibold text-slate-900 tabular-nums">
                {{ formatCurrency(cartSubtotal) }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-3 text-slate-600">
              <label for="order-discount-input">{{ $t('pos.discountUsd') }}</label>
              <input
                id="order-discount-input"
                v-model.number="orderDiscount"
                type="number"
                min="0"
                :max="cartSubtotal"
                step="0.01"
                class="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div v-if="cartEstimatedCost > 0" class="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>{{ $t('pos.estCostProfit') }}</span>
              <span>
                {{ formatCurrency(cartEstimatedCost) }} ·
                <strong :class="cartEstimatedProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'">
                  {{ cartEstimatedProfit >= 0 ? '+' : '' }}{{ formatCurrency(cartEstimatedProfit) }}
                </strong>
              </span>
            </div>

            <div class="flex items-center justify-between border-t border-slate-200 pt-2">
              <span class="text-sm font-bold text-slate-900">{{ $t('pos.total') }}</span>
              <span class="text-lg font-extrabold text-indigo-600 tabular-nums">
                {{ formatCurrency(cartGrandTotal) }}
              </span>
            </div>
          </div>

          <!-- Below-cost warning -->
          <div
            v-if="hasCartBelowCost"
            class="space-y-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            <p class="font-semibold">{{ $t('pos.belowCostBanner') }}</p>
            <label class="inline-flex cursor-pointer items-center gap-2 font-medium text-rose-800">
              <input
                v-model="confirmBelowCostSale"
                type="checkbox"
                class="h-3.5 w-3.5 rounded border-rose-300 text-rose-600 focus:ring-rose-600"
              >
              <span>{{ $t('pos.confirmBelowCostCheck') }}</span>
            </label>
          </div>

          <!-- Authorized Negative Stock Toggle -->
          <label
            v-if="canAuthorizeNegativeStock"
            class="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-800"
          >
            <input
              v-model="allowNegativeStock"
              type="checkbox"
              class="h-3.5 w-3.5 rounded border-amber-300 text-amber-600 focus:ring-amber-600"
            >
            <span>{{ $t('pos.allowNegativeStockCheck') }}</span>
          </label>

          <div
            v-if="checkoutError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ checkoutError }}
          </div>

          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            :disabled="cartItems.length === 0 || isSubmittingOrder || (hasCartBelowCost && !confirmBelowCostSale)"
            @click="completeSale"
          >
            <CheckCircle2 class="h-4 w-4" />
            <span>{{ isSubmittingOrder ? $t('pos.completingSale') : $t('pos.completeSale') }}</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- Sale Receipt Modal -->
    <div
      v-if="activeReceipt"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="activeReceipt = null"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div class="flex items-start justify-between">
          <div class="flex items-center gap-2.5">
            <div class="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">
                {{ activeReceipt.status === 'cancelled' ? $t('pos.orderCancelled') : $t('pos.saleCompleted') }}
              </h3>
              <p class="text-xs text-slate-500">
                {{ activeReceipt.order_number }} · {{ formatOrderTime(activeReceipt.created_at) }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="activeReceipt = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="mt-4 space-y-2 border-y border-slate-200 py-3 text-xs">
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('pos.customer') }}</span>
            <span class="font-semibold text-slate-800">{{ activeReceipt.customer_name }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('pos.payment') }}</span>
            <span class="font-semibold text-slate-800">{{ paymentLabel(activeReceipt.payment_method) }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>{{ $t('common.status') }}</span>
            <span
              class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="
                activeReceipt.status === 'cancelled'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              "
            >
              {{ statusLabel(activeReceipt.status) }}
            </span>
          </div>
        </div>

        <div class="max-h-56 divide-y divide-slate-100 overflow-y-auto py-2 text-xs">
          <div
            v-for="item in activeReceipt.items"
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
            <span class="tabular-nums">{{ formatCurrency(activeReceipt.subtotal) }}</span>
          </div>
          <div v-if="activeReceipt.discount > 0" class="flex justify-between text-rose-600">
            <span>{{ $t('pos.discount') }}</span>
            <span class="tabular-nums">-{{ formatCurrency(activeReceipt.discount) }}</span>
          </div>
          <div class="flex justify-between pt-1 text-sm font-bold text-slate-900">
            <span>{{ $t('pos.totalPaid') }}</span>
            <span class="text-emerald-600 tabular-nums">{{ formatCurrency(activeReceipt.total) }}</span>
          </div>
        </div>

        <div class="mt-5 flex justify-end">
          <button
            type="button"
            class="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            @click="activeReceipt = null"
          >
            {{ $t('pos.newSale') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Product Detail & Option Selection Modal -->
    <div
      v-if="isProductModalOpen && activeModalProduct"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeProductModal"
    >
      <div class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <!-- Modal Header -->
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {{ activeModalProduct.category_name }}
              </span>
              <span
                v-if="findUnitTypeById(activeModalProduct.unittype_id)"
                class="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
              >
                {{ findUnitTypeById(activeModalProduct.unittype_id)?.name }}
                ({{ findUnitTypeById(activeModalProduct.unittype_id)?.item }}
                {{ findUnitTypeById(activeModalProduct.unittype_id)?.item_name || $t('expiry.itemFallback') }})
              </span>
              <span
                v-if="activeModalProduct.discount > 0"
                class="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white"
              >
                -{{ activeModalProduct.discount }}%
              </span>
            </div>
            <h2 class="mt-1 truncate text-lg font-bold text-slate-900">
              {{ activeModalProduct.name }}
            </h2>
          </div>

          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('pos.closeDetailAria')"
            @click="closeProductModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="space-y-5 p-6">
          <!-- Top Product Overview -->
          <div class="flex flex-col gap-5 sm:flex-row">
            <div class="relative aspect-square w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:w-48">
              <img
                v-if="modalDisplayImage && !brokenImages[activeModalProduct.id]"
                :src="modalDisplayImage"
                :alt="activeModalProduct.name"
                class="h-full w-full object-cover"
                @error="brokenImages[activeModalProduct.id] = true"
              >
              <div v-else class="flex h-full w-full items-center justify-center text-slate-400">
                <ImageOff class="h-8 w-8" />
              </div>
            </div>

            <div class="flex flex-1 flex-col justify-between gap-3">
              <div class="space-y-2">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p class="text-2xl font-bold text-slate-900 tabular-nums">
                      <template v-if="modalItemsPerUnit > 1">
                        {{ formatCurrency(modalBoxPrice) }}
                        <span class="text-xs font-semibold text-slate-500">/ {{ modalUnitName }}</span>
                      </template>
                      <template v-else>
                        {{ formatCurrency(modalItemPrice) }}
                      </template>
                    </p>
                    <p v-if="modalItemsPerUnit > 1" class="text-xs font-semibold text-indigo-600 tabular-nums">
                      {{ formatCurrency(modalItemPrice) }} / {{ modalItemUnitName }}
                    </p>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {{ tierLabel(selectedTier) }}
                    </span>
                    <span
                      v-if="modalSelectedCombo?.sku"
                      class="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600"
                    >
                      SKU: {{ modalSelectedCombo.sku }}
                    </span>
                  </div>
                </div>

                <!-- Selected Stock & Expiry Status -->
                <div
                  v-if="modalSelectedCombo"
                  class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-slate-500">{{ $t('pos.availableStock') }}</span>
                    <span
                      class="inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold tabular-nums"
                      :class="
                        modalComboSellableStock > 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      "
                    >
                      {{ $t('stockIn.inStockCount', { count: modalComboSellableStock }) }}
                    </span>
                  </div>

                  <div
                    v-if="modalSelectedCombo.expired_stock > 0"
                    class="flex items-center justify-between gap-2 text-rose-600"
                  >
                    <span>{{ $t('pos.expiredStockBlocked') }}</span>
                    <span class="font-semibold tabular-nums">{{ modalSelectedCombo.expired_stock }}</span>
                  </div>

                  <div
                    v-if="modalSelectedCombo.next_expired_date || modalSelectedCombo.expired_date"
                    class="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span class="text-slate-500">{{ $t('stockIn.colExpiredDate') }}</span>
                    <div class="flex items-center gap-1.5">
                      <span class="font-medium text-slate-800 tabular-nums">
                        {{ formatDateShort(modalSelectedCombo.next_expired_date ?? modalSelectedCombo.expired_date) }}
                      </span>
                      <span
                        class="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                        :class="getExpiryBadgeInfo(modalSelectedCombo.expiry_status, modalSelectedCombo.days_until_expiry).badgeClass"
                      >
                        {{ getExpiryBadgeInfo(modalSelectedCombo.expiry_status, modalSelectedCombo.days_until_expiry).label }}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  v-else
                  class="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500"
                >
                  {{ $t('pos.comboNotConfigured') }}
                </div>
              </div>

              <p
                v-if="modalSelectedCombo && cartQtyForCombo(modalSelectedCombo.id) > 0"
                class="text-xs font-semibold text-indigo-600 tabular-nums"
              >
                {{ $t('pos.alreadyInCart', { count: cartQtyForCombo(modalSelectedCombo.id) }) }}
              </p>
            </div>
          </div>

          <!-- Grouped Option Selectors -->
          <div v-if="modalOptionGroups.length > 0" class="space-y-4 border-t border-slate-200 pt-4">
            <div
              v-for="group in modalOptionGroups"
              :key="group.key"
              class="space-y-2"
            >
              <div class="flex items-center justify-between">
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {{ $t('pos.selectOptionGroup', { name: group.name }) }}
                </p>
                <span class="text-xs font-semibold text-indigo-700">
                  {{ modalSelectedOptions[group.key] || '—' }}
                </span>
              </div>

              <div class="flex flex-wrap gap-2">
                <button
                  v-for="item in group.items"
                  :key="`${group.key}-${item.name}`"
                  type="button"
                  :disabled="!isOptionValueAvailable(group.key, item.name)"
                  class="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  :class="
                    isOptionSelected(group.key, item.name)
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-600/15'
                      : !isOptionValueAvailable(group.key, item.name)
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300 line-through'
                        : isOptionValueInStock(group.key, item.name)
                          ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          : 'border-slate-200 bg-slate-50/70 text-slate-400 hover:bg-slate-100'
                  "
                  @click="selectModalOption(group.key, item.name)"
                >
                  <img
                    v-if="item.image"
                    :src="item.image"
                    :alt="item.name"
                    class="h-5 w-5 rounded-md border border-slate-200 object-cover"
                  >
                  <span>{{ item.name }}</span>
                  <span v-if="item.price > 0" class="text-[11px] font-medium opacity-75 tabular-nums">
                    +{{ formatCurrency(item.price) }}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <!-- Quantity Picker -->
          <div
            v-if="modalSelectedCombo"
            class="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span class="text-xs font-semibold text-slate-700">{{ $t('pos.quantity') }}</span>

              <div class="flex flex-wrap items-center gap-2">
                <template v-if="modalItemsPerUnit > 1">
                  <label class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                    <span class="font-semibold capitalize">{{ modalUnitName || $t('expiry.boxFallback') }}</span>
                    <input
                      :value="modalUnitQty"
                      type="number"
                      min="0"
                      :max="Math.floor(modalMaxAddableQty / modalItemsPerUnit)"
                      :disabled="modalMaxAddableQty <= 0"
                      :aria-label="modalUnitName || $t('expiry.boxFallback')"
                      class="w-12 bg-transparent text-center font-bold text-slate-900 tabular-nums focus:outline-none"
                      @change="onModalUnitOrItemInput('unit', $event)"
                    >
                  </label>

                  <label class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                    <span class="font-semibold capitalize">{{ modalItemUnitName }}</span>
                    <input
                      :value="modalItemQty"
                      type="number"
                      min="0"
                      :max="modalMaxAddableQty"
                      :disabled="modalMaxAddableQty <= 0"
                      :aria-label="modalItemUnitName"
                      class="w-12 bg-transparent text-center font-bold text-slate-900 tabular-nums focus:outline-none"
                      @change="onModalUnitOrItemInput('item', $event)"
                    >
                  </label>
                </template>

                <div class="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    class="flex h-8 w-8 items-center justify-center text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    :disabled="modalQty <= 1 || modalMaxAddableQty <= 0"
                    :aria-label="$t('maxOptions.decreaseStockAria')"
                    @click="setModalQty(modalQty - 1)"
                  >
                    <Minus class="h-3.5 w-3.5" />
                  </button>
                  <input
                    :value="modalQty"
                    type="number"
                    min="1"
                    :max="Math.max(1, modalMaxAddableQty)"
                    :disabled="modalMaxAddableQty <= 0"
                    :aria-label="$t('pos.quantity')"
                    class="w-12 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                    @change="onModalTotalQtyInput($event)"
                  >
                  <button
                    type="button"
                    class="flex h-8 w-8 items-center justify-center text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                    :disabled="modalQty >= modalMaxAddableQty || modalMaxAddableQty <= 0"
                    :aria-label="$t('maxOptions.increaseStockAria')"
                    @click="setModalQty(modalQty + 1)"
                  >
                    <Plus class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-slate-200/80 pt-2.5 text-xs">
              <span class="text-slate-500">
                {{ $t('pos.totalItemsLine', { count: modalMaxAddableQty > 0 ? modalQty : 0 }) }}
              </span>
              <span class="text-sm font-bold text-slate-900 tabular-nums">
                {{ formatCurrency(modalLinePreviewTotal) }}
              </span>
            </div>
          </div>

          <!-- Modal Footer Actions -->
          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              @click="closeProductModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="button"
              :disabled="!canAddModalToCart"
              class="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition disabled:cursor-not-allowed"
              :class="
                canAddModalToCart
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : modalSelectedCombo && modalComboSellableStock === 0 && modalSelectedCombo.expired_stock > 0
                    ? 'bg-rose-400'
                    : 'bg-slate-300'
              "
              @click="confirmAddFromModal"
            >
              <ShoppingCart class="h-4 w-4" />
              <span>{{ modalAddButtonLabel }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Barcode Scanner Modal -->
    <div
      v-if="isScannerOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      @click.self="closeScannerModal"
    >
      <div class="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ScanBarcode class="h-5 w-5" />
            </div>
            <div>
              <h2 class="text-base font-bold text-slate-900">{{ $t('pos.scannerTitle') }}</h2>
              <p class="text-xs text-slate-500">
                {{ $t('pos.scannerSubtitle') }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="closeScannerModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="space-y-4 p-6">
          <!-- Status Feedback -->
          <div
            v-if="scannerSuccess"
            class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700"
          >
            {{ scannerSuccess }}
          </div>
          <div
            v-if="scannerError"
            class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            role="alert"
          >
            {{ scannerError }}
          </div>

          <!-- Manual / USB Scanner Input -->
          <form class="space-y-2" @submit.prevent="submitManualBarcode">
            <label for="pos-barcode-input" class="block text-xs font-semibold text-slate-700">
              {{ $t('pos.barcodeOrSku') }}
            </label>
            <div class="flex gap-2">
              <div class="relative flex-1">
                <ScanBarcode class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  id="pos-barcode-input"
                  ref="barcodeInputRef"
                  v-model.trim="manualBarcode"
                  type="text"
                  :placeholder="$t('pos.barcodeInputPlaceholder')"
                  autocomplete="off"
                  class="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
              </div>
              <button
                type="submit"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                :disabled="!manualBarcode"
              >
                {{ $t('pos.scanFindBtn') }}
              </button>
            </div>
          </form>

          <!-- Auto-add Toggle -->
          <label class="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              v-model="autoAddOnScan"
              type="checkbox"
              class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            >
            <span>{{ $t('pos.autoAddToggle') }}</span>
          </label>

          <!-- Camera Scanner Section -->
          <div class="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-slate-700">{{ $t('pos.cameraLiveScanner') }}</span>
              <button
                v-if="!isCameraActive"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
                @click="startCameraScan"
              >
                <Camera class="h-3.5 w-3.5" />
                <span>{{ $t('pos.startCamera') }}</span>
              </button>
              <button
                v-else
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                @click="stopCameraScan"
              >
                <CameraOff class="h-3.5 w-3.5" />
                <span>{{ $t('pos.stopCamera') }}</span>
              </button>
            </div>

            <div
              v-if="isCameraActive"
              class="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-900"
            >
              <video
                ref="scannerVideoRef"
                autoplay
                playsinline
                muted
                class="h-full w-full object-cover"
              />
              <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div class="h-28 w-56 rounded-xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
              </div>
              <span class="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] font-medium text-white">
                {{ $t('pos.alignBarcode') }}
              </span>
            </div>

            <p v-if="cameraNotice" class="text-[11px] text-amber-700">
              {{ cameraNotice }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent Sales Modal -->
    <div
      v-if="isHistoryOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="isHistoryOpen = false"
    >
      <div class="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="text-base font-bold text-slate-900">{{ $t('pos.recentSalesTitle') }}</h3>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('common.close')"
            @click="isHistoryOpen = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="mt-3 divide-y divide-slate-100">
          <div
            v-for="order in orders"
            :key="order.id"
            class="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
          >
            <div>
              <div class="flex items-center gap-2">
                <p class="font-bold text-slate-900">{{ order.order_number }} · {{ order.customer_name }}</p>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  :class="
                    order.status === 'cancelled'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  "
                >
                  {{ statusLabel(order.status) }}
                </span>
              </div>
              <p class="text-slate-500">
                {{ formatOrderTime(order.created_at) }} · {{ paymentLabel(order.payment_method) }} · {{ $t('orderHistory.itemsCount', { count: order.items.reduce((s, i) => s + i.qty, 0) }) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-emerald-600 tabular-nums">{{ formatCurrency(order.total) }}</span>
              <button
                type="button"
                class="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                @click="viewReceipt(order)"
              >
                {{ $t('pos.viewBtn') }}
              </button>
              <button
                v-if="order.status === 'completed'"
                type="button"
                class="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                :disabled="cancellingOrderId === order.id"
                @click="handleCancelOrder(order.id)"
              >
                {{ cancellingOrderId === order.id ? $t('pos.cancelling') : $t('common.cancel') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ImageOff,
  Minus,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  ScanBarcode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from '@lucide/vue'
import type { CustomerTier } from '~/composables/useCustomers'
import type { OrderDTO, OrderItemDTO } from '~/composables/useOrders'
import type { PriceListDTO, PriceSource, ResolvedUnitPriceDTO } from '~/composables/usePricing'
import {
  formatDateShort,
  getExpiryBadgeInfo,
  type ProductMaxOptionDTO,
} from '~/composables/useProductMaxOptions'
import type { ProductDTO } from '~/composables/useProducts'
import { splitBaseUnits, toBaseUnits } from '~/composables/useUnitTypes'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Sell',
})

const { t, locale } = useI18n()
const { user } = useAuth()
const isAuthorizedRole = computed(
  () => user.value?.role === 'developer' || user.value?.role === 'admin',
)

useHead({
  title: computed(() => t('pos.headTitle')),
})

interface CartLine {
  maxOptionId: number
  productId: number
  productName: string
  productImage: string
  optionLabel: string
  sku: string | null
  boxPrice: number
  itemPrice: number
  unitPrice: number
  manualUnitPrice: number | null
  overrideReason: string
  priceSource: PriceSource
  fifoCostPerItem: number
  maxStock: number
  unitName: string | null
  itemUnitName: string
  itemsPerUnit: number
  unitQty: number
  itemQty: number
  qty: number
}

const { products, isLoading: productsLoading, fetchProducts } = useProducts()
const { maxOptions, isLoading: maxOptionsLoading, fetchMaxOptions } = useProductMaxOptions()
const { categories, fetchCategories } = useCategories()
const { findUnitTypeById, fetchUnitTypes } = useUnitTypes()
const { activeCustomers, fetchCustomers } = useCustomers()
const { priceLists, fetchPriceLists, resolveCatalogPrices } = usePricing()
const { orders, isLoading: ordersLoading, fetchOrders, createOrder, cancelOrder } = useOrders()

const activePriceLists = computed(() => priceLists.value.filter((pl) => pl.is_active))
const resolvedPricesList = ref<ResolvedUnitPriceDTO[]>([])
const allowNegativeStock = ref(false)
const canAuthorizeNegativeStock = computed(() => {
  if (isAuthorizedRole.value) return true
  const cust = activeCustomers.value.find((c) => c.id === selectedCustomerId.value)
  return Boolean(cust?.allow_negative_stock)
})

const pageError = ref('')
const isPageLoading = computed(
  () => productsLoading.value || maxOptionsLoading.value || ordersLoading.value,
)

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

async function refreshResolvedCatalogPrices() {
  try {
    resolvedPricesList.value = await resolveCatalogPrices({
      customer_id: selectedCustomerId.value,
      price_list_id: selectedPriceListId.value,
      customer_tier: selectedTier.value,
    })
  } catch {
    resolvedPricesList.value = []
  }
}

async function loadCatalog() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchProducts(),
      fetchMaxOptions(),
      fetchCategories(),
      fetchUnitTypes(),
      fetchCustomers(),
      fetchPriceLists(),
      fetchOrders(),
    ])
    if (selectedPriceListId.value === null && activePriceLists.value.length > 0) {
      const def =
        activePriceLists.value.find((pl) => pl.is_default) ?? activePriceLists.value[0]
      if (def) selectedPriceListId.value = def.id
    }
    await refreshResolvedCatalogPrices()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('pos.loadFailed'))
  }
}

onMounted(loadCatalog)

// Filters & Card Summary Helpers
const searchQuery = ref('')
const selectedCategory = ref<'all' | number>('all')
const inStockOnly = ref(false)
const brokenImages = reactive<Record<number, boolean>>({})

const combosByProduct = computed(() => {
  const map = new Map<number, ProductMaxOptionDTO[]>()
  for (const row of maxOptions.value) {
    const list = map.get(row.product_id) ?? []
    list.push(row)
    map.set(row.product_id, list)
  }
  return map
})

function productCombinations(productId: number): ProductMaxOptionDTO[] {
  return combosByProduct.value.get(productId) ?? []
}

function comboRemainingStock(combo: ProductMaxOptionDTO): number {
  return Math.max(0, Number(combo.sellable_stock ?? combo.stock) || 0)
}

function productTotalSellableStock(productId: number): number {
  return productCombinations(productId).reduce((sum, c) => sum + comboRemainingStock(c), 0)
}

function productTotalExpiredStock(productId: number): number {
  return productCombinations(productId).reduce(
    (sum, c) => sum + Math.max(0, Number(c.expired_stock) || 0),
    0,
  )
}

function productCardExpiryAlert(
  product: ProductDTO,
): { label: string; badgeClass: string } | null {
  const combos = productCombinations(product.id)
  if (combos.length === 0) return null
  const totalSellable = productTotalSellableStock(product.id)
  const totalExpired = productTotalExpiredStock(product.id)

  if (totalSellable === 0 && totalExpired > 0) {
    return {
      label: t('pos.expiredBlockedBadge', { count: totalExpired }),
      badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    }
  }

  const expiringSoon = combos
    .filter((c) => comboRemainingStock(c) > 0 && c.expiry_status === 'expiring_soon')
    .sort((a, b) => (a.days_until_expiry ?? 999) - (b.days_until_expiry ?? 999))[0]
  if (expiringSoon) {
    return getExpiryBadgeInfo('expiring_soon', expiringSoon.days_until_expiry)
  }

  if (totalExpired > 0 && totalSellable > 0) {
    return {
      label: t('pos.expiredExcludedBadge', { count: totalExpired }),
      badgeClass: 'border-rose-200 bg-rose-50 text-rose-600',
    }
  }
  return null
}

function tierLabel(tier: CustomerTier): string {
  if (tier === 'special') return t('customers.tierSpecial')
  if (tier === 'normal') return t('customers.tierNormal')
  return t('customers.tierWalkIn')
}

function priceSourceLabel(source: PriceSource): string {
  if (source === 'customer_price') return t('pos.sourceCustomerPrice')
  if (source === 'price_list') return t('pos.sourcePriceList')
  if (source === 'manual_override') return t('pos.sourceManualOverride')
  return t('pos.sourceDefault')
}

function priceSourceBadgeClass(source: PriceSource): string {
  if (source === 'customer_price') return 'bg-emerald-50 text-emerald-700'
  if (source === 'price_list') return 'bg-indigo-50 text-indigo-700'
  if (source === 'manual_override') return 'bg-amber-50 text-amber-800'
  return 'bg-slate-100 text-slate-600'
}

function resolveComboPrices(
  combo: ProductMaxOptionDTO,
  tier: CustomerTier,
  itemsPerUnit: number,
): { boxPrice: number; itemPrice: number; priceSource: PriceSource } {
  const apiEntries = resolvedPricesList.value.filter(
    (entry) => entry.product_max_option_id === combo.id,
  )
  if (apiEntries.length > 0) {
    const baseEntry = apiEntries.find((e) => e.conversion_to_base === 1) ?? apiEntries[0]!
    const boxEntry =
      itemsPerUnit > 1
        ? apiEntries.find((e) => e.conversion_to_base === itemsPerUnit) ?? apiEntries.find((e) => e.conversion_to_base > 1)
        : null
    const itemPrice =
      baseEntry.conversion_to_base === 1
        ? Number(baseEntry.selling_price) || 0
        : (Number(baseEntry.selling_price) || 0) / Math.max(1, baseEntry.conversion_to_base)
    const boxPrice = boxEntry
      ? Number(boxEntry.selling_price) || 0
      : itemsPerUnit > 1
        ? itemPrice * itemsPerUnit
        : itemPrice
    const src =
      boxEntry && boxEntry.price_source !== 'product_default'
        ? boxEntry.price_source
        : baseEntry.price_source
    return { boxPrice, itemPrice, priceSource: src }
  }

  const tierEntry = combo.resolved_prices?.[tier]
  if (tierEntry) {
    return {
      boxPrice: Number(tierEntry.box_price) || 0,
      itemPrice: Number(tierEntry.item_price) || 0,
      priceSource: 'product_default',
    }
  }
  const baseItem = Number(combo.total_price) || 0
  return {
    boxPrice: itemsPerUnit > 1 ? baseItem * itemsPerUnit : baseItem,
    itemPrice: baseItem,
    priceSource: 'product_default',
  }
}

function lineTotalFor(line: CartLine): number {
  if (line.manualUnitPrice !== null) {
    return line.qty * line.manualUnitPrice
  }
  if (line.itemsPerUnit > 1) {
    return line.unitQty * line.boxPrice + line.itemQty * line.itemPrice
  }
  return line.qty * line.itemPrice
}

function productCardPriceLabel(product: ProductDTO): string {
  const combos = productCombinations(product.id)
  if (combos.length === 0) {
    const base =
      !product.discount || product.discount <= 0
        ? product.price
        : Math.max(0, product.price * (1 - product.discount / 100))
    return formatCurrency(base)
  }
  const unitType = findUnitTypeById(product.unittype_id)
  const perUnit = unitType && unitType.item > 1 ? Math.floor(unitType.item) : 1
  const resolvedList = combos.map((c) => resolveComboPrices(c, selectedTier.value, perUnit))
  const mainPrices = resolvedList.map((p) => (perUnit > 1 ? p.boxPrice : p.itemPrice))
  const min = Math.min(...mainPrices)
  const max = Math.max(...mainPrices)
  const label = min === max ? formatCurrency(min) : `${formatCurrency(min)} – ${formatCurrency(max)}`
  if (perUnit > 1 && unitType) {
    const itemPrices = resolvedList.map((p) => p.itemPrice)
    const minItem = Math.min(...itemPrices)
    const maxItem = Math.max(...itemPrices)
    const itemLabel =
      minItem === maxItem ? formatCurrency(minItem) : `${formatCurrency(minItem)}–${formatCurrency(maxItem)}`
    return `${label}/${unitType.name} · ${itemLabel}/${unitType.item_name || t('expiry.pieceFallback')}`
  }
  return label
}

const filteredProducts = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return products.value.filter((product) => {
    if (!product.on_sell) return false

    const matchesCategory =
      selectedCategory.value === 'all' || product.category_id === selectedCategory.value

    const combos = productCombinations(product.id)
    const hasStock = combos.some((c) => comboRemainingStock(c) > 0)
    const matchesStock = !inStockOnly.value || hasStock

    const matchesQuery =
      !query ||
      product.name.toLowerCase().includes(query) ||
      (product.barcode ?? '').toLowerCase().includes(query) ||
      product.category_name.toLowerCase().includes(query) ||
      combos.some(
        (c) =>
          c.label.toLowerCase().includes(query) ||
          (c.sku ?? '').toLowerCase().includes(query),
      )

    return matchesCategory && matchesStock && matchesQuery
  })
})

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

// Cart & Customer Tier State
const isCartOpen = useState<boolean>('sell_cart_open', () => false)
const sellCartCount = useState<number>('sell_cart_count', () => 0)
const cartItems = ref<CartLine[]>([])
const selectedCustomerId = ref<number | null>(null)
const selectedPriceListId = ref<number | null>(null)
const selectedTier = ref<CustomerTier>('walk_in')
const customerName = ref('')
const confirmBelowCostSale = ref(false)
const tierOptions = computed<Array<{ value: CustomerTier; label: string }>>(() => [
  { value: 'walk_in', label: t('customers.tierWalkIn') },
  { value: 'normal', label: t('customers.tierNormal') },
  { value: 'special', label: t('customers.tierSpecial') },
])

function legacyTierFromPriceList(pl: PriceListDTO): CustomerTier {
  if (pl.customer_group === 'vip') return 'special'
  if (pl.customer_group === 'wholesale') return 'normal'
  return 'walk_in'
}

function syncCartLinesFromResolvedPrices() {
  for (const line of cartItems.value) {
    const combo = maxOptions.value.find((c) => c.id === line.maxOptionId)
    if (!combo) continue
    const resolved = resolveComboPrices(combo, selectedTier.value, line.itemsPerUnit)
    line.boxPrice = resolved.boxPrice
    line.itemPrice = resolved.itemPrice
    line.priceSource = resolved.priceSource
    line.unitPrice = line.qty > 0 ? lineTotalFor(line) / line.qty : resolved.itemPrice
    line.fifoCostPerItem = Number(combo.fifo_cost_per_item) || 0
  }
}

async function onQuickPriceListSelect(pl: PriceListDTO) {
  selectedPriceListId.value = pl.id
  selectedTier.value = legacyTierFromPriceList(pl)
  selectedCustomerId.value = null
  await refreshResolvedCatalogPrices()
  syncCartLinesFromResolvedPrices()
}

async function onPriceListDropdownChange() {
  const pl = priceLists.value.find((p) => p.id === selectedPriceListId.value)
  if (pl) {
    selectedTier.value = legacyTierFromPriceList(pl)
  }
  await refreshResolvedCatalogPrices()
  syncCartLinesFromResolvedPrices()
}

async function onQuickTierSelect(tier: CustomerTier) {
  selectedTier.value = tier
  selectedCustomerId.value = null
  await refreshResolvedCatalogPrices()
  syncCartLinesFromResolvedPrices()
}

async function onCustomerSelectChange() {
  if (selectedCustomerId.value === null) {
    selectedTier.value = 'walk_in'
    selectedPriceListId.value =
      activePriceLists.value.find((pl) => pl.is_default)?.id ??
      activePriceLists.value[0]?.id ??
      null
    customerName.value = ''
    allowNegativeStock.value = false
  } else {
    const cust = activeCustomers.value.find((c) => c.id === selectedCustomerId.value)
    if (cust) {
      selectedTier.value = cust.tier
      selectedPriceListId.value = cust.price_list_id ?? selectedPriceListId.value
      customerName.value = cust.name
    }
  }
  await refreshResolvedCatalogPrices()
  syncCartLinesFromResolvedPrices()
}

watch(selectedTier, () => {
  syncCartLinesFromResolvedPrices()
})
type PaymentMethodValue = 'Cash' | 'Card' | 'QR / Bank'
const paymentMethods = computed<Array<{ value: PaymentMethodValue; label: string }>>(() => [
  { value: 'Cash', label: t('pos.payCash') },
  { value: 'Card', label: t('pos.payCard') },
  { value: 'QR / Bank', label: t('pos.payQrBank') },
])
const paymentMethod = ref<PaymentMethodValue>('Cash')
const orderDiscount = ref(0)

function cartQtyForCombo(comboId?: number): number {
  if (!comboId) return 0
  return cartItems.value.find((line) => line.maxOptionId === comboId)?.qty ?? 0
}

function cartQtyForProduct(productId: number): number {
  return cartItems.value
    .filter((line) => line.productId === productId)
    .reduce((sum, line) => sum + line.qty, 0)
}

// Product Detail & Option Selection Modal State
interface ModalOptionItem {
  name: string
  image: string
  price: number
}
interface ModalOptionGroup {
  key: string
  name: string
  items: ModalOptionItem[]
}

const isProductModalOpen = ref(false)
const activeModalProduct = ref<ProductDTO | null>(null)
const modalSelectedOptions = reactive<Record<string, string>>({})
const modalQty = ref(1)
const modalUnitQty = ref(0)
const modalItemQty = ref(1)

const modalOptionGroups = computed<ModalOptionGroup[]>(() => {
  const product = activeModalProduct.value
  if (!product) return []

  if (product.option && product.option.length > 0) {
    return product.option
      .filter((opt) => (opt.product_items?.length ?? 0) > 0)
      .map((opt) => ({
        key: opt.name.trim().toLowerCase(),
        name: opt.name,
        items: opt.product_items.map((item) => ({
          name: item.name,
          image: item.image || '',
          price: Number(item.price) || 0,
        })),
      }))
  }

  const combos = productCombinations(product.id)
  const groupMap = new Map<string, { name: string; items: Map<string, ModalOptionItem> }>()
  for (const combo of combos) {
    for (const sel of combo.selected_options) {
      const key = sel.option_name.trim().toLowerCase()
      let entry = groupMap.get(key)
      if (!entry) {
        entry = { name: sel.option_name, items: new Map() }
        groupMap.set(key, entry)
      }
      const valKey = sel.variant_name.trim().toLowerCase()
      if (!entry.items.has(valKey)) {
        entry.items.set(valKey, {
          name: sel.variant_name,
          image: '',
          price: Number(sel.price) || 0,
        })
      }
    }
  }
  return [...groupMap.entries()].map(([key, group]) => ({
    key,
    name: group.name,
    items: [...group.items.values()],
  }))
})

function comboMatchesSelection(
  combo: ProductMaxOptionDTO,
  selection: Record<string, string>,
): boolean {
  const groups = modalOptionGroups.value
  if (groups.length === 0) {
    return combo.selected_options.length === 0
  }
  return groups.every((group) => {
    const picked = selection[group.key]
    if (!picked) return false
    return combo.selected_options.some(
      (sel) =>
        sel.option_name.trim().toLowerCase() === group.key &&
        sel.variant_name.trim().toLowerCase() === picked.trim().toLowerCase(),
    )
  })
}

const modalSelectedCombo = computed<ProductMaxOptionDTO | null>(() => {
  const product = activeModalProduct.value
  if (!product) return null
  const combos = productCombinations(product.id)
  if (combos.length === 0) return null
  if (modalOptionGroups.value.length === 0) {
    return combos.find((c) => comboRemainingStock(c) > 0) ?? combos[0] ?? null
  }
  return combos.find((combo) => comboMatchesSelection(combo, modalSelectedOptions)) ?? null
})

const modalDisplayImage = computed(() => {
  const product = activeModalProduct.value
  if (!product) return ''
  for (const group of modalOptionGroups.value) {
    const picked = modalSelectedOptions[group.key]
    if (!picked) continue
    const matchedItem = group.items.find(
      (i) => i.name.trim().toLowerCase() === picked.trim().toLowerCase(),
    )
    if (matchedItem?.image) return matchedItem.image
  }
  return product.image
})

const modalUnitType = computed(() =>
  activeModalProduct.value ? findUnitTypeById(activeModalProduct.value.unittype_id) : null,
)
const modalItemsPerUnit = computed(() => {
  const raw = Number(modalUnitType.value?.item ?? 1)
  return raw > 1 ? Math.floor(raw) : 1
})
const modalUnitName = computed(() =>
  modalItemsPerUnit.value > 1 ? modalUnitType.value?.name ?? t('expiry.boxFallback') : null,
)
const modalItemUnitName = computed(
  () => modalUnitType.value?.item_name || t('expiry.pieceFallback'),
)

const modalResolvedPrices = computed(() => {
  if (modalSelectedCombo.value) {
    return resolveComboPrices(
      modalSelectedCombo.value,
      selectedTier.value,
      modalItemsPerUnit.value,
    )
  }
  const product = activeModalProduct.value
  if (!product) return { boxPrice: 0, itemPrice: 0 }
  const base =
    !product.discount || product.discount <= 0
      ? product.price
      : Math.max(0, product.price * (1 - product.discount / 100))
  return {
    boxPrice: modalItemsPerUnit.value > 1 ? base * modalItemsPerUnit.value : base,
    itemPrice: base,
  }
})
const modalBoxPrice = computed(() => modalResolvedPrices.value.boxPrice)
const modalItemPrice = computed(() => modalResolvedPrices.value.itemPrice)
const modalLinePreviewTotal = computed(() => {
  if (modalMaxAddableQty.value <= 0) return 0
  if (modalItemsPerUnit.value > 1) {
    return modalUnitQty.value * modalBoxPrice.value + modalItemQty.value * modalItemPrice.value
  }
  return modalQty.value * modalItemPrice.value
})

const modalComboSellableStock = computed(() =>
  modalSelectedCombo.value ? comboRemainingStock(modalSelectedCombo.value) : 0,
)

const modalMaxAddableQty = computed(() => {
  if (!modalSelectedCombo.value) return 0
  return Math.max(0, modalComboSellableStock.value - cartQtyForCombo(modalSelectedCombo.value.id))
})

const canAddModalToCart = computed(
  () => Boolean(modalSelectedCombo.value) && modalMaxAddableQty.value > 0 && modalQty.value > 0,
)

const modalAddButtonLabel = computed(() => {
  const combo = modalSelectedCombo.value
  if (!combo) return t('pos.unavailable')
  if (modalComboSellableStock.value <= 0) {
    return (combo.expired_stock ?? 0) > 0 ? t('expiry.expired') : t('stockIn.outOfStockBadge')
  }
  if (modalMaxAddableQty.value <= 0) return t('pos.maxInCart')
  return t('pos.addToCartPrice', { price: formatCurrency(modalLinePreviewTotal.value) })
})

function setModalQty(nextQty: number) {
  const max = modalMaxAddableQty.value
  if (max <= 0) {
    modalQty.value = 0
    modalUnitQty.value = 0
    modalItemQty.value = 0
    return
  }
  const clamped = Math.min(Math.max(1, Math.floor(nextQty)), max)
  modalQty.value = clamped
  if (modalItemsPerUnit.value > 1) {
    const split = splitBaseUnits(clamped, modalItemsPerUnit.value)
    modalUnitQty.value = split.units
    modalItemQty.value = split.items
  } else {
    modalUnitQty.value = 0
    modalItemQty.value = clamped
  }
}

function onModalTotalQtyInput(event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  setModalQty(Number.isFinite(parsed) && parsed > 0 ? parsed : 1)
}

function onModalUnitOrItemInput(kind: 'unit' | 'item', event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Math.max(0, Math.floor(Number(input.value) || 0))
  const nextUnits = kind === 'unit' ? parsed : modalUnitQty.value
  const nextItems = kind === 'item' ? parsed : modalItemQty.value
  const totalBase = toBaseUnits(nextUnits, nextItems, modalItemsPerUnit.value)
  if (totalBase <= 0) {
    setModalQty(1)
    return
  }
  const clamped = Math.min(totalBase, Math.max(1, modalMaxAddableQty.value))
  modalQty.value = clamped
  modalUnitQty.value =
    kind === 'unit' && totalBase <= modalMaxAddableQty.value
      ? nextUnits
      : Math.floor(clamped / modalItemsPerUnit.value)
  modalItemQty.value =
    kind === 'item' && totalBase <= modalMaxAddableQty.value
      ? nextItems
      : clamped % modalItemsPerUnit.value
}

function isOptionSelected(groupKey: string, valueName: string): boolean {
  const current = modalSelectedOptions[groupKey]
  return Boolean(current && current.trim().toLowerCase() === valueName.trim().toLowerCase())
}

function combosMatchingOptionValue(groupKey: string, valueName: string): ProductMaxOptionDTO[] {
  const product = activeModalProduct.value
  if (!product) return []
  const target = valueName.trim().toLowerCase()
  return productCombinations(product.id).filter((combo) =>
    combo.selected_options.some(
      (sel) =>
        sel.option_name.trim().toLowerCase() === groupKey &&
        sel.variant_name.trim().toLowerCase() === target,
    ),
  )
}

function isOptionValueAvailable(groupKey: string, valueName: string): boolean {
  const product = activeModalProduct.value
  if (!product) return false
  if (productCombinations(product.id).length === 0) return true
  return combosMatchingOptionValue(groupKey, valueName).length > 0
}

function isOptionValueInStock(groupKey: string, valueName: string): boolean {
  return combosMatchingOptionValue(groupKey, valueName).some(
    (combo) => comboRemainingStock(combo) > 0,
  )
}

function applyComboToModalSelection(combo: ProductMaxOptionDTO) {
  for (const sel of combo.selected_options) {
    modalSelectedOptions[sel.option_name.trim().toLowerCase()] = sel.variant_name
  }
}

function selectModalOption(groupKey: string, valueName: string) {
  const product = activeModalProduct.value
  if (!product) return
  const candidateSelection: Record<string, string> = {
    ...modalSelectedOptions,
    [groupKey]: valueName,
  }
  const combos = productCombinations(product.id)
  const exactMatch = combos.find((combo) => comboMatchesSelection(combo, candidateSelection))
  if (exactMatch) {
    modalSelectedOptions[groupKey] = valueName
  } else {
    const matching = combosMatchingOptionValue(groupKey, valueName)
    const fallbackCombo = matching.find((c) => comboRemainingStock(c) > 0) ?? matching[0]
    if (fallbackCombo) {
      applyComboToModalSelection(fallbackCombo)
    } else {
      modalSelectedOptions[groupKey] = valueName
    }
  }
  setModalQty(1)
}

function openProductModal(product: ProductDTO) {
  activeModalProduct.value = product
  for (const key of Object.keys(modalSelectedOptions)) {
    delete modalSelectedOptions[key]
  }
  const combos = productCombinations(product.id)
  const preferredCombo = combos.find((c) => comboRemainingStock(c) > 0) ?? combos[0] ?? null
  if (preferredCombo && preferredCombo.selected_options.length > 0) {
    applyComboToModalSelection(preferredCombo)
  } else if (product.option && product.option.length > 0) {
    for (const opt of product.option) {
      const first = opt.product_items?.[0]
      if (first) {
        modalSelectedOptions[opt.name.trim().toLowerCase()] = first.name
      }
    }
  }
  isProductModalOpen.value = true
  setModalQty(1)
}

function closeProductModal() {
  isProductModalOpen.value = false
  activeModalProduct.value = null
}

function syncLineBreakdown(line: CartLine, totalBaseQty: number) {
  const clamped = Math.min(Math.max(1, Math.floor(totalBaseQty)), line.maxStock)
  line.qty = clamped
  if (line.itemsPerUnit > 1) {
    const split = splitBaseUnits(clamped, line.itemsPerUnit)
    line.unitQty = split.units
    line.itemQty = split.items
  } else {
    line.unitQty = 0
    line.itemQty = clamped
  }
}

function addComboToCart(
  product: ProductDTO,
  combo: ProductMaxOptionDTO,
  qtyToAdd: number,
  displayImage?: string,
): { ok: true } | { ok: false; reason: string } {
  const available = comboRemainingStock(combo)
  if (available <= 0) {
    return {
      ok: false,
      reason:
        (combo.expired_stock ?? 0) > 0
          ? t('pos.errStockExpired', { name: product.name })
          : t('pos.errOutOfStock', { name: product.name }),
    }
  }

  const alreadyInCart = cartQtyForCombo(combo.id)
  if (alreadyInCart + qtyToAdd > available) {
    return {
      ok: false,
      reason: t('pos.errMaxReached', {
        name: product.name,
        max: available,
        inCart: alreadyInCart,
      }),
    }
  }

  const unitType = findUnitTypeById(product.unittype_id)
  const itemsPerUnit = unitType && unitType.item > 1 ? Math.floor(unitType.item) : 1
  const unitName = itemsPerUnit > 1 ? unitType?.name ?? t('expiry.boxFallback') : null
  const itemUnitName = unitType?.item_name || t('expiry.pieceFallback')
  const { boxPrice, itemPrice, priceSource } = resolveComboPrices(combo, selectedTier.value, itemsPerUnit)
  const fifoCostPerItem = Number(combo.fifo_cost_per_item) || 0

  const existing = cartItems.value.find((line) => line.maxOptionId === combo.id)
  if (existing) {
    existing.maxStock = available
    existing.itemsPerUnit = itemsPerUnit
    existing.unitName = unitName
    existing.itemUnitName = itemUnitName
    existing.boxPrice = boxPrice
    existing.itemPrice = itemPrice
    existing.priceSource = priceSource
    existing.fifoCostPerItem = fifoCostPerItem
    syncLineBreakdown(existing, existing.qty + qtyToAdd)
    existing.unitPrice = existing.qty > 0 ? lineTotalFor(existing) / existing.qty : itemPrice
    return { ok: true }
  }

  const line: CartLine = {
    maxOptionId: combo.id,
    productId: product.id,
    productName: product.name,
    productImage: displayImage || product.image,
    optionLabel: combo.label || t('products.defaultLabel'),
    sku: combo.sku,
    boxPrice,
    itemPrice,
    unitPrice: itemPrice,
    manualUnitPrice: null,
    overrideReason: '',
    priceSource,
    fifoCostPerItem,
    maxStock: available,
    unitName,
    itemUnitName,
    itemsPerUnit,
    unitQty: 0,
    itemQty: qtyToAdd,
    qty: qtyToAdd,
  }
  syncLineBreakdown(line, qtyToAdd)
  line.unitPrice = line.qty > 0 ? lineTotalFor(line) / line.qty : itemPrice
  cartItems.value.push(line)
  return { ok: true }
}

function confirmAddFromModal() {
  const product = activeModalProduct.value
  const combo = modalSelectedCombo.value
  if (!product || !combo) return
  const addQty = Math.min(modalQty.value, modalMaxAddableQty.value)
  if (addQty <= 0) return

  const result = addComboToCart(product, combo, addQty, modalDisplayImage.value)
  if (result.ok) {
    closeProductModal()
  }
}

// Barcode Scanner State & Handlers
interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>
}
type BarcodeDetectorConstructor = new (options?: {
  formats?: string[]
}) => BarcodeDetectorLike

const isScannerOpen = ref(false)
const manualBarcode = ref('')
const scannerError = ref('')
const scannerSuccess = ref('')
const autoAddOnScan = ref(true)
const barcodeInputRef = ref<HTMLInputElement | null>(null)
const scannerVideoRef = ref<HTMLVideoElement | null>(null)
const isCameraActive = ref(false)
const cameraNotice = ref('')
let cameraStream: MediaStream | null = null
let scanFrameId: number | null = null
let lastScannedText = ''
let lastScannedAt = 0

function focusBarcodeInput() {
  nextTick(() => {
    barcodeInputRef.value?.focus()
    barcodeInputRef.value?.select()
  })
}

function openScannerModal() {
  scannerError.value = ''
  scannerSuccess.value = ''
  cameraNotice.value = ''
  manualBarcode.value = ''
  isScannerOpen.value = true
  focusBarcodeInput()
}

function stopCameraScan() {
  if (scanFrameId !== null) {
    cancelAnimationFrame(scanFrameId)
    scanFrameId = null
  }
  if (cameraStream) {
    for (const track of cameraStream.getTracks()) {
      track.stop()
    }
    cameraStream = null
  }
  if (scannerVideoRef.value) {
    scannerVideoRef.value.srcObject = null
  }
  isCameraActive.value = false
}

function closeScannerModal() {
  stopCameraScan()
  isScannerOpen.value = false
}

onBeforeUnmount(stopCameraScan)

async function startCameraScan() {
  scannerError.value = ''
  cameraNotice.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraNotice.value = t('pos.cameraUnavailable')
    return
  }

  const BarcodeDetectorCtor = (
    window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
  ).BarcodeDetector

  if (!BarcodeDetectorCtor) {
    cameraNotice.value = t('pos.detectorUnsupported')
    return
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
    isCameraActive.value = true
    await nextTick()
    if (!scannerVideoRef.value) {
      stopCameraScan()
      return
    }
    scannerVideoRef.value.srcObject = cameraStream
    await scannerVideoRef.value.play()

    const detector = new BarcodeDetectorCtor({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
    })

    const scanLoop = async () => {
      if (!isCameraActive.value || !scannerVideoRef.value) return
      try {
        if (scannerVideoRef.value.readyState >= 2) {
          const detected = await detector.detect(scannerVideoRef.value)
          const raw = detected.find((item) => item.rawValue)?.rawValue?.trim()
          if (raw) {
            const now = Date.now()
            if (raw !== lastScannedText || now - lastScannedAt > 1500) {
              lastScannedText = raw
              lastScannedAt = now
              processScannedBarcode(raw, true)
            }
          }
        }
      } catch {
        // Ignore transient video frame read errors
      }
      if (isCameraActive.value) {
        scanFrameId = requestAnimationFrame(scanLoop)
      }
    }

    scanFrameId = requestAnimationFrame(scanLoop)
  } catch {
    stopCameraScan()
    cameraNotice.value = t('pos.cameraStartFailed')
  }
}

function processScannedBarcode(rawCode: string, fromCamera = false): boolean {
  const code = rawCode.trim()
  if (!code) return false
  const normalized = code.toLowerCase()
  scannerError.value = ''
  scannerSuccess.value = ''

  // 1. Match product barcode
  const matchedProduct = products.value.find(
    (p) => p.on_sell && (p.barcode ?? '').trim().toLowerCase() === normalized,
  )

  if (matchedProduct) {
    const combos = productCombinations(matchedProduct.id)
    const hasMultipleChoices =
      (matchedProduct.option?.length ?? 0) > 0 || combos.length > 1

    if (!hasMultipleChoices && combos.length === 1 && autoAddOnScan.value) {
      const result = addComboToCart(matchedProduct, combos[0]!, 1)
      if (!result.ok) {
        scannerError.value = result.reason
        if (!fromCamera) focusBarcodeInput()
        return false
      }
      scannerSuccess.value = t('pos.scanAddedProduct', { name: matchedProduct.name })
      manualBarcode.value = ''
      if (!fromCamera) focusBarcodeInput()
      return true
    }

    closeScannerModal()
    openProductModal(matchedProduct)
    return true
  }

  // 2. Fallback: match max option SKU
  const matchedSkuCombo = maxOptions.value.find(
    (opt) => (opt.sku ?? '').trim().toLowerCase() === normalized,
  )
  if (matchedSkuCombo) {
    const parentProduct = products.value.find(
      (p) => p.id === matchedSkuCombo.product_id && p.on_sell,
    )
    if (parentProduct) {
      if (autoAddOnScan.value) {
        const result = addComboToCart(parentProduct, matchedSkuCombo, 1)
        if (!result.ok) {
          scannerError.value = result.reason
          if (!fromCamera) focusBarcodeInput()
          return false
        }
        scannerSuccess.value = t('pos.scanAddedCombo', {
          name: parentProduct.name,
          label: matchedSkuCombo.label,
        })
        manualBarcode.value = ''
        if (!fromCamera) focusBarcodeInput()
        return true
      }

      closeScannerModal()
      openProductModal(parentProduct)
      return true
    }
  }

  scannerError.value = t('pos.scanNotFound', { code })
  if (!fromCamera) focusBarcodeInput()
  return false
}

function submitManualBarcode() {
  if (!manualBarcode.value) return
  processScannedBarcode(manualBarcode.value, false)
}

function onSearchEnter() {
  const query = searchQuery.value.trim()
  if (!query) return
  const normalized = query.toLowerCase()
  const exactProduct = products.value.find(
    (p) => p.on_sell && (p.barcode ?? '').trim().toLowerCase() === normalized,
  )
  if (exactProduct) {
    searchQuery.value = ''
    openProductModal(exactProduct)
    return
  }
  const exactSku = maxOptions.value.find(
    (opt) => (opt.sku ?? '').trim().toLowerCase() === normalized,
  )
  if (exactSku) {
    const parent = products.value.find((p) => p.id === exactSku.product_id && p.on_sell)
    if (parent) {
      searchQuery.value = ''
      openProductModal(parent)
    }
  }
}

function updateCartQty(maxOptionId: number, nextQty: number) {
  const line = cartItems.value.find((item) => item.maxOptionId === maxOptionId)
  if (!line) return
  if (nextQty <= 0) {
    removeCartItem(maxOptionId)
    return
  }
  syncLineBreakdown(line, nextQty)
}

function onUnitOrItemInput(maxOptionId: number, kind: 'unit' | 'item', event: Event) {
  const line = cartItems.value.find((item) => item.maxOptionId === maxOptionId)
  if (!line) return
  const input = event.target as HTMLInputElement
  const parsed = Math.max(0, Math.floor(Number(input.value) || 0))
  const nextUnits = kind === 'unit' ? parsed : line.unitQty
  const nextItems = kind === 'item' ? parsed : line.itemQty
  const totalBase = toBaseUnits(nextUnits, nextItems, line.itemsPerUnit)
  if (totalBase <= 0) {
    updateCartQty(maxOptionId, 1)
    return
  }
  const clamped = Math.min(totalBase, line.maxStock)
  line.qty = clamped
  line.unitQty = kind === 'unit' && totalBase <= line.maxStock ? nextUnits : Math.floor(clamped / line.itemsPerUnit)
  line.itemQty = kind === 'item' && totalBase <= line.maxStock ? nextItems : clamped % line.itemsPerUnit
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

function onQtyInput(maxOptionId: number, event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    updateCartQty(maxOptionId, 1)
    return
  }
  updateCartQty(maxOptionId, parsed)
}

function onCartManualPriceInput(maxOptionId: number, event: Event) {
  const line = cartItems.value.find((item) => item.maxOptionId === maxOptionId)
  if (!line) return
  const raw = (event.target as HTMLInputElement).value.trim()
  if (raw === '') {
    line.manualUnitPrice = null
    line.overrideReason = ''
    line.unitPrice = line.qty > 0 ? lineTotalFor(line) / line.qty : line.itemPrice
    return
  }
  const num = Number(raw)
  if (Number.isFinite(num) && num >= 0) {
    line.manualUnitPrice = num
    line.unitPrice = num
  }
}

function removeCartItem(maxOptionId: number) {
  cartItems.value = cartItems.value.filter((item) => item.maxOptionId !== maxOptionId)
}

function clearCart() {
  cartItems.value = []
  orderDiscount.value = 0
}

const totalCartItems = computed(() => cartItems.value.length)

watch(
  totalCartItems,
  (count) => {
    sellCartCount.value = count
  },
  { immediate: true },
)

const cartSubtotal = computed(() =>
  cartItems.value.reduce((sum, item) => sum + lineTotalFor(item), 0),
)

const normalizedOrderDiscount = computed(() => {
  const raw = Number(orderDiscount.value)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.min(raw, cartSubtotal.value)
})

const cartGrandTotal = computed(() =>
  Math.max(0, cartSubtotal.value - normalizedOrderDiscount.value),
)

const cartEstimatedCost = computed(() =>
  cartItems.value.reduce((sum, item) => sum + item.fifoCostPerItem * item.qty, 0),
)

const cartEstimatedProfit = computed(() => cartGrandTotal.value - cartEstimatedCost.value)

const hasCartBelowCost = computed(() => {
  if (cartItems.value.some((item) => item.fifoCostPerItem > 0 && lineTotalFor(item) < item.fifoCostPerItem * item.qty)) {
    return true
  }
  return cartEstimatedCost.value > 0 && cartGrandTotal.value < cartEstimatedCost.value
})

watch(hasCartBelowCost, (val) => {
  if (!val) confirmBelowCostSale.value = false
})

// Order Checkout & Receipt State
const isSubmittingOrder = ref(false)
const cancellingOrderId = ref<number | null>(null)
const checkoutError = ref('')
const activeReceipt = ref<OrderDTO | null>(null)
const isHistoryOpen = ref(false)

function formatOrderTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString(locale.value === 'en' ? 'en-US' : 'km-KH', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function completeSale() {
  if (cartItems.value.length === 0 || isSubmittingOrder.value) return

  checkoutError.value = ''
  isSubmittingOrder.value = true
  try {
    const created = await createOrder({
      customer_id: selectedCustomerId.value,
      customer_name: customerName.value || t('pos.walkInCustomer'),
      customer_tier: selectedTier.value,
      price_list_id: selectedPriceListId.value,
      payment_method: paymentMethod.value,
      discount: normalizedOrderDiscount.value,
      allow_below_cost: !hasCartBelowCost.value || confirmBelowCostSale.value,
      allow_negative_stock: allowNegativeStock.value,
      note: null,
      items: cartItems.value.map((line) => ({
        product_max_option_id: line.maxOptionId,
        unit_qty: line.unitQty,
        item_qty: line.itemQty,
        qty: line.qty,
        manual_unit_price: line.manualUnitPrice,
        override_reason: line.manualUnitPrice !== null && line.overrideReason ? line.overrideReason : null,
      })),
    })

    await Promise.all([fetchMaxOptions(), fetchProducts(), fetchCustomers()])
    clearCart()
    selectedCustomerId.value = null
    customerName.value = ''
    confirmBelowCostSale.value = false
    allowNegativeStock.value = false
    isCartOpen.value = false
    activeReceipt.value = created
  } catch (err: unknown) {
    checkoutError.value = extractApiError(err, t('pos.checkoutFailed'))
    await fetchMaxOptions().catch(() => {})
  } finally {
    isSubmittingOrder.value = false
  }
}

async function handleCancelOrder(orderId: number) {
  if (cancellingOrderId.value !== null) return
  cancellingOrderId.value = orderId
  pageError.value = ''
  try {
    const updated = await cancelOrder(orderId)
    await Promise.all([fetchMaxOptions(), fetchProducts()])
    if (activeReceipt.value?.id === orderId) {
      activeReceipt.value = updated
    }
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('pos.cancelFailed'))
  } finally {
    cancellingOrderId.value = null
  }
}

function viewReceipt(order: OrderDTO) {
  isHistoryOpen.value = false
  activeReceipt.value = order
}
</script>
