<template>
  <div class="space-y-5">
    <!-- Header -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">Sell / POS</h1>
        <p class="mt-1 text-sm text-slate-500">
          Pick product option combinations from the catalog cards and complete orders in the cart.
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          v-if="orders.length > 0"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          @click="isHistoryOpen = true"
        >
          <ReceiptText class="h-4 w-4 text-indigo-600" />
          <span>Recent Sales ({{ orders.length }})</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isPageLoading"
          @click="loadCatalog"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isPageLoading }" />
          <span>Refresh</span>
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
        Dismiss
      </button>
    </div>

    <!-- Full-Screen Product Cards Catalog (never resizes when cart opens/closes) -->
    <section class="w-full space-y-4">
        <!-- Search & Filters -->
        <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="relative flex-1">
              <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                v-model.trim="searchQuery"
                type="search"
                placeholder="Search products, SKU, or option..."
                aria-label="Search products to sell"
                class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div class="flex items-center gap-2">
              <label class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                <input
                  v-model="inStockOnly"
                  type="checkbox"
                  class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                >
                <span>In Stock Only</span>
              </label>

              <span class="text-xs font-medium text-slate-500 whitespace-nowrap">
                {{ filteredProducts.length }} product{{ filteredProducts.length === 1 ? '' : 's' }}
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
              All Categories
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
          Loading products...
        </div>

        <div
          v-else-if="filteredProducts.length === 0"
          class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs"
        >
          <Package class="mx-auto h-9 w-9 text-slate-300" />
          <p class="mt-3 text-sm font-semibold text-slate-700">No matching products found</p>
          <p class="mt-1 text-xs text-slate-400">
            Try clearing filters or make sure products are On Sell and stocked in Stock In.
          </p>
        </div>

        <!-- Product Card Grid -->
        <div v-else class="grid grid-cols-3 gap-2.5 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          <article
            v-for="product in filteredProducts"
            :key="product.id"
            class="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition hover:border-indigo-200 hover:shadow-md"
          >
            <!-- Product Image Header -->
            <div class="relative aspect-square w-full overflow-hidden bg-slate-100">
              <img
                v-if="product.image && !brokenImages[product.id]"
                :src="product.image"
                :alt="product.name"
                class="h-full w-full object-cover transition duration-300 hover:scale-105"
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
                  activeCardRemainingStock(product) > 0
                    ? 'bg-emerald-500/90 text-white'
                    : 'bg-slate-900/75 text-slate-100'
                "
              >
                {{
                  activeCardRemainingStock(product) > 0
                    ? `${activeCardRemainingStock(product)} left`
                    : 'Out'
                }}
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

                <!-- Option Combinations Selector -->
                <div v-if="productCombinations(product.id).length > 0" class="space-y-1">
                  <div class="flex flex-wrap gap-1">
                    <button
                      v-for="combo in productCombinations(product.id)"
                      :key="combo.id"
                      type="button"
                      class="rounded border px-1.5 py-0.5 text-left text-[10px] font-medium leading-tight transition"
                      :class="
                        selectedComboForProduct(product)?.id === combo.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20'
                          : comboRemainingStock(combo) > 0
                            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            : 'border-slate-200 bg-slate-50/50 text-slate-400 line-through'
                      "
                      @click="selectCombo(product.id, combo.id)"
                    >
                      <span>{{ comboShortLabel(combo) }}</span>
                      <span class="ml-0.5 text-[9px] opacity-75 tabular-nums">({{ comboRemainingStock(combo) }})</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Price + Add to Cart -->
              <div class="flex flex-col gap-1.5 border-t border-slate-100 pt-2">
                <div class="flex items-baseline justify-between gap-1">
                  <p class="text-xs font-bold text-slate-900 tabular-nums">
                    {{ formatCurrency(activeCardPrice(product)) }}
                  </p>
                  <p
                    v-if="selectedComboForProduct(product)?.sku"
                    class="truncate font-mono text-[9px] text-slate-400"
                  >
                    {{ selectedComboForProduct(product)?.sku }}
                  </p>
                </div>

                <button
                  type="button"
                  class="inline-flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                  :class="
                    canAddCardToCart(product)
                      ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                      : 'cursor-not-allowed bg-slate-100 text-slate-400'
                  "
                  :disabled="!canAddCardToCart(product)"
                  @click="addSelectedToCart(product)"
                >
                  <ShoppingCart class="h-3.5 w-3.5" />
                  <span>
                    {{
                      cartQtyForCombo(selectedComboForProduct(product)?.id) > 0
                        ? `Add (${cartQtyForCombo(selectedComboForProduct(product)?.id)})`
                        : 'Add'
                    }}
                  </span>
                </button>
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
      aria-label="Order cart drawer"
    >
      <div class="flex h-full flex-col overflow-hidden bg-white">
        <!-- Cart Header -->
        <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <ShoppingCart class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-sm font-bold text-slate-900">Order Cart</h2>
              <p class="text-xs text-slate-500 tabular-nums">
                {{ totalCartItems }} item{{ totalCartItems === 1 ? '' : 's' }} selected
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
              Clear
            </button>
            <button
              type="button"
              class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              title="Close cart"
              aria-label="Close cart"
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
              <p class="mt-3 text-sm font-semibold text-slate-700">Cart is empty</p>
              <p class="mt-1 max-w-xs text-xs text-slate-400">
                Click <span class="font-semibold text-slate-600">Add</span> on any product card to add items to this sale.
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
                    title="Remove item"
                    aria-label="Remove cart item"
                    @click="removeCartItem(line.maxOptionId)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>

                <div class="mt-2.5 space-y-2">
                  <!-- Box + Item inputs when product has container unit (itemsPerUnit > 1) -->
                  <div v-if="line.itemsPerUnit > 1" class="flex flex-wrap items-center gap-2">
                    <label class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                      <span class="font-semibold capitalize">{{ line.unitName || 'box' }}</span>
                      <input
                        :value="line.unitQty"
                        type="number"
                        min="0"
                        :max="Math.floor(line.maxStock / line.itemsPerUnit)"
                        :aria-label="`${line.unitName || 'box'} quantity`"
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
                        :aria-label="`${line.itemUnitName} quantity`"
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
                      +1 {{ line.unitName || 'box' }}
                    </button>
                  </div>

                  <div class="flex items-center justify-between gap-2">
                    <!-- Simple Item Qty Stepper -->
                    <div class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                      <button
                        type="button"
                        class="flex h-7 w-7 items-center justify-center text-slate-600 transition hover:bg-slate-100"
                        aria-label="Decrease quantity"
                        @click="updateCartQty(line.maxOptionId, line.qty - 1)"
                      >
                        <Minus class="h-3 w-3" />
                      </button>
                      <input
                        :value="line.qty"
                        type="number"
                        min="1"
                        :max="line.maxStock"
                        aria-label="Quantity"
                        class="w-11 bg-transparent text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                        @change="onQtyInput(line.maxOptionId, $event)"
                      >
                      <button
                        type="button"
                        class="flex h-7 w-7 items-center justify-center text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                        :disabled="line.qty >= line.maxStock"
                        aria-label="Increase quantity"
                        @click="updateCartQty(line.maxOptionId, line.qty + 1)"
                      >
                        <Plus class="h-3 w-3" />
                      </button>
                    </div>

                    <div class="text-right">
                      <p class="text-xs font-bold text-slate-900 tabular-nums">
                        {{ formatCurrency(line.unitPrice * line.qty) }}
                      </p>
                      <p class="text-[10px] text-slate-400 tabular-nums">
                        {{ formatCurrency(line.unitPrice) }} each · max {{ line.maxStock }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Checkout Footer -->
          <div class="space-y-4 border-t border-slate-200 bg-slate-50/60 p-5">
            <!-- Customer / Note & Discount -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Customer / Order Note
                </label>
                <input
                  v-model.trim="customerName"
                  type="text"
                  placeholder="Walk-in Customer"
                  class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                >
              </div>
            </div>

            <!-- Payment Method -->
            <div>
              <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Payment Method
              </p>
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="method in paymentMethods"
                  :key="method"
                  type="button"
                  class="rounded-lg border py-1.5 text-xs font-semibold transition"
                  :class="
                    paymentMethod === method
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  "
                  @click="paymentMethod = method"
                >
                  {{ method }}
                </button>
              </div>
            </div>

            <!-- Totals Breakdown -->
            <div class="space-y-2 border-t border-slate-200 pt-3 text-xs">
              <div class="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span class="font-semibold text-slate-900 tabular-nums">
                  {{ formatCurrency(cartSubtotal) }}
                </span>
              </div>

              <div class="flex items-center justify-between gap-3 text-slate-600">
                <label for="order-discount-input">Discount ($)</label>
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

              <div class="flex items-center justify-between border-t border-slate-200 pt-2.5">
                <span class="text-sm font-bold text-slate-900">Total</span>
                <span class="text-lg font-extrabold text-indigo-600 tabular-nums">
                  {{ formatCurrency(cartGrandTotal) }}
                </span>
              </div>
            </div>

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
              :disabled="cartItems.length === 0 || isSubmittingOrder"
              @click="completeSale"
            >
              <CheckCircle2 class="h-4 w-4" />
              <span>{{ isSubmittingOrder ? 'Completing Sale...' : 'Complete Sale' }}</span>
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
                {{ activeReceipt.status === 'cancelled' ? 'Order Cancelled' : 'Sale Completed' }}
              </h3>
              <p class="text-xs text-slate-500">
                {{ activeReceipt.order_number }} · {{ formatOrderTime(activeReceipt.created_at) }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close receipt"
            @click="activeReceipt = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="mt-4 space-y-2 border-y border-slate-200 py-3 text-xs">
          <div class="flex justify-between text-slate-500">
            <span>Customer</span>
            <span class="font-semibold text-slate-800">{{ activeReceipt.customer_name }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>Payment</span>
            <span class="font-semibold text-slate-800">{{ activeReceipt.payment_method }}</span>
          </div>
          <div class="flex justify-between text-slate-500">
            <span>Status</span>
            <span
              class="rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize"
              :class="
                activeReceipt.status === 'cancelled'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              "
            >
              {{ activeReceipt.status }}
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
            <span>Subtotal</span>
            <span class="tabular-nums">{{ formatCurrency(activeReceipt.subtotal) }}</span>
          </div>
          <div v-if="activeReceipt.discount > 0" class="flex justify-between text-rose-600">
            <span>Discount</span>
            <span class="tabular-nums">-{{ formatCurrency(activeReceipt.discount) }}</span>
          </div>
          <div class="flex justify-between pt-1 text-sm font-bold text-slate-900">
            <span>Total Paid</span>
            <span class="text-emerald-600 tabular-nums">{{ formatCurrency(activeReceipt.total) }}</span>
          </div>
        </div>

        <div class="mt-5 flex justify-end">
          <button
            type="button"
            class="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            @click="activeReceipt = null"
          >
            New Sale
          </button>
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
          <h3 class="text-base font-bold text-slate-900">Recent Sales</h3>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close history"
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
                  class="rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize"
                  :class="
                    order.status === 'cancelled'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  "
                >
                  {{ order.status }}
                </span>
              </div>
              <p class="text-slate-500">
                {{ formatOrderTime(order.created_at) }} · {{ order.payment_method }} · {{ order.items.reduce((s, i) => s + i.qty, 0) }} item(s)
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-emerald-600 tabular-nums">{{ formatCurrency(order.total) }}</span>
              <button
                type="button"
                class="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                @click="viewReceipt(order)"
              >
                View
              </button>
              <button
                v-if="order.status === 'completed'"
                type="button"
                class="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                :disabled="cancellingOrderId === order.id"
                @click="handleCancelOrder(order.id)"
              >
                {{ cancellingOrderId === order.id ? 'Cancelling...' : 'Cancel' }}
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
  CheckCircle2,
  ImageOff,
  Minus,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from '@lucide/vue'
import type { OrderDTO, OrderItemDTO } from '~/composables/useOrders'
import type { ProductMaxOptionDTO } from '~/composables/useProductMaxOptions'
import type { ProductDTO } from '~/composables/useProducts'
import { splitBaseUnits, toBaseUnits } from '~/composables/useUnitTypes'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Sell',
})

useHead({
  title: 'Sell | Ads Management',
})

interface CartLine {
  maxOptionId: number
  productId: number
  productName: string
  productImage: string
  optionLabel: string
  sku: string | null
  unitPrice: number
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
const { orders, isLoading: ordersLoading, fetchOrders, createOrder, cancelOrder } = useOrders()

const pageError = ref('')
const isPageLoading = computed(
  () => productsLoading.value || maxOptionsLoading.value || ordersLoading.value,
)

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

async function loadCatalog() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchProducts(),
      fetchMaxOptions(),
      fetchCategories(),
      fetchUnitTypes(),
      fetchOrders(),
    ])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to load products for Sell page.')
  }
}

