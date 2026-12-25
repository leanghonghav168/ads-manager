<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">{{ $t('priceLists.title') }}</h1>
        <p class="mt-1 text-sm text-slate-500">{{ $t('priceLists.subtitle') }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoadingAll"
          @click="loadAll"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoadingAll }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          @click="openCreateListModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('priceLists.addPriceList') }}</span>
        </button>
      </div>
    </div>

    <!-- Priority Rule Info Banner -->
    <div class="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-800">
      <strong>{{ $t('priceLists.priorityTitle') }}:</strong>
      {{ $t('priceLists.priorityDesc') }}
    </div>

    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <div
      v-if="pageSuccess"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
      role="status"
    >
      {{ pageSuccess }}
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
      <button
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
        :class="
          activeTab === 'lists'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = 'lists'"
      >
        {{ $t('priceLists.tabPriceLists') }} ({{ priceLists.length }})
      </button>

      <button
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
        :class="
          activeTab === 'customer'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = 'customer'"
      >
        {{ $t('priceLists.tabCustomerPrices') }} ({{ customerPrices.length }})
      </button>

      <button
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-semibold transition"
        :class="
          activeTab === 'audit'
            ? 'bg-indigo-600 text-white shadow-xs'
            : 'bg-white text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = 'audit'"
      >
        {{ $t('priceLists.tabAuditLogs') }}
      </button>
    </div>

    <!-- TAB 1: Price Lists + Items -->
    <div v-if="activeTab === 'lists'" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Left: Price Lists Directory -->
      <section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
        <h2 class="text-sm font-bold uppercase tracking-wider text-slate-500">
          {{ $t('priceLists.listsHeading') }}
        </h2>

        <div class="space-y-2">
          <div
            v-for="pl in priceLists"
            :key="pl.id"
            role="button"
            tabindex="0"
            class="flex items-start justify-between gap-2 rounded-xl border p-3 transition cursor-pointer"
            :class="
              selectedPriceListId === pl.id
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            "
            @click="selectPriceList(pl.id)"
            @keydown.enter.prevent="selectPriceList(pl.id)"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <p class="font-bold text-slate-900 text-sm">{{ pl.name }}</p>
                <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {{ pl.code }}
                </span>
                <span
                  v-if="pl.is_default"
                  class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                >
                  {{ $t('common.default') }}
                </span>
              </div>
              <p v-if="pl.description" class="mt-0.5 text-xs text-slate-500">{{ pl.description }}</p>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                class="rounded p-1 text-slate-400 hover:bg-white hover:text-indigo-600"
                :title="$t('common.edit')"
                @click.stop="openEditListModal(pl)"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
              <button
                v-if="!pl.is_default"
                type="button"
                class="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                :title="$t('common.delete')"
                @click.stop="pendingDeleteList = pl"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Right: Selected Price List Items -->
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">
              {{ selectedPriceList ? selectedPriceList.name : $t('priceLists.selectListHint') }}
            </h2>
            <p class="text-xs text-slate-500">{{ $t('priceLists.itemsSubtitle') }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
              <input
                v-model="showListHistory"
                type="checkbox"
                class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                @change="loadSelectedListItems"
              >
              <span>{{ $t('priceLists.showHistory') }}</span>
            </label>

            <button
              v-if="selectedPriceList"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              @click="openAddListItemModal"
            >
              <Plus class="h-3.5 w-3.5" />
              <span>{{ $t('priceLists.addItemPrice') }}</span>
            </button>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">{{ $t('stockIn.colProduct') }}</th>
                <th class="px-4 py-3">{{ $t('priceLists.colUnit') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('priceLists.colSellingPrice') }}</th>
                <th class="px-4 py-3">{{ $t('priceLists.colEffectiveWindow') }}</th>
                <th class="px-4 py-3">{{ $t('common.status') }}</th>
                <th class="px-4 py-3 text-right">{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="item in listItems" :key="item.id" class="hover:bg-slate-50/70">
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900">{{ item.product_name }}</p>
                  <p class="text-[11px] text-slate-500">{{ item.option_label }}</p>
                </td>
                <td class="px-4 py-3 font-medium text-slate-700">
                  {{ item.unit_name || $t('priceLists.baseUnitFallback') }}
                </td>
                <td class="px-4 py-3 text-right font-bold text-indigo-700 tabular-nums">
                  {{ formatCurrency4(item.selling_price) }}
                </td>
                <td class="px-4 py-3 text-slate-600 tabular-nums">
                  {{ item.effective_from }} → {{ item.effective_to || '∞' }}
                </td>
                <td class="px-4 py-3">
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                  >
                    {{ item.is_active ? $t('common.active') : $t('common.inactive') }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right">
                  <button
                    v-if="item.is_active"
                    type="button"
                    class="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                    @click="handleDeactivateListItem(item.id)"
                  >
                    {{ $t('priceLists.deactivateBtn') }}
                  </button>
                </td>
              </tr>
              <tr v-if="listItems.length === 0">
                <td colspan="6" class="px-4 py-10 text-center text-slate-500">
                  {{ $t('priceLists.emptyListItems') }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- TAB 2: Customer-Specific Product Prices -->
    <section
      v-else-if="activeTab === 'customer'"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">{{ $t('priceLists.customerPricesHeading') }}</h2>
          <p class="text-xs text-slate-500">{{ $t('priceLists.customerPricesSubtitle') }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="filterCustomerId"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            @change="loadCustomerPrices"
          >
            <option :value="null">{{ $t('priceLists.allCustomers') }}</option>
            <option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            @click="openCustomerPriceModal"
          >
            <Plus class="h-3.5 w-3.5" />
            <span>{{ $t('priceLists.addCustomerPrice') }}</span>
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-4 py-3">{{ $t('customers.colName') }}</th>
              <th class="px-4 py-3">{{ $t('stockIn.colProduct') }}</th>
              <th class="px-4 py-3">{{ $t('priceLists.colUnit') }}</th>
              <th class="px-4 py-3 text-right">{{ $t('priceLists.colSellingPrice') }}</th>
              <th class="px-4 py-3">{{ $t('priceLists.colEffectiveWindow') }}</th>
              <th class="px-4 py-3">{{ $t('stockIn.noteLabel') }}</th>
              <th class="px-4 py-3 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="cp in customerPrices" :key="cp.id" class="hover:bg-slate-50/70">
              <td class="px-4 py-3 font-semibold text-slate-900">{{ cp.customer_name }}</td>
              <td class="px-4 py-3">
                <p class="font-semibold text-slate-900">{{ cp.product_name }}</p>
                <p class="text-[11px] text-slate-500">{{ cp.option_label }}</p>
              </td>
              <td class="px-4 py-3 text-slate-700">{{ cp.unit_name || $t('priceLists.baseUnitFallback') }}</td>
              <td class="px-4 py-3 text-right font-bold text-emerald-700 tabular-nums">
                {{ formatCurrency4(cp.selling_price) }}
              </td>
              <td class="px-4 py-3 text-slate-600 tabular-nums">
                {{ cp.effective_from }} → {{ cp.effective_to || '∞' }}
              </td>
              <td class="px-4 py-3 text-slate-500">{{ cp.note || '—' }}</td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="cp.is_active"
                  type="button"
                  class="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                  @click="handleDeactivateCustomerPrice(cp.id)"
                >
                  {{ $t('priceLists.deactivateBtn') }}
                </button>
              </td>
            </tr>
            <tr v-if="customerPrices.length === 0">
              <td colspan="7" class="px-4 py-10 text-center text-slate-500">
                {{ $t('priceLists.emptyCustomerPrices') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- TAB 3: Price Change Audit Logs -->
    <section
      v-else
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div class="border-b border-slate-200 p-5">
        <h2 class="text-base font-bold text-slate-900">{{ $t('priceLists.auditHeading') }}</h2>
        <p class="text-xs text-slate-500">{{ $t('priceLists.auditSubtitle') }}</p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-4 py-3">{{ $t('priceLists.colAuditType') }}</th>
              <th class="px-4 py-3 text-right">{{ $t('priceLists.colOldPrice') }}</th>
              <th class="px-4 py-3 text-right">{{ $t('priceLists.colNewPrice') }}</th>
              <th class="px-4 py-3">{{ $t('stockTrash.colReason') }}</th>
              <th class="px-4 py-3">{{ $t('orderHistory.colDate') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="log in auditLogs" :key="log.id" class="hover:bg-slate-50/70">
              <td class="px-4 py-3 font-mono text-[11px] font-semibold text-indigo-700">
                {{ log.entity_type }}
              </td>
              <td class="px-4 py-3 text-right text-slate-500 tabular-nums">
                {{ log.old_price !== null ? formatCurrency4(log.old_price) : '—' }}
              </td>
              <td class="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                {{ formatCurrency4(log.new_price) }}
              </td>
              <td class="px-4 py-3 text-slate-600">{{ log.reason || '—' }}</td>
              <td class="px-4 py-3 text-slate-500 tabular-nums">{{ formatDateTime(log.created_at) }}</td>
            </tr>
            <tr v-if="auditLogs.length === 0">
              <td colspan="5" class="px-4 py-10 text-center text-slate-500">
                {{ $t('priceLists.emptyAuditLogs') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Create / Edit Price List Modal -->
    <div
      v-if="isListModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 class="text-base font-bold text-slate-900">
            {{ editingList ? $t('priceLists.editPriceList') : $t('priceLists.addPriceList') }}
          </h3>
          <button type="button" class="rounded-lg p-1 text-slate-400 hover:bg-slate-100" @click="isListModalOpen = false">
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 p-6" @submit.prevent="submitListForm">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.codeLabel') }}</label>
            <input
              v-model.trim="listForm.code"
              type="text"
              required
              placeholder="e.g. DISTRIBUTOR"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            >
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('products.nameLabel') }}</label>
            <input
              v-model.trim="listForm.name"
              type="text"
              required
              placeholder="e.g. Distributor Price List"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.groupLabel') }}</label>
            <select v-model="listForm.customer_group" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="retail">{{ $t('priceLists.groupRetail') }}</option>
              <option value="wholesale">{{ $t('priceLists.groupWholesale') }}</option>
              <option value="vip">{{ $t('priceLists.groupVip') }}</option>
              <option value="custom">{{ $t('priceLists.groupCustom') }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('stockIn.noteLabel') }}</label>
            <input v-model.trim="listForm.description" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
          </div>
          <label class="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input v-model="listForm.is_default" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-indigo-600">
            <span>{{ $t('priceLists.setDefaultLabel') }}</span>
          </label>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700" @click="isListModalOpen = false">
              {{ $t('common.cancel') }}
            </button>
            <button type="submit" :disabled="isSubmitting" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {{ $t('common.save') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Add / Update Price Entry Modal (List Item or Customer Price) -->
    <div
      v-if="isPriceEntryModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 class="text-base font-bold text-slate-900">
            {{ priceEntryMode === 'customer' ? $t('priceLists.addCustomerPrice') : $t('priceLists.addItemPrice') }}
          </h3>
          <button type="button" class="rounded-lg p-1 text-slate-400 hover:bg-slate-100" @click="isPriceEntryModalOpen = false">
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 p-6" @submit.prevent="submitPriceEntry">
          <div v-if="priceEntryMode === 'customer'">
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('customers.colName') }}</label>
            <select v-model.number="entryForm.customer_id" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('stockIn.colProduct') }}</label>
            <select
              v-model.number="entryForm.product_max_option_id"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              @change="onEntryComboChange"
            >
              <option v-for="opt in maxOptions" :key="opt.id" :value="opt.id">
                {{ opt.product_name }} — {{ opt.label }}
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.colUnit') }}</label>
              <select v-model="entryForm.unit_id" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option :value="null">{{ $t('priceLists.baseUnitFallback') }}</option>
                <option
                  v-for="u in entryAvailableUnits"
                  :key="`${u.unit_id}-${u.unit_name}`"
                  :value="u.unit_id"
                >
                  {{ u.unit_name }} (×{{ u.conversion_to_base }})
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.colSellingPrice') }} ($)</label>
              <input
                v-model.number="entryForm.selling_price"
                type="number"
                min="0"
                step="0.01"
                required
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold tabular-nums"
              >
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.effectiveFromLabel') }}</label>
              <input v-model="entryForm.effective_from" type="date" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('priceLists.effectiveToLabel') }}</label>
              <input v-model="entryForm.effective_to" type="date" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">{{ $t('stockIn.noteLabel') }}</label>
            <input v-model.trim="entryForm.note" type="text" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700" @click="isPriceEntryModalOpen = false">
              {{ $t('common.cancel') }}
            </button>
            <button type="submit" :disabled="isSubmitting" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {{ $t('common.save') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmModal
      :open="Boolean(pendingDeleteList)"
      :title="$t('priceLists.deleteTitle')"
      :message="pendingDeleteList ? $t('priceLists.deleteMsg', { name: pendingDeleteList.name }) : ''"
      :confirm-text="$t('common.delete')"
      variant="danger"
      @confirm="confirmDeleteList"
      @cancel="pendingDeleteList = null"
    />
  </div>
</template>

<script setup lang="ts">
import { Pencil, Plus, RefreshCw, Trash2, X } from '@lucide/vue'
import {
  getLocalTodayDateString,
} from '~/composables/useProductMaxOptions'
import type {
  CustomerProductPriceDTO,
  PriceAuditLogDTO,
  PriceListDTO,
  PriceListGroup,
  PriceListItemDTO,
} from '~/composables/usePricing'
import type { ProductUnitDTO } from '~/composables/useUnitTypes'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Price Lists',
})

const { t, locale } = useI18n()
const route = useRoute()

useHead({
  title: computed(() => t('priceLists.headTitle')),
})

const {
  priceLists,
  isLoading,
  fetchPriceLists,
  createPriceList,
  updatePriceList,
  deletePriceList,
  fetchPriceListItems,
  upsertPriceListItem,
  deactivatePriceListItem,
  fetchCustomerPrices,
  upsertCustomerProductPrice,
  deactivateCustomerProductPrice,
  fetchPriceAuditLogs,
} = usePricing()
const { customers, fetchCustomers } = useCustomers()
const { maxOptions, fetchMaxOptions } = useProductMaxOptions()
const { fetchProductUnits } = useUnitTypes()

const activeTab = ref<'lists' | 'customer' | 'audit'>('lists')
const selectedPriceListId = ref<number | null>(null)
const showListHistory = ref(false)
const listItems = ref<PriceListItemDTO[]>([])
const customerPrices = ref<CustomerProductPriceDTO[]>([])
const filterCustomerId = ref<number | null>(null)
const auditLogs = ref<PriceAuditLogDTO[]>([])
const pageError = ref('')
const pageSuccess = ref('')
const isSubmitting = ref(false)
const isLoadingAll = computed(() => isLoading.value)

const selectedPriceList = computed(
  () => priceLists.value.find((pl) => pl.id === selectedPriceListId.value) ?? null,
)

function extractApiError(err: unknown, fallback: string): string {
  const e = err as { data?: { message?: string | string[] }; message?: string }
  const msg = e?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return e?.message || fallback
}

async function loadSelectedListItems() {
  if (!selectedPriceListId.value) {
    listItems.value = []
    return
  }
  listItems.value = await fetchPriceListItems(selectedPriceListId.value, showListHistory.value)
}

async function loadCustomerPrices() {
  customerPrices.value = await fetchCustomerPrices(filterCustomerId.value ?? undefined, false)
}

async function loadAll() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchPriceLists(),
      fetchCustomers(),
      fetchMaxOptions(),
    ])
    if (!selectedPriceListId.value && priceLists.value.length > 0) {
      selectedPriceListId.value = priceLists.value[0]!.id
    }
    await Promise.all([
      loadSelectedListItems(),
      loadCustomerPrices(),
      fetchPriceAuditLogs(100).then((logs) => {
        auditLogs.value = logs
      }),
    ])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('priceLists.loadFailed'))
  }
}

