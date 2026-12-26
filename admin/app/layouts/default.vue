<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <!-- Mobile backdrop -->
    <div
      v-if="isSidebarOpen && !isSidebarHidden"
      class="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
      aria-hidden="true"
      @click="isSidebarOpen = false"
    />

    <!-- Sidebar (Position Fixed) -->
    <aside
      v-if="!isSidebarHidden"
      class="fixed inset-y-0 left-0 z-40 flex h-dvh w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:translate-x-0"
      :class="isSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
      :aria-label="$t('nav.workspace')"
    >
      <!-- Brand -->
      <div class="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
        <NuxtLink to="/dashboard" class="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="Ads Manager logo" class="h-9 w-9 shrink-0" />
          <div class="leading-tight">
            <p class="text-sm font-bold text-slate-900">{{ $t('common.appName') }}</p>
            <p class="text-[11px] font-medium text-slate-500">{{ $t('common.adminConsole') }}</p>
          </div>
        </NuxtLink>

        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          :aria-label="$t('common.closeNavigation')"
          @click="isSidebarOpen = false"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Navigation -->
      <nav class="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p class="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {{ $t('nav.workspace') }}
        </p>

        <template v-for="item in navItems" :key="item.id">
          <!-- Item with Submenu -->
          <div v-if="item.children?.length">
            <button
              type="button"
              class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition"
              :class="
                isParentActive(item)
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              "
              :aria-expanded="Boolean(openMenus[item.id])"
              @click="toggleMenu(item.id)"
            >
              <span
                class="flex h-5 w-5 shrink-0 items-center justify-center"
                :class="isParentActive(item) ? 'text-indigo-600' : 'text-slate-400'"
              >
                <component :is="item.icon" class="h-5 w-5" :stroke-width="1.8" />
              </span>
              <span class="flex-1 text-left">{{ item.label }}</span>
              <ChevronDown
                class="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200"
                :class="{ 'rotate-180 text-indigo-600': openMenus[item.id] }"
              />
            </button>

            <div
              v-show="openMenus[item.id]"
              class="mt-1 ml-5 space-y-1 border-l border-slate-200 pl-3"
            >
              <template v-for="child in item.children" :key="child.id">
                <NuxtLink
                  v-if="child.to"
                  :to="child.to"
                  class="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition"
                  :class="
                    route.path === child.to
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  "
                >
                  <component
                    :is="child.icon"
                    v-if="child.icon"
                    class="h-4 w-4 shrink-0"
                    :stroke-width="1.8"
                  />
                  <span class="flex-1">{{ child.label }}</span>
                </NuxtLink>

                <div
                  v-else
                  class="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-400 cursor-not-allowed select-none"
                  :title="$t('common.comingSoon')"
                >
                  <component
                    :is="child.icon"
                    v-if="child.icon"
                    class="h-4 w-4 shrink-0 text-slate-300"
                    :stroke-width="1.8"
                  />
                  <span class="flex-1">{{ child.label }}</span>
                  <span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                    {{ $t('common.soon') }}
                  </span>
                </div>
              </template>
            </div>
          </div>

          <!-- Single Link -->
          <NuxtLink
            v-else-if="item.to"
            :to="item.to"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition"
            :class="
              route.path === item.to
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            "
          >
            <span
              class="flex h-5 w-5 shrink-0 items-center justify-center"
              :class="route.path === item.to ? 'text-indigo-600' : 'text-slate-400'"
            >
              <component :is="item.icon" class="h-5 w-5" :stroke-width="1.8" />
            </span>
            <span class="flex-1">{{ item.label }}</span>
          </NuxtLink>

          <!-- Disabled Single Item -->
          <div
            v-else
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 cursor-not-allowed select-none"
            :title="$t('common.comingSoon')"
          >
            <span class="flex h-5 w-5 shrink-0 items-center justify-center text-slate-300">
              <component :is="item.icon" class="h-5 w-5" :stroke-width="1.8" />
            </span>
            <span class="flex-1">{{ item.label }}</span>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              {{ $t('common.soon') }}
            </span>
          </div>
        </template>
      </nav>

      <!-- User Footer -->
      <div class="shrink-0 border-t border-slate-200 p-3">
        <div class="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5">
          <img
            v-if="user?.image"
            :src="user.image"
            :alt="user.name"
            class="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
          >
          <div
            v-else
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold uppercase text-indigo-700"
          >
            {{ userInitials }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-slate-900">
              {{ user?.name || $t('common.adminUser') }}
            </p>
            <p class="truncate text-xs text-slate-500">
              @{{ user?.username || 'admin' }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
            :title="$t('common.signOut')"
            :aria-label="$t('common.signOut')"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Main column -->
    <div
      class="flex min-h-screen min-w-0 flex-col"
      :class="{ 'lg:pl-64': !isSidebarHidden }"
    >
      <!-- Top Bar -->
      <header class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
        <div class="flex items-center gap-3 min-w-0">
          <button
            v-if="!isSidebarHidden"
            type="button"
            class="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            :aria-label="$t('common.openNavigation')"
            @click="isSidebarOpen = true"
          >
            <Menu class="h-5 w-5" />
          </button>

          <NuxtLink
            v-else
            to="/dashboard"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            <span>{{ $t('common.backToAdmin') }}</span>
          </NuxtLink>

          <div class="flex items-center gap-2 text-sm min-w-0">
            <span class="font-medium text-slate-400 shrink-0">{{ $t('common.admin') }}</span>
            <span class="text-slate-300 shrink-0">/</span>
            <span class="font-semibold text-slate-900 truncate">{{ pageTitle }}</span>
          </div>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <LanguageSwitcher />

          <span class="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {{ $t('common.systemLive') }}
          </span>

          <button
            v-if="isSellPage"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs transition"
            :class="
              isSellCartOpen
                ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            "
            @click="isSellCartOpen = !isSellCartOpen"
          >
            <ShoppingCart class="h-3.5 w-3.5" />
            <span>{{ isSellCartOpen ? $t('common.hideCart') : $t('common.openCart') }}</span>
            <span
              class="rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
              :class="isSellCartOpen ? 'bg-indigo-600 text-white' : 'bg-white/20 text-white'"
            >
              {{ sellCartCount }}
            </span>
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            @click="handleLogout"
          >
            {{ $t('common.signOut') }}
          </button>
        </div>
      </header>

      <!-- Page Content -->
      <main class="flex-1 p-4 sm:p-6 lg:p-8">
        <div :class="isSidebarHidden ? 'mx-auto w-full max-w-[1600px]' : 'mx-auto max-w-7xl'">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import {
  ArrowLeft,
  ChevronDown,
  Image,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  ShoppingCart,
  UserCog,
  X,
} from '@lucide/vue'

interface NavSubItem {
  id: string
  label: string
  to: string | null
  icon?: Component
}

interface NavItem {
  id: string
  label: string
  to?: string | null
  icon: Component
  children?: NavSubItem[]
}

const { t } = useI18n()
const route = useRoute()
const { user, logout } = useAuth()

const isSidebarOpen = ref(false)
const isSellPage = computed(
  () => route.path === '/dashboard/sell' || route.path === '/dashboard/sell/',
)
const isSidebarHidden = computed(
  () => isSellPage.value || route.meta.hideSidebar === true,
)
const isSellCartOpen = useState<boolean>('sell_cart_open', () => false)
const sellCartCount = useState<number>('sell_cart_count', () => 0)
const openMenus = reactive<Record<string, boolean>>({})

const navItems = computed<NavItem[]>(() => [
  {
    id: 'dashboard',
    label: t('nav.dashboard'),
    to: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'product',
    label: t('nav.productGroup'),
    icon: Megaphone,
    children: [
      { id: 'category', label: t('nav.category'), to: '/dashboard/product/category' },
      { id: 'product', label: t('nav.product'), to: '/dashboard/product' },
      { id: 'option', label: t('nav.option'), to: '/dashboard/product/option' },
      { id: 'unit_name', label: t('nav.unitName'), to: '/dashboard/product/unit_name' },
      { id: 'unit_type', label: t('nav.unitType'), to: '/dashboard/product/unit_type' },
    ],
  },
  {
    id: 'stock',
    label: t('nav.stockGroup'),
    icon: Image,
    children: [
      { id: 'in_stock', label: t('nav.stockIn'), to: '/dashboard/stock/in_stock' },
      { id: 'stock_movements', label: t('nav.stockMovements'), to: '/dashboard/stock/movements' },
      { id: 'trash_stock', label: t('nav.stockTrash'), to: '/dashboard/stock/trash' },
      { id: 'transfer_stock', label: t('nav.transferStock'), to: null },
    ],
  },
  {
    id: 'post',
    label: t('nav.postGroup'),
    icon: Image,
    children: [
      { id: 'social_hub', label: t('nav.socialHub'), to: '/dashboard/post' },
      { id: 'telegram_post', label: t('nav.telegramPost'), to: '/dashboard/post/telegram' },
      { id: 'telegram_chat', label: t('nav.telegramChat'), to: '/dashboard/post/telegram_chat' },
      { id: 'facebook_post', label: t('nav.facebookPost'), to: '/dashboard/post/facebook' },
      { id: 'facebook_live', label: t('nav.facebookLive'), to: '/dashboard/post/facebook_live' },
      { id: 'facebook_chat', label: t('nav.facebookChat'), to: '/dashboard/post/facebook_chat' },
    ],
  },
  {
    id: 'sell',
    label: t('nav.sellGroup'),
    icon: ShoppingCart,
    children: [
      { id: 'pos_sell', label: t('nav.posSell'), to: '/dashboard/sell' },
      { id: 'order_history', label: t('nav.orderHistory'), to: '/dashboard/sell/history' },
      { id: 'profit_report', label: t('nav.profitReport'), to: '/dashboard/sell/profit' },
      { id: 'price_lists', label: t('nav.priceLists'), to: '/dashboard/sell/price_lists' },
      { id: 'customers', label: t('nav.customers'), to: '/dashboard/customer' },
    ],
  },
  {
    id: 'user',
    label: t('nav.userGroup'),
    icon: UserCog,
    children: [
      { id: 'user_list', label: t('nav.userList'), to: '/dashboard/user' },
    ],
  },
  {
    id: 'settings',
    label: t('nav.settingsGroup'),
    icon: Settings,
    children: [
      { id: 'telegram_bot', label: t('nav.telegramBot'), to: '/dashboard/settings/telegram' },
      { id: 'facebook_page', label: t('nav.facebookPage'), to: '/dashboard/settings/facebook' },
      { id: 'general', label: t('nav.general'), to: null },
      { id: 'team_roles', label: t('nav.teamRoles'), to: null },
      { id: 'billing', label: t('nav.billing'), to: null },
    ],
  },
])

function toggleMenu(id: string) {
  openMenus[id] = !openMenus[id]
}

function isParentActive(item: NavItem): boolean {
  return Boolean(item.children?.some((child) => child.to && route.path === child.to))
}

function syncOpenMenus() {
  for (const item of navItems.value) {
    if (isParentActive(item)) {
      openMenus[item.id] = true
    }
  }
}

const routeTitleKeyMap: Record<string, string> = {
  '/dashboard': 'nav.dashboard',
  '/dashboard/product': 'nav.product',
  '/dashboard/product/category': 'nav.category',
  '/dashboard/product/option': 'nav.option',
  '/dashboard/product/max_option': 'nav.maxOption',
  '/dashboard/product/unit_name': 'nav.unitName',
  '/dashboard/product/unit_type': 'nav.unitType',
  '/dashboard/stock/in_stock': 'nav.stockIn',
  '/dashboard/stock/movements': 'nav.stockMovements',
  '/dashboard/stock/trash': 'nav.stockTrash',
  '/dashboard/stock/transfter_stock': 'nav.transferStock',
  '/dashboard/post': 'nav.socialHub',
  '/dashboard/post/telegram': 'nav.telegramPost',
  '/dashboard/post/telegram_chat': 'nav.telegramChat',
  '/dashboard/post/facebook': 'nav.facebookPost',
  '/dashboard/post/facebook_live': 'nav.facebookLive',
  '/dashboard/post/facebook_chat': 'nav.facebookChat',
  '/dashboard/sell': 'nav.posSell',
  '/dashboard/sell/history': 'nav.orderHistory',
  '/dashboard/sell/profit': 'nav.profitReport',
  '/dashboard/sell/price_lists': 'nav.priceLists',
  '/dashboard/customer': 'nav.customers',
  '/dashboard/user': 'nav.userList',
  '/dashboard/settings/telegram': 'nav.telegramBot',
  '/dashboard/settings/facebook': 'nav.facebookPage',
}

const pageTitle = computed(() => {
  const normalized = route.path.replace(/\/+$/, '') || '/dashboard'
  const key = routeTitleKeyMap[normalized]
  if (key) return t(key)
  return t('nav.workspace')
})

const userInitials = computed(() => {
  const name = user.value?.name || user.value?.username || 'A'
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
})

watch(
  () => route.fullPath,
  () => {
    isSidebarOpen.value = false
    syncOpenMenus()
  },
  { immediate: true },
)

async function handleLogout() {
  await logout()
}
</script>
