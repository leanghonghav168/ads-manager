<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">
        {{ $t('transferStock.title') }}
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        {{ $t('transferStock.subtitle') }}
      </p>
    </div>

    <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
      <span class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        {{ $t('common.comingSoon') }}
      </span>
      <p class="mt-3 text-sm text-slate-600">
        {{ $t('transferStock.subtitle') }}
      </p>
      <div class="mt-5">
        <NuxtLink
          to="/dashboard/stock/in_stock"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          <span>{{ $t('transferStock.backToStockIn') }}</span>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Transfer Stock',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('transferStock.headTitle')),
})
</script>