onMounted(async () => {
  const qCust = Number(route.query.customer_id)
  if (Number.isInteger(qCust) && qCust > 0) {
    filterCustomerId.value = qCust
    activeTab.value = 'customer'
  }
  await loadAll()
})

async function selectPriceList(id: number) {
  selectedPriceListId.value = id
  await loadSelectedListItems()
}

// Price List Modal
const isListModalOpen = ref(false)
const editingList = ref<PriceListDTO | null>(null)
const pendingDeleteList = ref<PriceListDTO | null>(null)
const listForm = reactive<{
  code: string
  name: string
  customer_group: PriceListGroup
  description: string
  is_default: boolean
}>({
  code: '',
  name: '',
  customer_group: 'custom',
  description: '',
  is_default: false,
})

function openCreateListModal() {
  editingList.value = null
  listForm.code = ''
  listForm.name = ''
  listForm.customer_group = 'custom'
  listForm.description = ''
  listForm.is_default = false
  isListModalOpen.value = true
}

function openEditListModal(pl: PriceListDTO) {
  editingList.value = pl
  listForm.code = pl.code
  listForm.name = pl.name
  listForm.customer_group = pl.customer_group
  listForm.description = pl.description ?? ''
  listForm.is_default = pl.is_default
  isListModalOpen.value = true
}

