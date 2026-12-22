<template>
  <div
    class="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
  >
    <!-- Summary & Page Size -->
    <div class="flex flex-wrap items-center gap-3 text-xs text-slate-500">
      <span>
        {{ $t('pagination.showing') }}
        <span class="font-semibold text-slate-700 tabular-nums">{{ startItem }}</span>
        –
        <span class="font-semibold text-slate-700 tabular-nums">{{ endItem }}</span>
        {{ $t('pagination.of') }}
        <span class="font-semibold text-slate-700 tabular-nums">{{ totalItems }}</span>
      </span>

      <label class="inline-flex items-center gap-1.5">
        <span>{{ $t('pagination.rows') }}</span>
        <select
          :value="pageSize"
          :aria-label="$t('pagination.rowsPerPage')"
          class="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none"
          @change="onPageSizeChange"
        >
          <option v-for="size in pageSizeOptions" :key="size" :value="size">
            {{ size }}
          </option>
        </select>
      </label>
    </div>

    <!-- Page Controls -->
    <nav class="flex items-center gap-1" :aria-label="$t('pagination.ariaLabel')">
      <button
        type="button"
        class="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="page <= 1"
        :aria-label="$t('pagination.prevAria')"
        @click="goToPage(page - 1)"
      >
        <ChevronLeft class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">{{ $t('pagination.prev') }}</span>
      </button>

      <template v-for="(entry, idx) in visiblePages" :key="`${entry}-${idx}`">
        <span
          v-if="entry === '...'"
          class="inline-flex h-8 w-7 items-center justify-center text-xs text-slate-400 select-none"
        >
          ...
        </span>
        <button
          v-else
          type="button"
          class="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition tabular-nums"
          :class="
            entry === page
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          "
          :aria-current="entry === page ? 'page' : undefined"
          @click="goToPage(entry)"
        >
          {{ entry }}
        </button>
      </template>

      <button
        type="button"
        class="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="page >= totalPages"
        :aria-label="$t('pagination.nextAria')"
        @click="goToPage(page + 1)"
      >
        <span class="hidden sm:inline">{{ $t('pagination.next') }}</span>
        <ChevronRight class="h-3.5 w-3.5" />
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    page: number
    pageSize: number
    totalItems: number
    pageSizeOptions?: number[]
  }>(),
  {
    pageSizeOptions: () => [5, 10, 20, 50],
  },
)

const emit = defineEmits<{
  'update:page': [value: number]
  'update:pageSize': [value: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.totalItems / props.pageSize)))

const startItem = computed(() => {
  if (props.totalItems === 0) return 0
  return (props.page - 1) * props.pageSize + 1
})

const endItem = computed(() => {
  if (props.totalItems === 0) return 0
  return Math.min(props.totalItems, props.page * props.pageSize)
})

const visiblePages = computed<Array<number | '...'>>(() => {
  const total = totalPages.value
  const current = props.page

  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages: Array<number | '...'> = [1]
  if (current > 3) pages.push('...')

  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let i = start; i <= end; i += 1) {
    pages.push(i)
  }

  if (current < total - 2) pages.push('...')
  pages.push(total)
  return pages
})

function goToPage(target: number) {
  if (target < 1 || target > totalPages.value || target === props.page) return
  emit('update:page', target)
}

function onPageSizeChange(event: Event) {
  const select = event.target as HTMLSelectElement
  const nextSize = Number(select.value)
  if (!Number.isNaN(nextSize) && nextSize > 0) {
    emit('update:pageSize', nextSize)
  }
}
</script>
