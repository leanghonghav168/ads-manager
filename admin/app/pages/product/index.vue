<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Products
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage product catalog, pricing, discounts, options, and variant stock.
        </p>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 sm:self-auto"
        @click="openCreateModal"
      >
        <Plus class="h-4 w-4" />
        <span>Add Product</span>
      </button>
    </div>

    <!-- Product Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              placeholder="Search products or category..."
              aria-label="Search products"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <select
            v-model="selectedCategoryFilter"
            aria-label="Filter by category"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">All Categories</option>
            <option v-for="cat in categoryOptions" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>

          <select
            v-model="selectedUnitTypeFilter"
            aria-label="Filter by unit type"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">All Unit Types</option>
            <option value="none">No Unit Type</option>
            <option v-for="unit in unitTypes" :key="unit.id" :value="unit.id">
              {{ unit.name }} ({{ unit.item }} {{ unit.item_name || (unit.item === 1 ? 'item' : 'items') }})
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
          Showing <span class="font-semibold text-slate-700">{{ filteredProducts.length }}</span> of
          <span class="font-semibold text-slate-700">{{ dataTableList.length }}</span> products
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-16 px-5 py-3.5">ID</th>
              <th class="px-4 py-3.5">Product</th>
              <th class="px-4 py-3.5">Category</th>
              <th class="px-4 py-3.5">Unit Type</th>
              <th class="px-4 py-3.5">Price & Discount</th>
              <th class="px-4 py-3.5">Options & Stock</th>
              <th class="px-4 py-3.5 whitespace-nowrap">On Sell</th>
              <th class="w-36 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <template v-for="item in paginatedProducts" :key="item.id">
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
                        {{ item.option.length }} option{{ item.option.length === 1 ? '' : 's' }} ·
                        {{ totalOptionItems(item) }} variant{{ totalOptionItems(item) === 1 ? '' : 's' }}
                      </p>
                    </div>
                  </div>
                </td>

                <td class="px-4 py-3.5">
                  <span class="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {{ item.cateogry_name }}
                  </span>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <span
                    v-if="findUnitTypeById(item.unittype_id)"
                    class="inline-flex items-center gap-1.5 rounded-md border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-700"
                  >
                    <span>{{ findUnitTypeById(item.unittype_id)?.name }}</span>
                    <span class="text-indigo-500 tabular-nums">
                      ({{ findUnitTypeById(item.unittype_id)?.item }} {{ findUnitTypeById(item.unittype_id)?.item_name || (findUnitTypeById(item.unittype_id)?.item === 1 ? 'item' : 'items') }})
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
                    class="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition"
                    @click="toggleExpand(item.id)"
                  >
                    <!-- <Layers class="h-3.5 w-3.5 text-indigo-600" /> -->
                    <span class="tabular-nums text-base font-semibold">{{ totalStock(item) }}</span>
                    <ChevronDown
                      class="h-3.5 w-3.5 text-slate-400 transition-transform duration-150 mt-2"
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
                      :aria-label="`Toggle sell status for ${item.name}`"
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
                      {{ item.on_sell ? 'On' : 'Off' }}
                    </span>
                  </div>
                </td>

                <td class="px-5 py-3.5 text-right">
                  <div class="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                      title="Edit product"
                      aria-label="Edit product"
                      @click="openEditModal(item)"
                    >
                      <Pencil class="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      title="Delete product"
                      aria-label="Delete product"
                      @click="requestDeleteProduct(item)"
                    >
                      <Trash2 class="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Expanded Options & Product Items Row -->
              <tr v-if="expandedRows[item.id]" class="bg-slate-50/70">
                <td colspan="8" class="px-5 py-4">
                  <div v-if="item.option.length" class="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      v-for="opt in item.option"
                      :key="opt.id"
                      class="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <div class="mb-2 flex items-center justify-between">
                        <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          Option: {{ opt.name }}
                        </h3>
                        <span class="text-[11px] text-slate-400">
                          {{ opt.product_items.length }} item{{ opt.product_items.length === 1 ? '' : 's' }}
                        </span>
                      </div>

                      <div class="divide-y divide-slate-100">
                        <div
                          v-for="sub in opt.product_items"
                          :key="sub.id"
                          class="flex items-center justify-between gap-3 py-1.5 text-xs"
                        >
                          <div class="flex min-w-0 items-center gap-2.5">
                            <div class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                              <img
                                v-if="sub.image && !brokenVariantImages[sub.id]"
                                :src="sub.image"
                                :alt="sub.name"
                                class="h-full w-full object-cover"
                                @error="brokenVariantImages[sub.id] = true"
                              >
                              <ImageOff v-else class="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <span class="truncate font-medium text-slate-700">{{ sub.name }}</span>
                          </div>
                          <div class="flex shrink-0 items-center gap-3">
                            <span class="font-semibold text-slate-800 tabular-nums">
                              {{ formatCurrency(sub.price) }}
                            </span>
                            <span
                              class="rounded-full px-2 py-0.5 font-semibold tabular-nums"
                              :class="
                                sub.stock > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              "
                            >
                              Stock: {{ sub.stock }}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p v-else class="text-xs text-slate-500">
                    No options configured for this product.
                  </p>
                </td>
              </tr>
            </template>

            <tr v-if="filteredProducts.length === 0">
              <td colspan="8" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No products found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Adjust your filters or create a new product.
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
            {{ editingId !== null ? 'Edit Product' : 'Add Product' }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="flex-1 space-y-5 overflow-y-auto px-6 py-5" @submit.prevent="saveProduct">
          <!-- Basic Info -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label for="product-name" class="block text-sm font-semibold text-slate-700">
                Product Name
              </label>
              <input
                id="product-name"
                v-model.trim="form.name"
                type="text"
                required
                placeholder="e.g. Wireless Noise-Canceling Headphones"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="product-category" class="block text-sm font-semibold text-slate-700">
                Category
              </label>
              <select
                id="product-category"
                v-model.number="form.category_id"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option v-for="cat in categoryOptions" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
            </div>

            <div>
              <label for="product-unit-type" class="block text-sm font-semibold text-slate-700">
                Unit Type
              </label>
              <select
                id="product-unit-type"
                v-model="form.unittype_id"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option :value="undefined">No unit type</option>
                <option v-for="unit in availableUnitTypesForForm" :key="unit.id" :value="unit.id">
                  {{ unit.name }} ({{ unit.item }} {{ unit.item_name || (unit.item === 1 ? 'item' : 'items') }}){{ unit.active ? '' : ' — Inactive' }}
                </option>
              </select>
            </div>

            <Base64ImageUpload
              v-model="form.image"
              class="sm:col-span-2"
              input-id="product-image-file"
              label="Product Image"
              :error="imageError"
              @clear-error="imageError = ''"
            />

            <div>
              <label for="product-price" class="block text-sm font-semibold text-slate-700">
                Base Price (USD)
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
                Discount (%)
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
                <span class="text-slate-500">Final Price: </span>
                <span class="font-bold text-slate-900 tabular-nums">
                  {{ formatCurrency(discountedPrice(form.price || 0, form.discount || 0)) }}
                </span>
              </div>
              <div class="h-3.5 w-px bg-slate-200" />
              <div>
                <span class="text-slate-500">Total Variant Stock: </span>
                <span class="font-bold text-slate-900 tabular-nums">{{ formTotalStock }}</span>
              </div>
            </div>

            <div class="inline-flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                :aria-checked="form.on_sell"
                aria-label="Publish product on sell"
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
                {{ form.on_sell ? 'On Sell' : 'Off Sell' }}
              </span>
            </div>
          </div>

          <!-- Options & Items Builder -->
          <div class="space-y-3 border-t border-slate-200 pt-4">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-semibold text-slate-900">Product Options</h3>
                <p class="text-xs text-slate-500">Add option groups and variant stock/prices.</p>
              </div>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                @click="addOption"
              >
                <Plus class="h-3.5 w-3.5" />
                <span>Add Option</span>
              </button>
            </div>

            <div v-if="form.option.length === 0" class="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
              No options yet. Click "Add Option" to add variants.
            </div>

            <div
              v-for="(opt, optIdx) in form.option"
              :key="opt.id"
              class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div class="flex items-center gap-2">
                <select
                  v-model="opt.name"
                  required
                  aria-label="Option name"
                  class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  @change="handleOptionChange(optIdx)"
                >
                  <option value="" disabled>Select an option...</option>
                  <option v-for="masterOpt in optionsList" :key="masterOpt.id" :value="masterOpt.name">
                    {{ masterOpt.name }} ({{ masterOpt.product_items.length }} variants)
                  </option>
                  <option
                    v-if="opt.name && !findOptionByName(opt.name)"
                    :value="opt.name"
                  >
                    {{ opt.name }} (Custom)
                  </option>
                </select>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
                  title="Fetch all variants for this option"
                  @click="fetchVariantsIntoOption(optIdx)"
                >
                  <RefreshCw class="h-3.5 w-3.5" />
                  <span>Fetch Items</span>
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  title="Remove option"
                  aria-label="Remove option"
                  @click="requestRemoveOption(optIdx)"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>

              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Variant Items</span>
                  <button
                    type="button"
                    class="font-semibold text-indigo-600 hover:text-indigo-700"
                    @click="addOptionItem(optIdx)"
                  >
                    + Add Item
                  </button>
                </div>

                <div
                  v-for="(sub, subIdx) in opt.product_items"
                  :key="sub.id"
                  class="rounded-xl border border-slate-200 bg-white p-2.5"
                >
                  <div class="grid grid-cols-12 items-end gap-2.5">
                    <div class="col-span-12 sm:col-span-3">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">Variant Image</label>
                      <div class="flex items-center gap-2">
                        <label
                          :for="`variant-image-${opt.id}-${sub.id}`"
                          class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition hover:border-indigo-400"
                          title="Upload variant image"
                        >
                          <img
                            v-if="sub.image"
                            :src="sub.image"
                            :alt="sub.name || 'Variant image'"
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
                            {{ sub.image ? 'Change' : 'Upload' }}
                          </label>
                          <button
                            v-if="sub.image"
                            type="button"
                            class="text-left text-[11px] font-medium text-red-600 hover:text-red-700"
                            @click="clearVariantImage(optIdx, subIdx)"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>

                    <div class="col-span-12 sm:col-span-4">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">Variant Name</label>
                      <select
                        v-if="getVariantChoices(opt.name, sub.name).length > 0"
                        v-model="sub.name"
                        required
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="" disabled>Select variant...</option>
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
                        placeholder="e.g. Small, Red"
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                      >
                    </div>

                    <div class="col-span-5 sm:col-span-2">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">Price ($)</label>
                      <input
                        v-model.number="sub.price"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                      >
                    </div>

                    <div class="col-span-5 sm:col-span-2">
                      <label class="mb-1 block text-[11px] font-medium text-slate-500">Stock</label>
                      <input
                        v-model.number="sub.stock"
                        type="number"
                        min="0"
                        step="1"
                        required
                        class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                      >
                    </div>

                    <div class="col-span-2 flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        class="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove item"
                        aria-label="Remove item"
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
              @click="closeModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {{ editingId !== null ? 'Save Changes' : 'Create Product' }}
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
      confirm-text="Delete"
      cancel-text="Cancel"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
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
  Search,
  Trash2,
  Upload,
  X,
} from '@lucide/vue'