async function submitListForm() {
  isSubmitting.value = true
  pageError.value = ''
  try {
    if (editingList.value) {
      await updatePriceList(editingList.value.id, {
        code: listForm.code,
        name: listForm.name,
        customer_group: listForm.customer_group,
        description: listForm.description || null,
        is_default: listForm.is_default,
      })
    } else {
      const created = await createPriceList({
        code: listForm.code,
        name: listForm.name,
        customer_group: listForm.customer_group,
        description: listForm.description || null,
        is_default: listForm.is_default,
      })
      selectedPriceListId.value = created.id
    }
    isListModalOpen.value = false
    pageSuccess.value = t('priceLists.savedMsg')
    await loadSelectedListItems()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('priceLists.saveFailed'))
  } finally {
    isSubmitting.value = false
  }
}

async function confirmDeleteList() {
  if (!pendingDeleteList.value) return
  const target = pendingDeleteList.value
  pendingDeleteList.value = null
  try {
    await deletePriceList(target.id)
    if (selectedPriceListId.value === target.id) {
      selectedPriceListId.value = priceLists.value[0]?.id ?? null
      await loadSelectedListItems()
    }
    pageSuccess.value = t('priceLists.deletedMsg')
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('priceLists.deleteFailed'))
  }
}

// Add/Update List Item or Customer Price Modal
const isPriceEntryModalOpen = ref(false)
const priceEntryMode = ref<'list' | 'customer'>('list')
const entryAvailableUnits = ref<ProductUnitDTO[]>([])
const entryForm = reactive<{
  customer_id: number
  product_max_option_id: number
  unit_id: number | null
  selling_price: number
  effective_from: string
  effective_to: string
  note: string
}>({
  customer_id: 0,
  product_max_option_id: 0,
  unit_id: null,
  selling_price: 0,
  effective_from: getLocalTodayDateString(),
  effective_to: '',
  note: '',
})