onMounted(loadCatalog)

// Filters & Card Selection State
const searchQuery = ref('')
const selectedCategory = ref<'all' | number>('all')
const inStockOnly = ref(false)
const brokenImages = reactive<Record<number, boolean>>({})
const selectedComboByProduct = reactive<Record<number, number>>({})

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
  return Math.max(0, Number(combo.stock) || 0)
}

function selectedComboForProduct(product: ProductDTO): ProductMaxOptionDTO | null {
  const combos = productCombinations(product.id)
  if (combos.length === 0) return null
  const pickedId = selectedComboByProduct[product.id]
  if (pickedId) {
    const found = combos.find((c) => c.id === pickedId)
    if (found) return found
  }
  return combos.find((c) => comboRemainingStock(c) > 0) ?? combos[0] ?? null
}

function selectCombo(productId: number, comboId: number) {
  selectedComboByProduct[productId] = comboId
}

function comboShortLabel(combo: ProductMaxOptionDTO): string {
  if (combo.selected_options.length === 0) return combo.label || 'Default'
  return combo.selected_options.map((sel) => sel.variant_name).join(' / ')
}

function activeCardRemainingStock(product: ProductDTO): number {
  const combo = selectedComboForProduct(product)
  return combo ? comboRemainingStock(combo) : 0
}

