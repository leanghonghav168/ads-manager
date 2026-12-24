<template>
  <div
    v-if="open && maxOption"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    @click.self="$emit('close')"
  >
    <div class="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <!-- Header -->
      <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div class="min-w-0">
          <h2 class="truncate text-lg font-bold text-slate-900">
            {{ $t('priceTiers.modalTitle') }}
          </h2>
          <p class="mt-0.5 truncate text-xs text-slate-500">
            {{ maxOption.product_name }} · {{ maxOption.label || $t('products.defaultLabel') }}
            <span v-if="hasContainerUnit" class="ml-1 font-semibold text-indigo-600">
              · 1 {{ containerLabel }} = {{ itemsPerUnit }} {{ itemLabel }}
            </span>
          </p>
        </div>

        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          :aria-label="$t('common.close')"
          @click="$emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <form class="space-y-5 px-6 py-5" @submit.prevent="submitPrices">
        <div
          v-if="errorMsg"
          class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          role="alert"
        >
          {{ errorMsg }}
        </div>

        <!-- Reference Cost In + Markup Suggestion Helper -->
        <div class="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2">
          <div class="space-y-1.5 text-xs">
            <p class="font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('priceTiers.referenceCostTitle') }}
            </p>
            <div class="flex items-baseline gap-2">
              <span class="text-slate-600">{{ $t('priceTiers.fifoCostLabel') }}</span>
              <span v-if="refCostPerUnit > 0 || refCostPerItem > 0" class="font-bold text-slate-900 tabular-nums">
                <template v-if="hasContainerUnit">
                  {{ formatCurrency(refCostPerUnit) }} / {{ containerLabel }}
                  <span class="font-normal text-slate-500">({{ formatCurrency4(refCostPerItem) }} / {{ itemLabel }})</span>
                </template>
                <template v-else>
                  {{ formatCurrency4(refCostPerItem) }} / {{ itemLabel }}
                </template>
              </span>
              <span v-else class="text-slate-400">{{ $t('priceTiers.noCostYet') }}</span>
            </div>
            <p v-if="maxOption.stock_value > 0" class="text-[11px] text-slate-500 tabular-nums">
              {{ $t('priceTiers.currentStockValue', { value: formatCurrency(maxOption.stock_value) }) }}
            </p>
          </div>

          <!-- Markup % Suggestion -->
          <div class="space-y-1.5">
            <label for="tier-markup-suggest" class="block text-xs font-semibold text-slate-700">
              {{ $t('priceTiers.markupHelperLabel') }}
            </label>
            <div class="flex items-center gap-2">
              <div class="relative flex-1">
                <input
                  id="tier-markup-suggest"
                  v-model.number="targetMarkupPercent"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="30"
                  class="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-7 pl-3 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                >
                <span class="pointer-events-none absolute top-1.5 right-2.5 text-xs text-slate-400">%</span>
              </div>
              <button
                type="button"
                class="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                :disabled="refCostPerItem <= 0"
                @click="applySuggestedMarkup"
              >
                {{ $t('priceTiers.applySuggestedBtn') }}
              </button>
            </div>
            <p v-if="refCostPerItem > 0" class="text-[11px] text-slate-500 tabular-nums">
              {{
                $t('priceTiers.suggestedPreview', {
                  price: hasContainerUnit ? formatCurrency(suggestedBoxPrice) : formatCurrency4(suggestedItemPrice),
                })
              }}
            </p>
          </div>
        </div>

        <!-- Customer Tier Grid -->
        <div class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full border-collapse text-left text-xs">
            <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th class="px-4 py-3">{{ $t('priceTiers.colTier') }}</th>
                <th v-if="hasContainerUnit" class="px-4 py-3">
                  {{ $t('priceTiers.colBoxPrice', { unit: containerLabel }) }}
                </th>
                <th class="px-4 py-3">
                  {{ $t('priceTiers.colItemPrice', { item: itemLabel }) }}
                </th>
                <th class="px-4 py-3 text-right">{{ $t('priceTiers.colProfitMargin') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="row in tierRows" :key="row.tier" class="hover:bg-slate-50/60">
                <td class="px-4 py-3.5 whitespace-nowrap">
                  <div class="flex items-center gap-2">
                    <span
                      class="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      :class="row.badgeClass"
                    >
                      {{ row.label }}
                    </span>
                  </div>
                  <p class="mt-1 text-[11px] text-slate-400">
                    {{ row.hint }}
                  </p>
                </td>

                <td v-if="hasContainerUnit" class="px-4 py-3.5">
                  <div class="space-y-1">
                    <input
                      v-model="boxInputs[row.tier]"
                      type="number"
                      min="0"
                      step="0.01"
                      :placeholder="row.tier === 'walk_in' ? '0.00' : inheritBoxPlaceholder"
                      class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                    >
                    <p
                      v-if="row.tier !== 'walk_in' && !boxInputs[row.tier]"
                      class="text-[10px] text-slate-400"
                    >
                      {{ $t('priceTiers.inheritsWalkIn') }}
                    </p>
                  </div>
                </td>

                <td class="px-4 py-3.5">
                  <div class="space-y-1">
                    <input
                      v-model="itemInputs[row.tier]"
                      type="number"
                      min="0"
                      step="0.01"
                      :placeholder="row.tier === 'walk_in' ? '0.00' : inheritItemPlaceholder"
                      class="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                    >
                    <p
                      v-if="row.tier !== 'walk_in' && !itemInputs[row.tier]"
                      class="text-[10px] text-slate-400"
                    >
                      {{ $t('priceTiers.inheritsWalkIn') }}
                    </p>
                  </div>
                </td>

                <td class="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                  <template v-if="refCostForCompare > 0">
                    <p
                      class="text-xs font-bold"
                      :class="
                        tierProfit(row.tier) < 0
                          ? 'text-rose-600'
                          : tierMargin(row.tier) < 10
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                      "
                    >
                      {{ tierProfit(row.tier) >= 0 ? '+' : '' }}{{ formatCurrency(tierProfit(row.tier)) }}
                      ({{ tierMargin(row.tier).toFixed(1) }}%)
                    </p>
                    <p
                      v-if="tierProfit(row.tier) < 0"
                      class="mt-0.5 text-[10px] font-semibold text-rose-600"
                    >
                      {{ $t('priceTiers.belowCostWarning') }}
                    </p>
                  </template>
                  <span v-else class="text-slate-400">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p class="text-[11px] text-slate-500">
          {{ $t('priceTiers.inheritNote') }}
        </p>

        <!-- Actions -->
        <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            @click="$emit('close')"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="submit"
            :disabled="isSaving"
            class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {{ isSaving ? $t('common.saving') : $t('priceTiers.savePricesBtn') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { X } from '@lucide/vue'
import type { CustomerTier } from '~/composables/useCustomers'
import type { ProductMaxOptionDTO } from '~/composables/useProductMaxOptions'

const props = defineProps<{
  open: boolean
  maxOption: ProductMaxOptionDTO | null
}>()

const emit = defineEmits<{
  close: []
  saved: [updated: ProductMaxOptionDTO]
}>()

const { t } = useI18n()
const { updatePriceTiers } = useProductMaxOptions()

const isSaving = ref(false)
const errorMsg = ref('')
const targetMarkupPercent = ref(30)

const boxInputs = reactive<Record<CustomerTier, string>>({
  walk_in: '',
  normal: '',
  special: '',
})
const itemInputs = reactive<Record<CustomerTier, string>>({
  walk_in: '',
  normal: '',
  special: '',
})

const itemsPerUnit = computed(() => Math.max(1, props.maxOption?.items_per_unit ?? 1))
const hasContainerUnit = computed(() => itemsPerUnit.value > 1)
const containerLabel = computed(() => props.maxOption?.unit_name || t('expiry.boxFallback'))
const itemLabel = computed(() => props.maxOption?.item_unit_name || t('expiry.pieceFallback'))

const refCostPerItem = computed(
  () => props.maxOption?.fifo_cost_per_item || props.maxOption?.latest_cost_per_item || 0,
)
const refCostPerUnit = computed(
  () => props.maxOption?.fifo_cost_per_unit || props.maxOption?.latest_cost_per_unit || 0,
)
const refCostForCompare = computed(() =>
  hasContainerUnit.value ? refCostPerUnit.value : refCostPerItem.value,
)

const suggestedItemPrice = computed(() => {
  const markup = Math.max(0, Number(targetMarkupPercent.value) || 0)
  return refCostPerItem.value * (1 + markup / 100)
})
const suggestedBoxPrice = computed(() => {
  const markup = Math.max(0, Number(targetMarkupPercent.value) || 0)
  return refCostPerUnit.value * (1 + markup / 100)
})

function applySuggestedMarkup() {
  if (hasContainerUnit.value && refCostPerUnit.value > 0) {
    boxInputs.walk_in = suggestedBoxPrice.value.toFixed(2)
  }
  if (refCostPerItem.value > 0) {
    itemInputs.walk_in = suggestedItemPrice.value.toFixed(2)
  }
}

watch(
  () => [props.open, props.maxOption] as const,
  ([isOpen, opt]) => {
    errorMsg.value = ''
    if (!isOpen || !opt) return

    const rp = opt.resolved_prices
    for (const tier of ['walk_in', 'normal', 'special'] as const) {
      const entry = rp?.[tier]
      if (tier === 'walk_in') {
        boxInputs[tier] = entry ? String(entry.box_price) : ''
        itemInputs[tier] = entry ? String(entry.item_price) : String(opt.total_price ?? '')
      } else {
        boxInputs[tier] =
          entry?.raw_box_price !== null && entry?.raw_box_price !== undefined
            ? String(entry.raw_box_price)
            : ''
        itemInputs[tier] =
          entry?.raw_item_price !== null && entry?.raw_item_price !== undefined
            ? String(entry.raw_item_price)
            : ''
      }
    }
  },
  { immediate: true },
)

const tierRows = computed(() => [
  {
    tier: 'walk_in' as CustomerTier,
    label: t('customers.tierWalkIn'),
    hint: t('priceTiers.walkInHint'),
    badgeClass: 'bg-slate-100 text-slate-700',
  },
  {
    tier: 'normal' as CustomerTier,
    label: t('customers.tierNormal'),
    hint: t('priceTiers.normalHint'),
    badgeClass: 'bg-sky-50 text-sky-700',
  },
  {
    tier: 'special' as CustomerTier,
    label: t('customers.tierSpecial'),
    hint: t('priceTiers.specialHint'),
    badgeClass: 'bg-amber-50 text-amber-800',
  },
])

function parseNullable(raw: string): number | null {
  const trimmed = String(raw ?? '').trim()
  if (trimmed === '') return null
  const num = Number(trimmed)
  return Number.isFinite(num) && num >= 0 ? num : null
}

const walkInBoxResolved = computed(() => {
  const box = parseNullable(boxInputs.walk_in)
  const item = parseNullable(itemInputs.walk_in)
  if (box !== null) return box
  if (item !== null) return hasContainerUnit.value ? item * itemsPerUnit.value : item
  return 0
})

const walkInItemResolved = computed(() => {
  const item = parseNullable(itemInputs.walk_in)
  const box = parseNullable(boxInputs.walk_in)
  if (item !== null) return item
  if (box !== null && hasContainerUnit.value) return box / itemsPerUnit.value
  return 0
})

const inheritBoxPlaceholder = computed(() => walkInBoxResolved.value.toFixed(2))
const inheritItemPlaceholder = computed(() => walkInItemResolved.value.toFixed(2))

function effectiveComparePrice(tier: CustomerTier): number {
  if (!hasContainerUnit.value) {
    const item = parseNullable(itemInputs[tier])
    return item !== null ? item : walkInItemResolved.value
  }
  const box = parseNullable(boxInputs[tier])
  if (box !== null) return box
  const item = parseNullable(itemInputs[tier])
  if (item !== null) return item * itemsPerUnit.value
  return walkInBoxResolved.value
}

function tierProfit(tier: CustomerTier): number {
  return effectiveComparePrice(tier) - refCostForCompare.value
}

function tierMargin(tier: CustomerTier): number {
  const sell = effectiveComparePrice(tier)
  if (sell <= 0) return -100
  return ((sell - refCostForCompare.value) / sell) * 100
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

async function submitPrices() {
  if (!props.maxOption) return
  errorMsg.value = ''
  isSaving.value = true
  try {
    const updated = await updatePriceTiers(props.maxOption.id, [
      {
        customer_tier: 'walk_in',
        box_price: hasContainerUnit.value ? parseNullable(boxInputs.walk_in) : null,
        item_price: parseNullable(itemInputs.walk_in),
      },
      {
        customer_tier: 'normal',
        box_price: hasContainerUnit.value ? parseNullable(boxInputs.normal) : null,
        item_price: parseNullable(itemInputs.normal),
      },
      {
        customer_tier: 'special',
        box_price: hasContainerUnit.value ? parseNullable(boxInputs.special) : null,
        item_price: parseNullable(itemInputs.special),
      },
    ])
    emit('saved', updated)
  } catch (err: unknown) {
    const fetchErr = err as { data?: { message?: string | string[] }; statusMessage?: string }
    const msg = fetchErr?.data?.message
    errorMsg.value = Array.isArray(msg)
      ? msg[0] || t('priceTiers.saveFailed')
      : msg || fetchErr?.statusMessage || t('priceTiers.saveFailed')
  } finally {
    isSaving.value = false
  }
}
</script>
