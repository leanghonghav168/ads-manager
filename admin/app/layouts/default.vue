<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 lg:flex">
    <!-- Mobile backdrop -->
    <div
      v-if="isSidebarOpen && !isSidebarHidden"
      class="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
      aria-hidden="true"
      @click="isSidebarOpen = false"
    />

    <!-- Sidebar -->
    <aside
      v-if="!isSidebarHidden"
      class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0"
      :class="isSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
      aria-label="Sidebar navigation"
    >
      <!-- Brand -->
      <div class="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <NuxtLink to="/dashboard" class="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="Ads Manager logo" class="h-9 w-9 shrink-0" />
          <div class="leading-tight">
            <p class="text-sm font-bold text-slate-900">Ads Manager</p>
            <p class="text-[11px] font-medium text-slate-500">Admin Console</p>
          </div>
        </NuxtLink>

        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation"
          @click="isSidebarOpen = false"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p class="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>

        <template v-for="item in navItems" :key="item.label">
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
              :aria-expanded="Boolean(openMenus[item.label])"
              @click="toggleMenu(item.label)"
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
                :class="{ 'rotate-180 text-indigo-600': openMenus[item.label] }"
              />
            </button>

            <div
              v-show="openMenus[item.label]"
              class="mt-1 ml-5 space-y-1 border-l border-slate-200 pl-3"
            >
              <template v-for="child in item.children" :key="child.label">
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
                  title="Coming soon"
                >
                  <component
                    :is="child.icon"
                    v-if="child.icon"
                    class="h-4 w-4 shrink-0 text-slate-300"
                    :stroke-width="1.8"
                  />
                  <span class="flex-1">{{ child.label }}</span>
                  <span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                    Soon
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
            title="Coming soon"
          >
            <span class="flex h-5 w-5 shrink-0 items-center justify-center text-slate-300">
              <component :is="item.icon" class="h-5 w-5" :stroke-width="1.8" />
            </span>
            <span class="flex-1">{{ item.label }}</span>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              Soon
            </span>
          </div>
        </template>
      </nav>

      <!-- User Footer -->
      <div class="border-t border-slate-200 p-3">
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
              {{ user?.name || 'Admin User' }}
            </p>
            <p class="truncate text-xs text-slate-500">
              @{{ user?.username || 'admin' }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
            title="Sign out"
            aria-label="Sign out"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Main column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Bar -->
      <header class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
        <div class="flex items-center gap-3">
          <button
            v-if="!isSidebarHidden"
            type="button"
            class="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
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
            <span>Back to Admin</span>
          </NuxtLink>

          <div class="flex items-center gap-2 text-sm">
            <span class="font-medium text-slate-400">Admin</span>
            <span class="text-slate-300">/</span>
            <span class="font-semibold text-slate-900">{{ pageTitle }}</span>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <span class="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            System Live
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
            <span>{{ isSellCartOpen ? 'Hide Cart' : 'Open Cart' }}</span>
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
            Sign out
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
  label: string
  to: string | null
  icon?: Component
}

interface NavItem {
  label: string
  to?: string | null
  icon: Component
  children?: NavSubItem[]
}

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
const openMenus = reactive<Record<string, boolean>>({
  Campaigns: true,
})

const navItems: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Product',
    icon: Megaphone,
    children: [
      { label: 'Category', to: '/dashboard/product/category' },
      { label: 'Product', to: '/dashboard/product' },
      { label: 'Option', to: '/dashboard/product/option' },
      { label: 'Unit Name', to: '/dashboard/product/unit_name' },
      { label: 'Unit Type', to: '/dashboard/product/unit_type' },
    ],
  },
  {
    label: 'Stock',
    icon: Image,
    children: [
      { label: 'Stock In', to: '/dashboard/stock/in_stock' },
      { label: 'Transtfer Stock', to: null },
    ],
  },
  {
    label: 'Post',
    icon: Image,
    children: [
      { label: 'Telegram Post', to: '/dashboard/post/telegram' },
      { label: 'Facebook Post', to: '/dashboard/post/facebook' },
      { label: 'Facebook Live', to: '/dashboard/post/facebook_live' },
    ],
  },
  {
    label: 'Sell',
    icon: ShoppingCart,
    children: [
      { label: 'POS / Sell', to: '/dashboard/sell' },
      { label: 'Order History', to: '/dashboard/sell/history' },
    ],
  },
  {
    label: 'User',
    icon: UserCog,
    children: [
      { label: 'User List', to: '/dashboard/user' },
    ],
  },
  {
    label: 'Settings',
    icon: Settings,
    children: [
      { label: 'Telegram Bot', to: '/dashboard/settings/telegram' },
      { label: 'Facebook Page', to: '/dashboard/settings/facebook' },
      { label: 'General', to: null },
      { label: 'Team & Roles', to: null },
      { label: 'Billing', to: null },
    ],
  },
]

function toggleMenu(label: string) {
  openMenus[label] = !openMenus[label]
}

function isParentActive(item: NavItem): boolean {
  return Boolean(item.children?.some((child) => child.to && route.path === child.to))
}

function syncOpenMenus() {
  for (const item of navItems) {
    if (isParentActive(item)) {
      openMenus[item.label] = true
    }
  }
}

const pageTitle = computed(() => {
  if (typeof route.meta.title === 'string' && route.meta.title) {
    return route.meta.title
  }
  return route.path === '/dashboard' || route.path === '/dashboard/' ? 'Dashboard' : 'Workspace'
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