async function onEntryComboChange() {
  const combo = maxOptions.value.find((m) => m.id === entryForm.product_max_option_id)
  if (!combo) {
    entryAvailableUnits.value = []
    return
  }
  try {
    entryAvailableUnits.value = await fetchProductUnits(combo.product_id)
    if (entryAvailableUnits.value.length > 0 && entryForm.unit_id === null) {
      entryForm.unit_id = entryAvailableUnits.value[0]!.unit_id
    }
  } catch {
    entryAvailableUnits.value = []
  }
}

async function openAddListItemModal() {
  priceEntryMode.value = 'list'
  entryForm.product_max_option_id = maxOptions.value[0]?.id ?? 0
  entryForm.unit_id = null
  entryForm.selling_price = maxOptions.value[0]?.total_price ?? 0
  entryForm.effective_from = getLocalTodayDateString()
  entryForm.effective_to = ''
  entryForm.note = ''
  isPriceEntryModalOpen.value = true
  await onEntryComboChange()
}

async function openCustomerPriceModal() {
  priceEntryMode.value = 'customer'
  entryForm.customer_id = filterCustomerId.value ?? customers.value[0]?.id ?? 0
  entryForm.product_max_option_id = maxOptions.value[0]?.id ?? 0
  entryForm.unit_id = null
  entryForm.selling_price = maxOptions.value[0]?.total_price ?? 0
  entryForm.effective_from = getLocalTodayDateString()
  entryForm.effective_to = ''
  entryForm.note = ''
  isPriceEntryModalOpen.value = true
  await onEntryComboChange()
}

