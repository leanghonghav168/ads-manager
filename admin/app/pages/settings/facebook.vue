<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Facebook Page Integration
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage your Facebook Page ID, Page Access Token, and optional App keys to publish products from the system.
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadSettings"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>Refresh</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>Add Facebook Page</span>
        </button>
      </div>
    </div>

    <!-- Setup Checklist Card -->
    <section class="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 sm:p-5">
      <div class="flex items-start gap-3">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <KeyRound class="h-4 w-4" />
        </div>
        <div class="min-w-0 flex-1">
          <h2 class="text-sm font-bold text-slate-900">Required Keys & Meta Setup Steps</h2>
          <ol class="mt-1.5 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-3 sm:gap-4">
            <li>
              <span class="font-semibold text-slate-800">1. Page ID:</span>
              Open your Facebook Page → <span class="font-semibold">About → Page transparency</span> and copy the numeric
              <span class="font-mono font-semibold">Page ID</span>.
            </li>
            <li>
              <span class="font-semibold text-slate-800">2. Page Access Token:</span>
              Generate a long-lived token in <span class="font-semibold">Meta Developers / Graph API Explorer</span> with
              <span class="font-mono">pages_manage_posts</span> &amp; <span class="font-mono">pages_read_engagement</span>.
            </li>
            <li>
              <span class="font-semibold text-slate-800">3. Verify &amp; Publish:</span>
              Click <span class="font-semibold">Test Connection</span> to verify Page access, then post products from
              <NuxtLink to="/post/facebook" class="font-semibold text-indigo-700 underline">Post → Facebook Post</NuxtLink>.
            </li>
          </ol>
        </div>
      </div>
    </section>

    <!-- Feedback Banners -->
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

    <!-- Settings Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              placeholder="Search page name or ID..."
              aria-label="Search Facebook Page settings"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium sm:self-auto">
            <button
              v-for="tab in statusTabs"
              :key="tab.value"
              type="button"
              class="rounded-md px-2.5 py-1.5 transition"
              :class="
                statusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="statusFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <p class="text-xs font-medium text-slate-500">
          Showing <span class="font-semibold text-slate-700">{{ filteredSettings.length }}</span> of
          <span class="font-semibold text-slate-700">{{ settings.length }}</span> configurations
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">Page Name</th>
              <th class="px-4 py-3.5">Page ID &amp; Graph</th>
              <th class="px-4 py-3.5">Access Token / App Keys</th>
              <th class="px-4 py-3.5">Connection</th>
              <th class="px-4 py-3.5">Active</th>
              <th class="w-56 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && settings.length === 0">
              <td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">
                Loading Facebook Page configurations...
              </td>
            </tr>

            <tr
              v-for="item in paginatedSettings"
              v-else
              :key="item.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-slate-900">{{ item.name }}</span>
                  <span
                    v-if="item.is_default"
                    class="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                  >
                    <Star class="h-3 w-3 fill-indigo-600 text-indigo-600" />
                    Default
                  </span>
                </div>
                <p v-if="item.page_name" class="mt-0.5 text-xs text-slate-500">
                  {{ item.page_name }}
                  <span v-if="item.page_category" class="text-slate-400">· {{ item.page_category }}</span>
                </p>
              </td>

              <td class="px-4 py-3.5">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ item.page_id }}</p>
                <p class="mt-0.5 text-xs text-slate-500">
                  Graph {{ item.graph_api_version }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <p class="font-mono text-xs text-slate-600">{{ item.page_access_token_masked }}</p>
                <p v-if="item.app_id" class="mt-0.5 font-mono text-[11px] text-slate-400">
                  App: {{ item.app_id }}
                  <span v-if="item.app_secret_masked"> · {{ item.app_secret_masked }}</span>
                </p>
              </td>

              <td class="px-4 py-3.5">
                <div v-if="item.last_test_status === 'connected'" class="space-y-0.5">
                  <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Connected
                  </span>
                  <p v-if="item.last_tested_at" class="text-[11px] text-slate-400">
                    {{ formatDate(item.last_tested_at) }}
                  </p>
                </div>

                <div v-else-if="item.last_test_status === 'failed'" class="space-y-0.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
                    :title="item.last_test_error || 'Connection failed'"
                  >
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    Failed
                  </span>
                  <p v-if="item.last_test_error" class="max-w-44 truncate text-[11px] text-rose-600">
                    {{ item.last_test_error }}
                  </p>
                </div>

                <span
                  v-else
                  class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                >
                  Not Tested
                </span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <button
                  type="button"
                  role="switch"
                  :aria-checked="item.is_active"
                  :aria-label="`Toggle active status for ${item.name}`"
                  class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                  :class="item.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                  @click="handleToggleActive(item.id)"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                    :class="item.is_active ? 'translate-x-5' : 'translate-x-0'"
                  />
                </button>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                    title="Verify Facebook Page connection"
                    aria-label="Test connection"
                    :disabled="busyRowId === item.id"
                    @click="handleTestRow(item)"
                  >
                    <PlugZap class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
                    title="Publish test post to Facebook Page"
                    aria-label="Send test post"
                    :disabled="busyRowId === item.id"
                    @click="handleSendTestPost(item)"
                  >
                    <Send class="h-4 w-4" />
                  </button>
                  <button
                    v-if="!item.is_default"
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50"
                    title="Set as default Facebook Page"
                    aria-label="Set as default Facebook Page"
                    :disabled="busyRowId === item.id"
                    @click="handleSetDefault(item)"
                  >
                    <Star class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Edit Facebook Page setting"
                    aria-label="Edit Facebook Page setting"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="Delete Facebook Page setting"
                    aria-label="Delete Facebook Page setting"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredSettings.length === 0">
              <td colspan="6" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No Facebook Page configurations found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Add a Facebook Page ID &amp; Page Access Token to start posting products.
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

    <!-- Create / Edit Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeModal"
    >
      <div class="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 class="text-lg font-semibold text-slate-900">
            {{ editingId !== null ? 'Edit Facebook Page Key' : 'Add Facebook Page Key' }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="saveSetting">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <div
            v-if="modalTestMessage"
            class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
            role="status"
          >
            {{ modalTestMessage }}
          </div>

          <div class="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs font-semibold text-indigo-900">
                  Quick Fill from User Access Token (Find My Pages)
                </p>
                <p class="text-[11px] text-indigo-700">
                  Paste a User Token from Graph API Explorer (with <span class="font-mono">pages_show_list</span> + <span class="font-mono">pages_manage_posts</span>) to auto-fill your real Page ID &amp; Page Token.
                </p>
              </div>
              <button
                type="button"
                @click="showUserTokenLookup = !showUserTokenLookup"
                class="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline shrink-0"
              >
                {{ showUserTokenLookup ? 'Hide' : 'Find Pages' }}
              </button>
            </div>

            <div v-if="showUserTokenLookup" class="space-y-2.5 pt-1">
              <div class="flex flex-col sm:flex-row gap-2">
                <input
                  v-model.trim="userTokenLookup"
                  type="password"
                  autocomplete="off"
                  placeholder="Paste Graph API User Access Token..."
                  class="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  :disabled="isDiscovering || !userTokenLookup"
                  @click="handleDiscoverPages"
                  class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw v-if="isDiscovering" class="w-3.5 h-3.5 animate-spin" />
                  <Search v-else class="w-3.5 h-3.5" />
                  <span>{{ isDiscovering ? 'Loading...' : 'Load My Pages' }}</span>
                </button>
              </div>

              <div v-if="discoveredPages.length > 0" class="space-y-1.5">
                <p class="text-[11px] font-medium text-indigo-900">
                  Click a Page below to populate Page ID and Page Access Token:
                </p>
                <button
                  v-for="page in discoveredPages"
                  :key="page.page_id"
                  type="button"
                  @click="applyDiscoveredPage(page)"
                  class="w-full flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-left hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
                >
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-slate-900 truncate">{{ page.page_name }}</p>
                    <p class="text-[11px] text-slate-500 font-mono truncate">
                      ID: {{ page.page_id }}<span v-if="page.page_category"> · {{ page.page_category }}</span>
                    </p>
                  </div>
                  <span class="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shrink-0">
                    Use Page
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label for="fb-name" class="block text-sm font-semibold text-slate-700">
              Configuration Name
            </label>
            <input
              id="fb-name"
              v-model.trim="form.name"
              type="text"
              required
              placeholder="e.g. Main Store Facebook Page"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="sm:col-span-2">
              <label for="fb-page-id" class="block text-sm font-semibold text-slate-700">
                Facebook Page ID
              </label>
              <input
                id="fb-page-id"
                v-model.trim="form.page_id"
                type="text"
                required
                placeholder="123456789012345"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="fb-graph-version" class="block text-sm font-semibold text-slate-700">
                Graph Version
              </label>
              <select
                id="fb-graph-version"
                v-model="form.graph_api_version"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option value="v22.0">v22.0</option>
                <option value="v21.0">v21.0</option>
                <option value="v20.0">v20.0</option>
                <option value="v23.0">v23.0</option>
              </select>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between">
              <label for="fb-page-token" class="block text-sm font-semibold text-slate-700">
                Page Access Token
              </label>
              <span v-if="editingId !== null" class="text-[11px] text-slate-400">
                Leave blank to keep existing encrypted token
              </span>
            </div>
            <div class="relative mt-1">
              <input
                id="fb-page-token"
                v-model.trim="form.page_access_token"
                :type="showToken ? 'text' : 'password'"
                :required="editingId === null"
                placeholder="EAAGm0PX4ZCpsBA..."
                class="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3.5 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
              <button
                type="button"
                class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                :aria-label="showToken ? 'Hide token' : 'Show token'"
                @click="showToken = !showToken"
              >
                <EyeOff v-if="showToken" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <!-- Optional Meta App Keys -->
          <div class="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div>
              <label for="fb-app-id" class="block text-xs font-semibold text-slate-700">
                Meta App ID <span class="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="fb-app-id"
                v-model.trim="form.app_id"
                type="text"
                placeholder="99887766554433"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div>
              <label for="fb-app-secret" class="block text-xs font-semibold text-slate-700">
                Meta App Secret <span class="font-normal text-slate-400">(Optional)</span>
              </label>
              <div class="relative mt-1">
                <input
                  id="fb-app-secret"
                  v-model.trim="form.app_secret"
                  :type="showAppSecret ? 'text' : 'password'"
                  placeholder="Leave blank to keep/omit"
                  class="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                <button
                  type="button"
                  class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                  :aria-label="showAppSecret ? 'Hide secret' : 'Show secret'"
                  @click="showAppSecret = !showAppSecret"
                >
                  <EyeOff v-if="showAppSecret" class="h-3.5 w-3.5" />
                  <Eye v-else class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label for="fb-footer" class="block text-sm font-semibold text-slate-700">
              Default Post Footer <span class="text-xs font-normal text-slate-400">(Optional)</span>
            </label>
            <textarea
              id="fb-footer"
              v-model="form.default_footer"
              rows="2"
              placeholder="e.g. Message us to order! #ShopNow #Delivery"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div class="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <label class="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                v-model="form.is_active"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              >
              <span>Active</span>
            </label>

            <label class="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                v-model="form.is_default"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              >
              <span>Set as default Page</span>
            </label>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
              :disabled="isTestingModal || (!form.page_access_token && editingId === null)"
              @click="handleTestInModal"
            >
              <PlugZap class="h-4 w-4" />
              <span>{{ isTestingModal ? 'Testing...' : 'Test Connection' }}</span>
            </button>

            <div class="flex items-center gap-3">
              <button
                type="button"
                class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                @click="closeModal"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                :disabled="isSaving"
              >
                {{ isSaving ? 'Saving...' : editingId !== null ? 'Update Keys' : 'Save Page' }}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      title="Delete Facebook Page"
      :message="deleteModalMessage"
      confirm-text="Delete"
      cancel-text="Cancel"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import {
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from '@lucide/vue'
import type { DiscoveredFacebookPage, FacebookSetting } from '~/composables/useFacebookSettings'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Facebook Page',
})

useHead({
  title: 'Facebook Page Settings | Ads Management',
})

const {
  settings,
  isLoading,
  fetchFacebookSettings,
  createFacebookSetting,
  updateFacebookSetting,
  toggleFacebookActive,
  setDefaultFacebook,
  testSavedFacebookConnection,
  testUnsavedFacebookConnection,
  discoverFacebookPages,
  sendFacebookTestPost,
  deleteFacebookSetting,
} = useFacebookSettings()

const pageError = ref('')
const pageSuccess = ref('')
const busyRowId = ref<number | null>(null)

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as {
    data?: { message?: string | string[]; statusMessage?: string }
    statusMessage?: string
    message?: string
  }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return fetchErr?.data?.statusMessage || fetchErr?.statusMessage || fetchErr?.message || fallback
}