const { optionsList, findOptionByName, fetchOptionVariants } = useProductOptions()
const { unitTypes, activeUnitTypes, findUnitTypeById } = useUnitTypes()

definePageMeta({
  layout: 'default',
  title: 'Product',
})

useHead({
  title: 'Products | Ads Management',
})

interface ProductDTO {
  id: number
  name: string
  image: string
  price: number
  discount: number
  on_sell: boolean
  category_id: number
  cateogry_name: string
  option: ProductOption[]
  unittype_id?: number
}

interface ProductOption {
  id: number
  name: string
  product_items: ProductOptionItem[]
}

interface ProductOptionItem {
  id: number
  name: string
  image: string;
  stock: number;
  option_id: number
  price: number
}

const categoryOptions = [
  { id: 1, name: 'Electronics' },
  { id: 2, name: 'Fashion' },
  { id: 3, name: 'Home & Living' },
]

const dataTableList = ref<ProductDTO[]>([
  {
    id: 1,
    name: 'Wireless Noise-Canceling Headphones',
    image:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
    price: 199,
    discount: 15,
    on_sell: true,
    category_id: 1,
    cateogry_name: 'Electronics',
    unittype_id: 1,
    option: [
      {
        id: 101,
        name: 'Color',
        product_items: [
          { id: 1001, name: 'Matte Black', image: '', stock: 42, option_id: 101, price: 199 },
          { id: 1002, name: 'Silver Frost', image: '', stock: 18, option_id: 101, price: 209 },
        ],
      },
      {
        id: 102,
        name: 'Edition',
        product_items: [
          { id: 1003, name: 'Standard', image: '', stock: 12, option_id: 102, price: 199 },
        ],
      },
    ],
  },
  {
    id: 2,
    name: 'Minimalist Running Sneakers',
    image:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
    price: 120,
    discount: 10,
    on_sell: true,
    category_id: 2,
    cateogry_name: 'Fashion',
    unittype_id: 2,
    option: [
      {
        id: 201,
        name: 'Size',
        product_items: [
          { id: 2001, name: 'EU 41', image: '', stock: 26, option_id: 201, price: 120 },
          { id: 2002, name: 'EU 42', image: '', stock: 0, option_id: 201, price: 120 },
        ],
      },
    ],
  },
  {
    id: 3,
    name: 'Smart Desk Lamp Pro',
    image:
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
    price: 85,
    discount: 0,
    on_sell: false,
    category_id: 3,
    cateogry_name: 'Home & Living',
    unittype_id: 1,
    option: [
      {
        id: 301,
        name: 'Color',
        product_items: [
          { id: 3001, name: 'Warm White', image: '', stock: 35, option_id: 301, price: 85 },
        ],
      },
    ],
  },
  {
    id: 4,
    name: 'Mechanical Keyboard 75%',
    image:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    price: 149,
    discount: 20,
    on_sell: true,
    category_id: 1,
    cateogry_name: 'Electronics',
    option: [
      {
        id: 401,
        name: 'Switch',
        product_items: [
          { id: 4001, name: 'Tactile Brown', image: '', stock: 15, option_id: 401, price: 149 },
        ],
      },
    ],
  },
])

