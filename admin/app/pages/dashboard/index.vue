<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('dashboard.title') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('dashboard.subtitle') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isDashboardLoading"
          @click="loadDashboard"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isDashboardLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <select
          v-model="selectedRange"
          :aria-label="$t('dashboard.dateRangeAria')"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
        >
          <option value="7d">{{ $t('dashboard.last7Days') }}</option>
          <option value="30d">{{ $t('dashboard.last30Days') }}</option>
          <option value="90d">{{ $t('dashboard.last90Days') }}</option>
        </select>
      </div>
    </div>

    <!-- Store & Facebook KPI Cards -->
    <section :aria-label="$t('dashboard.metricsAria')">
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

    <!-- Facebook Posts: Likes, Comments, Sells & Direct Reply -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">
            {{ $t('dashboard.fbSectionTitle') }}
          </h2>
          <p class="text-xs text-slate-500">
            {{ $t('dashboard.fbSectionDesc') }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <div class="relative w-full sm:w-56">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="postSearch"
              type="search"
              :placeholder="$t('dashboard.searchPostsPlaceholder')"
              :aria-label="$t('dashboard.searchPostsAria')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
            >
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
            :disabled="isSyncingPage"
            @click="handleSyncPageFeed"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isSyncingPage }" />
            <span>{{ isSyncingPage ? $t('common.syncing') : $t('dashboard.syncPagePosts') }}</span>
          </button>

          <NuxtLink
            to="/dashboard/post/facebook"
            class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <span>{{ $t('dashboard.managePosts') }}</span>
            <ArrowRight class="h-3.5 w-3.5" />
          </NuxtLink>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[840px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('dashboard.colProductPost') }}</th>
              <th class="px-4 py-3.5">{{ $t('dashboard.colFbPage') }}</th>
              <th class="px-4 py-3.5">{{ $t('dashboard.colEngagement') }}</th>
              <th class="px-4 py-3.5">{{ $t('dashboard.colSells') }}</th>
              <th class="w-44 px-5 py-3.5 text-right">{{ $t('dashboard.colAction') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoadingFbPosts && sentFacebookPosts.length === 0">
              <td colspan="5" class="px-5 py-10 text-center text-sm text-slate-500">
                {{ $t('dashboard.loadingPosts') }}
              </td>
            </tr>

            <tr
              v-for="post in filteredSentPosts.slice(0, 10)"
              v-else
              :key="post.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5">
                <p class="font-semibold text-slate-900">{{ post.product_name }}</p>
                <p class="mt-0.5 max-w-xs truncate text-xs text-slate-500" :title="post.message">
                  {{ post.message.replace(/\s+/g, ' ').trim() }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <p class="text-xs font-semibold text-slate-800">
                  {{ post.page_name || post.page_id }}
                </p>
                <p v-if="post.sent_at" class="mt-0.5 text-[11px] text-slate-400">
                  {{ formatDate(post.sent_at) }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <div class="flex flex-wrap items-center gap-1.5 text-xs font-semibold tabular-nums">
                  <span class="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-700">
                    <ThumbsUp class="h-3 w-3" />
                    <span>{{ post.likes_count ?? 0 }}</span>
                  </span>
                  <span class="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
                    <MessageSquare class="h-3 w-3" />
                    <span>{{ post.comments_count ?? 0 }}</span>
                  </span>
                  <span class="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-violet-700">
                    <Share2 class="h-3 w-3" />
                    <span>{{ post.shares_count ?? 0 }}</span>
                  </span>
                </div>
              </td>

              <td class="px-4 py-3.5">
                <p class="text-sm font-bold text-emerald-700 tabular-nums">
                  {{ formatCurrency(post.sell_stats?.revenue ?? 0) }}
                </p>
                <p class="text-[11px] text-slate-500 tabular-nums">
                  {{ $t('dashboard.soldOrders', { sold: post.sell_stats?.units_sold ?? 0, orders: post.sell_stats?.orders_count ?? 0 }) }}
                </p>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    :title="$t('dashboard.previewTitle')"
                    @click="openPreviewModal(post)"
                  >
                    <Eye class="h-3.5 w-3.5" />
                    <span>{{ $t('dashboard.previewBtn') }}</span>
                  </button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    @click="openEngagementModal(post)"
                  >
                    <MessageSquare class="h-3.5 w-3.5" />
                    <span>{{ $t('dashboard.commentsReplyBtn') }}</span>
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoadingFbPosts && filteredSentPosts.length === 0">
              <td colspan="5" class="px-5 py-10 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('dashboard.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('dashboard.emptyDesc') }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Old Post Preview Modal -->
    <PostPreviewModal
      :open="Boolean(previewSummary)"
      platform="facebook"
      :title="previewSummary?.product_name ?? ''"
      :subtitle="previewSummary ? $t('dashboard.logNumber', { id: previewSummary.id }) : ''"
      :author-title="previewSummary?.page_name || previewSummary?.page_id || $t('dashboard.fbPageFallback')"
      :message="previewSummary?.message ?? ''"
      :media="previewMedia"
      :loading="isLoadingPreview"
      :error="previewError"
      :status="previewSummary?.status ?? 'sent'"
      :external-id="previewSummary?.facebook_post_id ?? null"
      :sent-at="previewSummary?.sent_at ?? previewSummary?.created_at ?? null"
      :link="previewSummary?.link ?? null"
      :likes-count="previewSummary?.likes_count"
      :comments-count="previewSummary?.comments_count"
      :shares-count="previewSummary?.shares_count"
      :sell-stats="previewSummary?.sell_stats"
      @close="closePreviewModal"
    />

    <!-- Comments, Likes, Sells & Reply Modal -->
    <FacebookEngagementModal
      :open="Boolean(engagementPost)"
      :post="engagementPost"
      @close="engagementPostId = null"
    />
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import {
  ArrowRight,
  Boxes,
  Eye,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  ThumbsUp,
} from '@lucide/vue'
import type { FacebookPostRecord } from '~/composables/useFacebookPosts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Dashboard',
})

const { t } = useI18n()

useHead({
  title: computed(() => t('dashboard.headTitle')),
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

const { products, isLoading: isLoadingProducts, fetchProducts } = useProducts()
const { maxOptions, isLoading: isLoadingMaxOptions, fetchMaxOptions } = useProductMaxOptions()
const { orders, isLoading: isLoadingOrders, fetchOrders } = useOrders()
const {
  posts: facebookPosts,
  isLoading: isLoadingFbPosts,
  fetchFacebookPosts,
  fetchFacebookPostDetail,
  syncFacebookPagePosts,
} = useFacebookPosts()

const selectedRange = ref<'7d' | '30d' | '90d'>('30d')
const postSearch = ref('')
const engagementPostId = ref<number | null>(null)
const isSyncingPage = ref(false)

const isDashboardLoading = computed(
  () =>
    isLoadingProducts.value ||
    isLoadingMaxOptions.value ||
    isLoadingOrders.value ||
    isLoadingFbPosts.value,
)

const rangeCutoffMs = computed(() => {
  const days = selectedRange.value === '7d' ? 7 : selectedRange.value === '90d' ? 90 : 30
  return Date.now() - days * 24 * 60 * 60 * 1000
})

const ordersInRange = computed(() =>
  orders.value.filter((ord) => {
    if (ord.status === 'cancelled') return false
    const ts = new Date(ord.created_at).getTime()
    return Number.isNaN(ts) || ts >= rangeCutoffMs.value
  }),
)

const totalSellRevenue = computed(() =>
  ordersInRange.value.reduce((sum, ord) => sum + (Number(ord.total) || 0), 0),
)

const totalSellProfit = computed(() =>
  ordersInRange.value.reduce((sum, ord) => sum + (Number(ord.profit) || 0), 0),
)

const totalStockValue = computed(() =>
  maxOptions.value.reduce((sum, item) => sum + (Number(item.stock_value) || 0), 0),
)

const totalUnitsSold = computed(() =>
  ordersInRange.value.reduce(
    (sum, ord) => sum + ord.items.reduce((acc, item) => acc + (Number(item.qty) || 0), 0),
    0,
  ),
)

const stockSummary = computed(() => {
  let availableUnits = 0
  let inStockVariants = 0
  let outOfStockVariants = 0

  for (const prod of products.value) {
    if (prod.max_options?.length) {
      for (const opt of prod.max_options) {
        const stock = Number(opt.stock) || 0
        availableUnits += stock
        if (stock > 0) inStockVariants += 1
        else outOfStockVariants += 1
      }
    }
  }

  return { availableUnits, inStockVariants, outOfStockVariants }
})

const sentFacebookPosts = computed(() =>
  facebookPosts.value.filter((post) => post.status === 'sent' && Boolean(post.facebook_post_id)),
)

const filteredSentPosts = computed(() => {
  const q = postSearch.value.toLowerCase()
  return sentFacebookPosts.value.filter((post) => {
    const ts = new Date(post.sent_at || post.created_at).getTime()
    if (!Number.isNaN(ts) && ts < rangeCutoffMs.value) return false
    if (!q) return true
    return (
      post.product_name.toLowerCase().includes(q) ||
      (post.page_name ?? '').toLowerCase().includes(q) ||
      post.page_id.toLowerCase().includes(q) ||
      post.message.toLowerCase().includes(q)
    )
  })
})

const fbEngagementSummary = computed(() => {
  let likes = 0
  let comments = 0
  let shares = 0
  for (const post of filteredSentPosts.value) {
    likes += post.likes_count ?? 0
    comments += post.comments_count ?? 0
    shares += post.shares_count ?? 0
  }
  return { likes, comments, shares }
})

const engagementPost = computed(
  () => facebookPosts.value.find((item) => item.id === engagementPostId.value) ?? null,
)

function openEngagementModal(post: FacebookPostRecord) {
  engagementPostId.value = post.id
}

const previewSummary = ref<FacebookPostRecord | null>(null)
const previewMedia = ref<string[]>([])
const isLoadingPreview = ref(false)
const previewError = ref('')

async function openPreviewModal(post: FacebookPostRecord) {
  previewSummary.value = post
  previewMedia.value = []
  previewError.value = ''
  isLoadingPreview.value = true

  try {
    const detail = await fetchFacebookPostDetail(post.id)
    previewSummary.value = detail
    previewMedia.value = detail.images ?? []
  } catch (err: unknown) {
    previewError.value =
      err instanceof Error ? err.message : t('dashboard.previewLoadFailed')
  } finally {
    isLoadingPreview.value = false
  }
}

function closePreviewModal() {
  previewSummary.value = null
  previewMedia.value = []
  previewError.value = ''
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

const statCards = computed<StatCard[]>(() => {
  const onSellCount = products.value.filter((p) => p.on_sell).length
  const offSellCount = products.value.length - onSellCount

  return [
    {
      id: 'total-product',
      title: t('dashboard.kpiTotalProduct'),
      value: products.value.length,
      unit: t('dashboard.kpiProductsUnit'),
      icon: Package,
      iconBgClass: 'bg-indigo-50',
      iconColorClass: 'text-indigo-600',
      details: [
        {
          label: t('dashboard.kpiOnSell'),
          value: onSellCount,
          badgeClass: 'bg-emerald-50 text-emerald-700',
          dotClass: 'bg-emerald-500',
        },
        {
          label: t('dashboard.kpiOffSell'),
          value: offSellCount,
          badgeClass: 'bg-slate-100 text-slate-600',
        },
      ],
    },
    {
      id: 'total-sell',
      title: t('dashboard.kpiTotalSell'),
      value: formatCurrency(totalSellRevenue.value),
      unit: t('dashboard.kpiOrdersUnit', { count: ordersInRange.value.length }),
      icon: ShoppingBag,
      iconBgClass: 'bg-emerald-50',
      iconColorClass: 'text-emerald-600',
      details: [
        {
          label: t('dashboard.kpiUnitsSold'),
          value: totalUnitsSold.value,
          badgeClass: 'bg-emerald-50 text-emerald-700',
          dotClass: 'bg-emerald-500',
        },
        {
          label: t('dashboard.kpiProfit'),
          value: formatCurrency(totalSellProfit.value),
          badgeClass:
            totalSellProfit.value >= 0
              ? 'bg-indigo-50 text-indigo-700'
              : 'bg-rose-50 text-rose-700',
          dotClass: totalSellProfit.value >= 0 ? 'bg-indigo-500' : 'bg-rose-500',
        },
      ],
    },
    {
      id: 'stock',
      title: t('dashboard.kpiStock'),
      value: stockSummary.value.availableUnits,
      unit: t('dashboard.kpiAvailableUnit'),
      icon: Boxes,
      iconBgClass: 'bg-amber-50',
      iconColorClass: 'text-amber-600',
      details: [
        {
          label: t('dashboard.kpiInStock'),
          value: stockSummary.value.inStockVariants,
          badgeClass: 'bg-emerald-50 text-emerald-700',
          dotClass: 'bg-emerald-500',
        },
        {
          label: t('dashboard.kpiOutOfStock'),
          value: stockSummary.value.outOfStockVariants,
          badgeClass: 'bg-rose-50 text-rose-700',
          dotClass: 'bg-rose-500',
        },
        {
          label: t('dashboard.kpiStockValue'),
          value: formatCurrency(totalStockValue.value),
          badgeClass: 'bg-amber-50 text-amber-700',
          dotClass: 'bg-amber-500',
        },
      ],
    },
    {
      id: 'fb-engagement',
      title: t('dashboard.kpiFbEngagement'),
      value: fbEngagementSummary.value.likes,
      unit: t('dashboard.kpiLikesUnit'),
      icon: ThumbsUp,
      iconBgClass: 'bg-sky-50',
      iconColorClass: 'text-sky-600',
      details: [
        {
          label: t('dashboard.kpiComments'),
          value: fbEngagementSummary.value.comments,
          badgeClass: 'bg-indigo-50 text-indigo-700',
          dotClass: 'bg-indigo-500',
        },
        {
          label: t('dashboard.kpiShares'),
          value: fbEngagementSummary.value.shares,
          badgeClass: 'bg-violet-50 text-violet-700',
        },
      ],
    },
  ]
})

async function handleSyncPageFeed() {
  isSyncingPage.value = true
  try {
    await syncFacebookPagePosts()
  } catch {
    // non-fatal if Page is not configured yet
  } finally {
    isSyncingPage.value = false
  }
}

async function loadDashboard() {
  await Promise.all([
    fetchProducts().catch(() => {}),
    fetchMaxOptions().catch(() => {}),
    fetchOrders().catch(() => {}),
    fetchFacebookPosts().catch(() => {}),
  ])
}

onMounted(loadDashboard)
</script>
