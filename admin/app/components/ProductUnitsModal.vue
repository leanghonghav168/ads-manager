<template>
  <div
    v-if="open && product"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
    @click.self="$emit('close')"
  >
    <div class="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-start justify-between border-b border-slate-200 px-6 py-4">
        <div>
          <h2 class="text-base font-bold text-slate-900">
            {{ $t('productUnits.modalTitle', { name: product.name }) }}
          </h2>
          <p class="mt-0.5 text-xs text-slate-500">{{ $t('productUnits.modalSubtitle') }}</p>
        </div>

        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          @click="$emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <form class="space-y-4 p-6" @submit.prevent="submitUnits">
        <div
          v-if="errorMsg"
          class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          role="alert"
        >
          {{ errorMsg }}
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full border-collapse text-left text-xs">
            <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th class="px-3 py-2.5">{{ $t('priceLists.colUnit') }}</th>
                <th class="px-3 py-2.5">{{ $t('productUnits.colConversion') }}</th>
                <th class="px-3 py-2.5 text-center">{{ $t('productUnits.colBaseUnit') }}</th>
                <th class="px-3 py-2.5 text-center">{{ $t('productUnits.colPurchaseDef') }}</th>
                <th class="px-3 py-2.5 text-center">{{ $t('productUnits.colSellDef') }}</th>
                <th class="px-3 py-2.5">{{ $t('products.barcodeLabel') }}</th>
                <th class="px-3 py-2.5 text-right">{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="(row, idx) in rows" :key="idx">
                <td class="px-3 py-2">
                  <select
                    v-model.number="row.unit_id"
                    required
                    class="w-32 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option v-for="u in unitNames" :key="u.id" :value="u.id">{{ u.name }}</option>
                  </select>
                </td>
                <td class="px-3 py-2">
                  <input
                    v-model.number="row.conversion_to_base"
                    type="number"
                    min="1"
                    step="1"
                    :disabled="row.is_base_unit"
                    class="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-bold tabular-nums disabled:bg-slate-100"
                  >
                </td>
                <td class="px-3 py-2 text-center">
                  <input
                    type="radio"
                    name="base_unit_idx"
                    :checked="row.is_base_unit"
                    @change="setBaseUnit(idx)"
                  >
                </td>
                <td class="px-3 py-2 text-center">
                  <input v-model="row.is_default_purchase" type="checkbox">
                </td>
                <td class="px-3 py-2 text-center">
                  <input v-model="row.is_default_sell" type="checkbox">
                </td>
                <td class="px-3 py-2">
                  <input
                    v-model.trim="row.barcode"
                    type="text"
                    placeholder="Optional"
                    class="w-28 rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs"
                  >
                </td>
                <td class="px-3 py-2 text-right">
                  <button
                    v-if="rows.length > 1"
                    type="button"
                    class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    @click="rows.splice(idx, 1)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          @click="addRow"
        >
          <Plus class="h-3.5 w-3.5" />
          <span>{{ $t('productUnits.addUnitRow') }}</span>
        </button>

        <div class="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            @click="$emit('close')"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="submit"
            :disabled="isSaving"
            class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {{ isSaving ? $t('common.saving') : $t('common.save') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Plus, Trash2, X } from '@lucide/vue'
import type { ProductDTO } from '~/composables/useProducts'

const props = defineProps<{
  open: boolean
  product: ProductDTO | null
}>()

const emit = defineEmits<{
  close: []
  saved: []
}>()

const { t } = useI18n()
const { unitNames, fetchUnitNames } = useUnitNames()
const { fetchProductUnits, upsertProductUnits } = useUnitTypes()

const rows = ref<
  Array<{
    unit_id: number
    conversion_to_base: number
    is_base_unit: boolean
    is_default_purchase: boolean
    is_default_sell: boolean
    barcode: string
    is_active: boolean
  }>
>([])
const isSaving = ref(false)
const errorMsg = ref('')

watch(
  () => [props.open, props.product?.id] as const,
  async ([isOpen, prodId]) => {
    if (!isOpen || !prodId) return
    errorMsg.value = ''
    try {
      if (unitNames.value.length === 0) await fetchUnitNames()
      const existing = await fetchProductUnits(prodId)
      const fallbackUnitId = unitNames.value[0]?.id ?? 1
      rows.value = existing.map((u, idx) => ({
        unit_id: u.unit_id ?? fallbackUnitId,
        conversion_to_base: Math.max(1, u.conversion_to_base),
        is_base_unit: existing.length === 1 ? true : u.is_base_unit || idx === 0,
        is_default_purchase: u.is_default_purchase,
        is_default_sell: u.is_default_sell,
        barcode: u.barcode ?? '',
        is_active: u.is_active,
      }))
    } catch (err: unknown) {
      errorMsg.value = err instanceof Error ? err.message : t('productUnits.loadFailed')
    }
  },
)

function setBaseUnit(targetIdx: number) {
  rows.value.forEach((r, i) => {
    r.is_base_unit = i === targetIdx
    if (i === targetIdx) r.conversion_to_base = 1
  })
}

function addRow() {
  const used = new Set(rows.value.map((r) => r.unit_id))
  const nextUnit = unitNames.value.find((u) => !used.has(u.id)) ?? unitNames.value[0]
  rows.value.push({
    unit_id: nextUnit?.id ?? 1,
    conversion_to_base: 12,
    is_base_unit: false,
    is_default_purchase: false,
    is_default_sell: false,
    barcode: '',
    is_active: true,
  })
}

async function submitUnits() {
  if (!props.product) return
  isSaving.value = true
  errorMsg.value = ''
  try {
    await upsertProductUnits(
      props.product.id,
      rows.value.map((r) => ({
        unit_id: Number(r.unit_id),
        conversion_to_base: r.is_base_unit ? 1 : Math.max(1, Number(r.conversion_to_base) || 1),
        is_base_unit: r.is_base_unit,
        is_default_purchase: r.is_default_purchase,
        is_default_sell: r.is_default_sell,
        barcode: r.barcode.trim() || null,
        is_active: true,
      })),
    )
    emit('saved')
  } catch (err: unknown) {
    const e = err as { data?: { message?: string }; message?: string }
    errorMsg.value = e?.data?.message || e?.message || t('productUnits.saveFailed')
  } finally {
    isSaving.value = false
  }
}
</script>
