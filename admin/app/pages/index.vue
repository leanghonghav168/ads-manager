<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Dashboard
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Monitor ad spend, campaign delivery, and channel performance.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <select
          v-model="selectedRange"
          aria-label="Date range"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </div>
    </div>

    <section aria-label="Store overview metrics">
      <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <li
          v-for="card in statCards"
          :key="card.id"
          class="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <h4 class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {{ card.title }}
              </h4>
              <p class="mt-2.5 flex items-baseline gap-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                <span>{{ card.value }}</span>
                <span class="text-sm font-medium text-slate-500">{{ card.unit }}</span>
              </p>
            </div>

            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
              :class="card.iconBgClass"
            >
              <component :is="card.icon" class="h-5 w-5" :class="card.iconColorClass" :stroke-width="1.9" />
            </div>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span
              v-for="detail in card.details"
              :key="detail.label"
              class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
              :class="detail.badgeClass"
            >
              <span
                v-if="detail.dotClass"
                class="h-1.5 w-1.5 rounded-full"
                :class="detail.dotClass"
              />
              <span>{{ detail.label }}:</span>
              <strong class="font-semibold tabular-nums">{{ detail.value }}</strong>
            </span>
          </div>
        </li>
      </ul>
    </section>

  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { Boxes, Package, ShoppingBag, Users } from '@lucide/vue'

definePageMeta({
  layout: 'default',
//   middleware: 'auth',
  title: 'Dashboard',
})

useHead({
  title: 'Dashboard | Ads Management',
})

interface StatDetail {
  label: string
  value: number | string
  badgeClass: string
  dotClass?: string
}

interface StatCard {
  id: string
  title: string
  value: number | string
  unit: string
  icon: Component
  iconBgClass: string
  iconColorClass: string
  details: StatDetail[]
}

const statCards: StatCard[] = [
  {
    id: 'total-product',
    title: 'Total Product',
    value: 123,
    unit: 'Products',
    icon: Package,
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-600',
    details: [
      {
        label: 'Status',
        value: 'Active catalog',
        badgeClass: 'bg-indigo-50/80 text-indigo-700',
        dotClass: 'bg-indigo-500',
      },
    ],
  },
  {
    id: 'total-sell',
    title: 'Total Sell',
    value: 123,
    unit: 'Orders',
    icon: ShoppingBag,
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-600',
    details: [
      {
        label: 'Fulfillment',
        value: 'All orders',
        badgeClass: 'bg-emerald-50/80 text-emerald-700',
        dotClass: 'bg-emerald-500',
      },
    ],
  },
  {
    id: 'stock',
    title: 'Stock',
    value: 120,
    unit: 'Available',
    icon: Boxes,
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-600',
    details: [
      {
        label: 'Available',
        value: 120,
        badgeClass: 'bg-emerald-50 text-emerald-700',
        dotClass: 'bg-emerald-500',
      },
      {
        label: 'Out of stock',
        value: 3,
        badgeClass: 'bg-rose-50 text-rose-700',
        dotClass: 'bg-rose-500',
      },
    ],
  },
  {
    id: 'customer',
    title: 'Customer',
    value: 123,
    unit: 'Total',
    icon: Users,
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-600',
    details: [
      {
        label: 'Total',
        value: 123,
        badgeClass: 'bg-slate-100 text-slate-700',
      },
      {
        label: 'Active',
        value: 123,
        badgeClass: 'bg-emerald-50 text-emerald-700',
        dotClass: 'bg-emerald-500',
      },
    ],
  },
]

const selectedRange = ref<'7d' | '30d' | '90d'>('30d')

</script>