async function loadSettings() {
  pageError.value = ''
  try {
    await fetchFacebookSettings()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Unable to load Facebook Page configurations.')
  }
}

onMounted(loadSettings)

// Search & Filter
const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const statusTabs: Array<{ label: string; value: 'all' | 'active' | 'inactive' }> = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
]

const filteredSettings = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return settings.value.filter((item) => {
    const matchesStatus =
      statusFilter.value === 'all' ||
      (statusFilter.value === 'active' && item.is_active) ||
      (statusFilter.value === 'inactive' && !item.is_active)
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.page_id.toLowerCase().includes(query) ||
      (item.page_name ?? '').toLowerCase().includes(query)
    return matchesStatus && matchesQuery
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedSettings,
  resetPage,
} = usePagination(filteredSettings)

watch([searchQuery, statusFilter], resetPage)

function formatDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function handleToggleActive(id: number) {
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await toggleFacebookActive(id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to toggle Facebook Page status.')
  }
}

async function handleSetDefault(item: FacebookSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    await setDefaultFacebook(item.id)
    pageSuccess.value = `"${item.name}" is now the default Facebook Page.`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to set default Facebook Page.')
  } finally {
    busyRowId.value = null
  }
}

async function handleTestRow(item: FacebookSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    const res = await testSavedFacebookConnection(item.id)
    pageSuccess.value = `Connected to "${res.verification.page_name || res.verification.page_id}" (${res.verification.page_category || 'Facebook Page'}).`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Facebook Page connection test failed.')
    await loadSettings()
  } finally {
    busyRowId.value = null
  }
}