const searchQuery = ref('')
const selectedCategoryFilter = ref<'all' | number>('all')
const selectedUnitTypeFilter = ref<'all' | 'none' | number>('all')
const sellFilter = ref<'all' | 'on' | 'off'>('all')
const sellTabs: Array<{ label: string; value: 'all' | 'on' | 'off' }> = [
  { label: 'All', value: 'all' },
  { label: 'On Sell', value: 'on' },
  { label: 'Off Sell', value: 'off' },
]

const brokenImages = reactive<Record<number, boolean>>({})
const brokenVariantImages = reactive<Record<number, boolean>>({})
const expandedRows = reactive<Record<number, boolean>>({})

const filteredProducts = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return dataTableList.value.filter((item) => {
    const matchesCategory =
      selectedCategoryFilter.value === 'all' || item.category_id === selectedCategoryFilter.value
    const matchesUnitType =
      selectedUnitTypeFilter.value === 'all' ||
      (selectedUnitTypeFilter.value === 'none'
        ? item.unittype_id === undefined
        : item.unittype_id === selectedUnitTypeFilter.value)
    const matchesSell =
      sellFilter.value === 'all' ||
      (sellFilter.value === 'on' && item.on_sell) ||
      (sellFilter.value === 'off' && !item.on_sell)
    const unitTypeName = findUnitTypeById(item.unittype_id)?.name.toLowerCase() ?? ''
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.cateogry_name.toLowerCase().includes(query) ||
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

function totalStock(product: ProductDTO): number {
  return product.option.reduce(
    (sum, opt) => sum + opt.product_items.reduce((itemSum, sub) => itemSum + sub.stock, 0),
    0,
  )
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

function toggleOnSell(id: number) {
  const target = dataTableList.value.find((item) => item.id === id)
  if (target) {
    target.on_sell = !target.on_sell
  }
}

type PendingDelete =
  | { type: 'product'; id: number; label: string }
  | { type: 'option'; index: number; label: string }

const pendingDelete = ref<PendingDelete | null>(null)

const deleteModalTitle = computed(() => {
  if (!pendingDelete.value) return 'Confirm Delete'
  return pendingDelete.value.type === 'product' ? 'Delete Product' : 'Delete Product Option'
})

const deleteModalMessage = computed(() => {
  if (!pendingDelete.value) return ''
  if (pendingDelete.value.type === 'product') {
    return `Are you sure you want to delete "${pendingDelete.value.label}"? This action cannot be undone.`
  }
  return `Are you sure you want to remove "${pendingDelete.value.label}" and all its variant items?`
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
    label: opt?.name || `Option #${index + 1}`,
  }
}

function cancelDelete() {
  pendingDelete.value = null
}

function confirmDelete() {
  if (!pendingDelete.value) return

  if (pendingDelete.value.type === 'product') {
    const targetId = pendingDelete.value.id
    dataTableList.value = dataTableList.value.filter((item) => item.id !== targetId)
  } else {
    form.option.splice(pendingDelete.value.index, 1)
  }

  pendingDelete.value = null
}

// Modal Form State
const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
let tempIdSeed = Date.now()

function nextTempId(): number {
  tempIdSeed += 1
  return tempIdSeed
}

const form = reactive<{
  name: string
  image: string
  price: number
  discount: number
  on_sell: boolean
  category_id: number
  unittype_id?: number
  option: ProductOption[]
}>({
  name: '',
  image: '',
  price: 0,
  discount: 0,
  on_sell: true,
  category_id: 1,
  unittype_id: undefined,
  option: [],
})

const availableUnitTypesForForm = computed(() => {
  const active = activeUnitTypes.value
  if (form.unittype_id === undefined) return active
  if (active.some((unit) => unit.id === form.unittype_id)) return active
  const current = findUnitTypeById(form.unittype_id)
  return current ? [current, ...active] : active
})

const formTotalStock = computed(() =>
  form.option.reduce(
    (sum, opt) =>
      sum + opt.product_items.reduce((itemSum, sub) => itemSum + (Number(sub.stock) || 0), 0),
    0,
  ),
)

const variantImageErrors = reactive<Record<number, string>>({})

function handleVariantImageChange(event: Event, optionIndex: number, itemIndex: number) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const sub = form.option[optionIndex]?.product_items[itemIndex]
  if (!file || !sub) return

  variantImageErrors[sub.id] = ''

  if (!file.type.startsWith('image/')) {
    variantImageErrors[sub.id] = 'Please select a valid image file (PNG, JPG, WEBP, GIF).'
    input.value = ''
    return
  }

  const maxBytes = 5 * 1024 * 1024
  if (file.size > maxBytes) {
    variantImageErrors[sub.id] = 'Variant image must be 5 MB or smaller.'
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
    variantImageErrors[sub.id] = 'Failed to read the selected image.'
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
  form.name = ''
  form.image = ''
  imageError.value = ''
  clearVariantErrors()
  form.price = 100
  form.discount = 0
  form.on_sell = true
  form.category_id = categoryOptions[0]?.id ?? 1
  form.unittype_id = activeUnitTypes.value[0]?.id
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
          stock: 10,
          option_id: defaultOpt.id,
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
  form.name = item.name
  form.image = item.image
  imageError.value = ''
  clearVariantErrors()
  form.price = item.price
  form.discount = item.discount
  form.on_sell = item.on_sell
  form.category_id = item.category_id
  form.unittype_id = item.unittype_id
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

function saveProduct() {
  if (!form.name) return
  if (!form.image) {
    imageError.value = 'Please upload a product image.'
    return
  }

  const category = categoryOptions.find((cat) => cat.id === form.category_id)
  const categoryName = category?.name ?? 'Uncategorized'
  const clonedOptions = cloneOptions(form.option)

  for (const opt of clonedOptions) {
    for (const sub of opt.product_items) {
      brokenVariantImages[sub.id] = false
    }
  }

  if (editingId.value !== null) {
    const target = dataTableList.value.find((item) => item.id === editingId.value)
    if (target) {
      target.name = form.name
      target.image = form.image
      target.price = Number(form.price) || 0
      target.discount = Number(form.discount) || 0
      target.on_sell = form.on_sell
      target.category_id = form.category_id
      target.cateogry_name = categoryName
      target.unittype_id = form.unittype_id
      target.option = clonedOptions
      brokenImages[target.id] = false
    }
  } else {
    const nextId =
      dataTableList.value.reduce((max, item) => Math.max(max, item.id), 0) + 1
    dataTableList.value.unshift({
      id: nextId,
      name: form.name,
      image: form.image,
      price: Number(form.price) || 0,
      discount: Number(form.discount) || 0,
      on_sell: form.on_sell,
      category_id: form.category_id,
      cateogry_name: categoryName,
      unittype_id: form.unittype_id,
      option: clonedOptions,
    })
  }

  closeModal()
}
</script>