async function submitPriceEntry() {
  isSubmitting.value = true
  pageError.value = ''
  try {
    if (priceEntryMode.value === 'list' && selectedPriceListId.value) {
      await upsertPriceListItem(selectedPriceListId.value, {
        product_max_option_id: entryForm.product_max_option_id,
        unit_id: entryForm.unit_id,
        selling_price: Number(entryForm.selling_price) || 0,
        effective_from: entryForm.effective_from || undefined,
        effective_to: entryForm.effective_to || null,
        reason: entryForm.note || null,
      })
      await loadSelectedListItems()
    } else if (priceEntryMode.value === 'customer') {
      await upsertCustomerProductPrice({
        customer_id: entryForm.customer_id,
        product_max_option_id: entryForm.product_max_option_id,
        unit_id: entryForm.unit_id,
        selling_price: Number(entryForm.selling_price) || 0,
        effective_from: entryForm.effective_from || undefined,
        effective_to: entryForm.effective_to || null,
        note: entryForm.note || null,
      })
      await loadCustomerPrices()
    }
    auditLogs.value = await fetchPriceAuditLogs(100)
    isPriceEntryModalOpen.value = false
    pageSuccess.value = t('priceLists.savedMsg')
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('priceLists.saveFailed'))
  } finally {
    isSubmitting.value = false
  }
}

async function handleDeactivateListItem(itemId: number) {
  await deactivatePriceListItem(itemId)
  await loadSelectedListItems()
  auditLogs.value = await fetchPriceAuditLogs(100)
}

async function handleDeactivateCustomerPrice(id: number) {
  await deactivateCustomerProductPrice(id)
  await loadCustomerPrices()
  auditLogs.value = await fetchPriceAuditLogs(100)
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