async function handleSendTestPost(item: FacebookSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    const res = await sendFacebookTestPost(item.id)
    pageSuccess.value = `Test post #${res.post_id} published to ${item.page_name || item.page_id}.`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to publish test post to Facebook Page.')
    await loadSettings()
  } finally {
    busyRowId.value = null
  }
}

// Modal State
const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const isTestingModal = ref(false)
const showToken = ref(false)
const showAppSecret = ref(false)
const modalError = ref('')
const modalTestMessage = ref('')
const showUserTokenLookup = ref(false)
const userTokenLookup = ref('')
const isDiscovering = ref(false)
const discoveredPages = ref<DiscoveredFacebookPage[]>([])

const form = reactive({
  name: '',
  page_id: '',
  page_access_token: '',
  app_id: '',
  app_secret: '',
  graph_api_version: 'v22.0',
  default_footer: '',
  is_active: true,
  is_default: false,
})

function openCreateModal() {
  editingId.value = null
  showToken.value = false
  showAppSecret.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  showUserTokenLookup.value = false
  userTokenLookup.value = ''
  discoveredPages.value = []
  form.name = ''
  form.page_id = ''
  form.page_access_token = ''
  form.app_id = ''
  form.app_secret = ''
  form.graph_api_version = 'v22.0'
  form.default_footer = ''
  form.is_active = true
  form.is_default = settings.value.length === 0
  isModalOpen.value = true
}