function activeCardPrice(product: ProductDTO): number {
  const combo = selectedComboForProduct(product)
  if (combo) return combo.total_price
  if (!product.discount || product.discount <= 0) return product.price
  return Math.max(0, product.price * (1 - product.discount / 100))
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

// Cart State (Right Drawer shared with layout header)
const isCartOpen = useState<boolean>('sell_cart_open', () => false)
const sellCartCount = useState<number>('sell_cart_count', () => 0)
const cartItems = ref<CartLine[]>([])
const customerName = ref('')
const paymentMethods = ['Cash', 'Card', 'QR / Bank'] as const
const paymentMethod = ref<(typeof paymentMethods)[number]>('Cash')
const orderDiscount = ref(0)

function cartQtyForCombo(comboId?: number): number {
  if (!comboId) return 0
  return cartItems.value.find((line) => line.maxOptionId === comboId)?.qty ?? 0
}

function canAddCardToCart(product: ProductDTO): boolean {
  const combo = selectedComboForProduct(product)
  if (!combo) return false
  const remaining = comboRemainingStock(combo)
  return remaining > cartQtyForCombo(combo.id)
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

function addSelectedToCart(product: ProductDTO) {
  const combo = selectedComboForProduct(product)
  if (!combo) return
  const available = comboRemainingStock(combo)
  if (available <= 0) return

  const unitType = findUnitTypeById(product.unittype_id)
  const itemsPerUnit = unitType && unitType.item > 1 ? Math.floor(unitType.item) : 1
  const unitName = itemsPerUnit > 1 ? unitType?.name ?? 'box' : null
  const itemUnitName = unitType?.item_name || 'piece'

  const existing = cartItems.value.find((line) => line.maxOptionId === combo.id)
  if (existing) {
    existing.maxStock = available
    existing.itemsPerUnit = itemsPerUnit
    existing.unitName = unitName
    existing.itemUnitName = itemUnitName
    if (existing.qty < available) {
      syncLineBreakdown(existing, existing.qty + 1)
    }
    return
  }

  const line: CartLine = {
    maxOptionId: combo.id,
    productId: product.id,
    productName: product.name,
    productImage: product.image,
    optionLabel: combo.label || 'Default',
    sku: combo.sku,
    unitPrice: combo.total_price,
    maxStock: available,
    unitName,
    itemUnitName,
    itemsPerUnit,
    unitQty: 0,
    itemQty: 1,
    qty: 1,
  }
  syncLineBreakdown(line, 1)
  cartItems.value.push(line)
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
    if (item.unit_qty > 0) parts.push(`${item.unit_qty} ${item.unit_name || 'box'}`)
    if (item.item_qty > 0) parts.push(`${item.item_qty} ${item.item_unit_name || 'piece'}`)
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

function removeCartItem(maxOptionId: number) {
  cartItems.value = cartItems.value.filter((item) => item.maxOptionId !== maxOptionId)
}

function clearCart() {
  cartItems.value = []
  orderDiscount.value = 0
}

const totalCartItems = computed(() =>
  cartItems.value.reduce((sum, item) => sum + item.qty, 0),
)

watch(
  totalCartItems,
  (count) => {
    sellCartCount.value = count
  },
  { immediate: true },
)

const cartSubtotal = computed(() =>
  cartItems.value.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
)

const normalizedOrderDiscount = computed(() => {
  const raw = Number(orderDiscount.value)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.min(raw, cartSubtotal.value)
})

const cartGrandTotal = computed(() =>
  Math.max(0, cartSubtotal.value - normalizedOrderDiscount.value),
)

// Order Checkout & Receipt State
const isSubmittingOrder = ref(false)
const cancellingOrderId = ref<number | null>(null)
const checkoutError = ref('')
const activeReceipt = ref<OrderDTO | null>(null)
const isHistoryOpen = ref(false)

function formatOrderTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString([], {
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
      customer_name: customerName.value || 'Walk-in Customer',
      payment_method: paymentMethod.value,
      discount: normalizedOrderDiscount.value,
      note: null,
      items: cartItems.value.map((line) => ({
        product_max_option_id: line.maxOptionId,
        unit_qty: line.unitQty,
        item_qty: line.itemQty,
        qty: line.qty,
      })),
    })

    await Promise.all([fetchMaxOptions(), fetchProducts()])
    clearCart()
    customerName.value = ''
    isCartOpen.value = false
    activeReceipt.value = created
  } catch (err: unknown) {
    checkoutError.value = extractApiError(err, 'Failed to complete order.')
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
    pageError.value = extractApiError(err, 'Failed to cancel order.')
  } finally {
    cancellingOrderId.value = null
  }
}

function viewReceipt(order: OrderDTO) {
  isHistoryOpen.value = false
  activeReceipt.value = order
}
</script>