function openEditModal(item: FacebookSetting) {
  editingId.value = item.id
  showToken.value = false
  showAppSecret.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  showUserTokenLookup.value = false
  userTokenLookup.value = ''
  discoveredPages.value = []
  form.name = item.name
  form.page_id = item.page_id
  form.page_access_token = ''
  form.app_id = item.app_id ?? ''
  form.app_secret = ''
  form.graph_api_version = item.graph_api_version || 'v22.0'
  form.default_footer = item.default_footer ?? ''
  form.is_active = item.is_active
  form.is_default = item.is_default
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function handleDiscoverPages() {
  if (!userTokenLookup.value) return
  modalError.value = ''
  modalTestMessage.value = ''
  discoveredPages.value = []
  isDiscovering.value = true
  try {
    discoveredPages.value = await discoverFacebookPages(
      userTokenLookup.value,
      form.graph_api_version,
    )
    modalTestMessage.value = `Found ${discoveredPages.value.length} Facebook Page(s). Select one below to auto-fill.`
  } catch (err: unknown) {
    modalError.value = extractApiError(err, 'Failed to load managed Facebook Pages from token.')
  } finally {
    isDiscovering.value = false
  }
}

function applyDiscoveredPage(page: DiscoveredFacebookPage) {
  if (!form.name) {
    form.name = page.page_name
  }
  form.page_id = page.page_id
  form.page_access_token = page.page_access_token
  modalError.value = ''
  modalTestMessage.value = `Loaded Page "${page.page_name}" (${page.page_id}) and its Page Access Token.`
}

async function handleTestInModal() {
  modalError.value = ''
  modalTestMessage.value = ''

  if (!form.page_id) {
    modalError.value = 'Facebook Page ID is required before testing.'
    return
  }

  isTestingModal.value = true
  try {
    if (form.page_access_token) {
      const verification = await testUnsavedFacebookConnection(
        form.page_id,
        form.page_access_token,
        form.graph_api_version,
      )
      modalTestMessage.value = `Verified Page "${verification.page_name || verification.page_id}" (${verification.page_category || 'Facebook Page'})`
    } else if (editingId.value !== null) {
      const res = await testSavedFacebookConnection(editingId.value)
      modalTestMessage.value = `Verified Page "${res.verification.page_name || res.verification.page_id}" (${res.verification.page_category || 'Facebook Page'})`
    }
  } catch (err: unknown) {
    modalError.value = extractApiError(err, 'Facebook Page connection test failed.')
  } finally {
    isTestingModal.value = false
  }
}

async function saveSetting() {
  if (!form.name || !form.page_id) return
  if (editingId.value === null && !form.page_access_token) {
    modalError.value = 'Page Access Token is required.'
    return
  }

  modalError.value = ''
  pageSuccess.value = ''
  isSaving.value = true

  try {
    if (editingId.value !== null) {
      await updateFacebookSetting(editingId.value, {
        name: form.name,
        page_id: form.page_id,
        ...(form.page_access_token ? { page_access_token: form.page_access_token } : {}),
        app_id: form.app_id || null,
        ...(form.app_secret ? { app_secret: form.app_secret } : {}),
        graph_api_version: form.graph_api_version,
        default_footer: form.default_footer || null,
        is_active: form.is_active,
        is_default: form.is_default,
      })
      pageSuccess.value = `Updated "${form.name}".`
    } else {
      await createFacebookSetting({
        name: form.name,
        page_id: form.page_id,
        page_access_token: form.page_access_token,
        app_id: form.app_id || null,
        app_secret: form.app_secret || null,
        graph_api_version: form.graph_api_version,
        default_footer: form.default_footer || null,
        is_active: form.is_active,
        is_default: form.is_default,
      })
      pageSuccess.value = `Saved "${form.name}".`
    }
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, 'Failed to save Facebook Page configuration.')
  } finally {
    isSaving.value = false
  }
}

// Delete Confirmation
const pendingDelete = ref<FacebookSetting | null>(null)
const deleteModalMessage = computed(() =>
  pendingDelete.value
    ? `Delete "${pendingDelete.value.name}" (${pendingDelete.value.page_id})? Future Facebook posts using this key will stop working.`
    : '',
)

function requestDelete(item: FacebookSetting) {
  pendingDelete.value = item
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const target = pendingDelete.value
  pendingDelete.value = null
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await deleteFacebookSetting(target.id)
    pageSuccess.value = `Deleted "${target.name}".`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to delete Facebook Page setting.')
  }
}
</script>
