<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('fbSettings.heading') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('fbSettings.subheading') }}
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
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('fbSettings.addBtn') }}</span>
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
          <h2 class="text-sm font-bold text-slate-900">{{ $t('fbSettings.checklistTitle') }}</h2>
          <ol class="mt-1.5 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-3 sm:gap-4">
            <li>
              <span class="font-semibold text-slate-800">{{ $t('fbSettings.step1Title') }}</span>
              {{ $t('fbSettings.step1Pre') }}
              <span class="font-mono font-semibold">App ID</span>
              {{ $t('fbSettings.step1And') }}
              <span class="font-mono font-semibold">App Secret</span>
              {{ $t('fbSettings.step1Mid') }}
              (<span class="font-mono">pages_show_list</span>, <span class="font-mono">pages_read_engagement</span>, <span class="font-mono">pages_manage_posts</span>, <span class="font-mono">pages_read_user_content</span>, <span class="font-mono">pages_manage_engagement</span>).
            </li>
            <li>
              <span class="font-semibold text-slate-800">{{ $t('fbSettings.step2Title') }}</span>
              {{ $t('fbSettings.step2Pre') }}
              <span class="font-semibold">{{ $t('fbSettings.step2Gen') }}</span>
              {{ $t('fbSettings.step2Mid') }}
              <span class="font-mono font-semibold">Page Access Token</span>
              {{ $t('fbSettings.step2End') }}
            </li>
            <li>
              <span class="font-semibold text-slate-800">{{ $t('fbSettings.step3Title') }}</span>
              {{ $t('fbSettings.step3Click') }}
              <span class="font-semibold">{{ $t('fbSettings.step3Test') }}</span> →
              <span class="font-semibold">{{ $t('fbSettings.step3Save') }}</span>,
              {{ $t('fbSettings.step3Then') }}
              <NuxtLink to="/dashboard/post/facebook" class="font-semibold text-indigo-700 underline">{{ $t('fbSettings.step3Link') }}</NuxtLink>.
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
              :placeholder="$t('fbSettings.searchPlaceholder')"
              :aria-label="$t('fbSettings.searchAria')"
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
          {{ $t('fbSettings.showingCount', { shown: filteredSettings.length, total: settings.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="px-5 py-3.5">{{ $t('fbSettings.colPageName') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbSettings.colPageIdGraph') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbSettings.colTokens') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbSettings.colConnection') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbSettings.colActive') }}</th>
              <th class="w-56 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && settings.length === 0">
              <td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('fbSettings.loading') }}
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
                    {{ $t('common.default') }}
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
                <div class="flex flex-wrap items-center gap-1.5">
                  <p class="font-mono text-xs text-slate-600">{{ item.page_access_token_masked }}</p>
                  <span
                    v-if="isRowTokenExpired(item)"
                    class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
                  >
                    {{ $t('fbSettings.expired') }}
                  </span>
                  <span
                    v-else-if="item.is_long_lived_token && !item.token_expires_at"
                    class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                  >
                    {{ $t('fbSettings.permanent') }}
                  </span>
                  <span
                    v-else-if="item.token_expires_at"
                    class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                  >
                    {{ $t('fbSettings.expiresAt', { date: formatDate(item.token_expires_at) }) }}
                  </span>
                </div>
                <p v-if="item.app_id" class="mt-0.5 font-mono text-[11px] text-slate-400">
                  {{ $t('fbSettings.appPrefix', { id: item.app_id }) }}
                  <span v-if="item.app_secret_masked"> · {{ item.app_secret_masked }}</span>
                </p>
              </td>

              <td class="px-4 py-3.5">
                <div v-if="item.last_test_status === 'connected'" class="space-y-0.5">
                  <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {{ $t('fbSettings.connected') }}
                  </span>
                  <p v-if="item.last_tested_at" class="text-[11px] text-slate-400">
                    {{ formatDate(item.last_tested_at) }}
                  </p>
                </div>

                <div v-else-if="item.last_test_status === 'failed'" class="space-y-0.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
                    :title="item.last_test_error || $t('fbSettings.connectionFailed')"
                  >
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    {{ $t('common.failed') }}
                  </span>
                  <p v-if="item.last_test_error" class="max-w-44 truncate text-[11px] text-rose-600">
                    {{ item.last_test_error }}
                  </p>
                </div>

                <span
                  v-else
                  class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                >
                  {{ $t('fbSettings.notTested') }}
                </span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="item.is_active"
                    :aria-label="$t('fbSettings.toggleActiveAria', { name: item.name })"
                    class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                    :class="item.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                    @click="handleToggleActive(item.id)"
                  >
                    <span
                      class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                      :class="item.is_active ? 'translate-x-5' : 'translate-x-0'"
                    />
                  </button>
                  <span
                    class="text-xs font-semibold"
                    :class="item.is_active ? 'text-emerald-700' : 'text-slate-500'"
                  >
                    {{ item.is_active ? $t('common.active') : $t('common.inactive') }}
                  </span>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                    :class="
                      isRowTokenExpired(item)
                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        : 'border-slate-200 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700'
                    "
                    :title="$t('fbSettings.renewTitle')"
                    :aria-label="$t('fbSettings.renewAria')"
                    :disabled="busyRowId === item.id"
                    @click="openRenewModal(item)"
                  >
                    <KeyRound class="h-3.5 w-3.5" />
                    <span v-if="isRowTokenExpired(item)">{{ $t('fbSettings.renewBtn') }}</span>
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                    :title="$t('fbSettings.verifyTitle')"
                    :aria-label="$t('fbSettings.testConnectionAria')"
                    :disabled="busyRowId === item.id"
                    @click="handleTestRow(item)"
                  >
                    <PlugZap class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
                    :title="$t('fbSettings.sendTestTitle')"
                    :aria-label="$t('fbSettings.sendTestAria')"
                    :disabled="busyRowId === item.id"
                    @click="handleSendTestPost(item)"
                  >
                    <Send class="h-4 w-4" />
                  </button>
                  <button
                    v-if="!item.is_default"
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50"
                    :title="$t('fbSettings.setDefaultTitle')"
                    :aria-label="$t('fbSettings.setDefaultTitle')"
                    :disabled="busyRowId === item.id"
                    @click="handleSetDefault(item)"
                  >
                    <Star class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    :title="$t('fbSettings.editTitle')"
                    :aria-label="$t('fbSettings.editTitle')"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('fbSettings.deleteTitle')"
                    :aria-label="$t('fbSettings.deleteTitle')"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredSettings.length === 0">
              <td colspan="6" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('fbSettings.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('fbSettings.emptyHint') }}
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
            {{ editingId !== null ? $t('fbSettings.modalEditTitle') : $t('fbSettings.modalAddTitle') }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('fbSettings.closeModalAria')"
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

          <div>
            <label for="fb-name" class="block text-sm font-semibold text-slate-700">
              {{ $t('fbSettings.configName') }}
            </label>
            <input
              id="fb-name"
              v-model.trim="form.name"
              type="text"
              required
              :placeholder="$t('fbSettings.configNamePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <!-- Meta App Keys & Permanent Page Token Generator -->
          <div class="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs font-bold text-indigo-950">
                  {{ $t('fbSettings.genTitle') }}
                </p>
                <p class="text-[11px] text-indigo-700">
                  {{ $t('fbSettings.genSubtitle') }}
                </p>
              </div>
              <button
                type="button"
                @click="showUserTokenLookup = !showUserTokenLookup"
                class="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline shrink-0"
              >
                {{ showUserTokenLookup ? $t('fbSettings.collapseGen') : $t('fbSettings.expandGen') }}
              </button>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label for="fb-app-id" class="block text-xs font-semibold text-slate-700">
                  {{ $t('fbSettings.metaAppId') }}
                </label>
                <input
                  id="fb-app-id"
                  v-model.trim="form.app_id"
                  type="text"
                  placeholder="99887766554433"
                  class="mt-1 w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
              </div>

              <div>
                <div class="flex items-center justify-between gap-1">
                  <label for="fb-app-secret" class="block text-xs font-semibold text-slate-700">
                    {{ $t('fbSettings.metaAppSecret') }}
                  </label>
                  <span
                    v-if="editingId !== null && editingHasAppSecret"
                    class="text-[10px] text-indigo-700"
                  >
                    {{ $t('fbSettings.savedLeaveBlank') }}
                  </span>
                </div>
                <div class="relative mt-1">
                  <input
                    id="fb-app-secret"
                    v-model.trim="form.app_secret"
                    :type="showAppSecret ? 'text' : 'password'"
                    :placeholder="editingId !== null && editingHasAppSecret ? $t('fbSettings.savedSecretPlaceholder') : $t('fbSettings.pasteSecretPlaceholder')"
                    class="w-full rounded-lg border border-indigo-200 bg-white py-1.5 pr-9 pl-3 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                  >
                  <button
                    type="button"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                    :aria-label="showAppSecret ? $t('fbSettings.hideSecretAria') : $t('fbSettings.showSecretAria')"
                    @click="showAppSecret = !showAppSecret"
                  >
                    <EyeOff v-if="showAppSecret" class="h-3.5 w-3.5" />
                    <Eye v-else class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div v-if="showUserTokenLookup" class="space-y-2.5 border-t border-indigo-200/80 pt-3">
              <div>
                <label for="fb-user-token-lookup" class="block text-xs font-semibold text-slate-700">
                  {{ $t('fbSettings.shortUserToken') }}
                  <span class="font-normal text-slate-500">{{ $t('fbSettings.fromGraphExplorer') }}</span>
                </label>
                <div class="relative mt-1">
                  <input
                    id="fb-user-token-lookup"
                    v-model.trim="userTokenLookup"
                    :type="showUserTokenInput ? 'text' : 'password'"
                    autocomplete="off"
                    :placeholder="$t('fbSettings.shortUserTokenPlaceholder')"
                    class="w-full rounded-lg border border-indigo-200 bg-white py-1.5 pr-9 pl-3 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500"
                  >
                  <button
                    type="button"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                    :aria-label="showUserTokenInput ? $t('fbSettings.hideUserTokenAria') : $t('fbSettings.showUserTokenAria')"
                    @click="showUserTokenInput = !showUserTokenInput"
                  >
                    <EyeOff v-if="showUserTokenInput" class="h-3.5 w-3.5" />
                    <Eye v-else class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  :disabled="isGeneratingLongToken || isDiscovering || !userTokenLookup || !canGenerateLongLived"
                  @click="handleGenerateLongLivedTokens"
                  class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <RefreshCw v-if="isGeneratingLongToken" class="h-3.5 w-3.5 animate-spin" />
                  <KeyRound v-else class="h-3.5 w-3.5" />
                  <span>{{ isGeneratingLongToken ? $t('fbSettings.generating') : $t('fbSettings.generatePermanentBtn') }}</span>
                </button>

                <button
                  type="button"
                  :disabled="isGeneratingLongToken || isDiscovering || !userTokenLookup"
                  @click="handleDiscoverPages"
                  class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                >
                  <RefreshCw v-if="isDiscovering" class="h-3.5 w-3.5 animate-spin" />
                  <Search v-else class="h-3.5 w-3.5" />
                  <span>{{ isDiscovering ? $t('common.loading') : $t('fbSettings.findPagesOnlyBtn') }}</span>
                </button>
              </div>

              <div v-if="discoveredPages.length > 0" class="space-y-1.5 pt-1">
                <p class="text-[11px] font-medium text-indigo-900">
                  {{ $t('fbSettings.selectDiscoveredHint') }}
                </p>
                <button
                  v-for="page in discoveredPages"
                  :key="page.page_id"
                  type="button"
                  @click="applyDiscoveredPage(page)"
                  class="w-full flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-left hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
                >
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <p class="text-xs font-semibold text-slate-900 truncate">{{ page.page_name }}</p>
                      <span
                        v-if="discoveredTokenIsPermanent"
                        class="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                      >
                        {{ $t('fbSettings.permanent') }}
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-500 font-mono truncate">
                      ID: {{ page.page_id }}<span v-if="page.page_category"> · {{ page.page_category }}</span>
                    </p>
                  </div>
                  <span class="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shrink-0">
                    {{ $t('fbSettings.usePageBtn') }}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="sm:col-span-2">
              <label for="fb-page-id" class="block text-sm font-semibold text-slate-700">
                {{ $t('fbSettings.pageIdLabel') }}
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
                {{ $t('fbSettings.graphVersionLabel') }}
              </label>
              <select
                id="fb-graph-version"
                v-model="form.graph_api_version"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option v-for="ver in availableGraphVersions" :key="ver" :value="ver">
                  {{ ver }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between">
              <label for="fb-page-token" class="block text-sm font-semibold text-slate-700">
                {{ $t('fbSettings.pageTokenLabel') }}
              </label>
              <span v-if="editingId !== null" class="text-[11px] text-slate-400">
                {{ $t('fbSettings.keepEncryptedToken') }}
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
                :aria-label="showToken ? $t('fbSettings.hideTokenAria') : $t('fbSettings.showTokenAria')"
                @click="showToken = !showToken"
              >
                <EyeOff v-if="showToken" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label for="fb-footer" class="block text-sm font-semibold text-slate-700">
              {{ $t('fbSettings.defaultFooterLabel') }}
              <span class="text-xs font-normal text-slate-400">({{ $t('common.optional') }})</span>
            </label>
            <textarea
              id="fb-footer"
              v-model="form.default_footer"
              rows="2"
              :placeholder="$t('fbSettings.defaultFooterPlaceholder')"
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
              <span>{{ $t('common.active') }}</span>
            </label>

            <label class="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                v-model="form.is_default"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
              >
              <span>{{ $t('fbSettings.setDefaultCheckbox') }}</span>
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
              <span>{{ isTestingModal ? $t('fbSettings.testing') : $t('fbSettings.testConnection') }}</span>
            </button>

            <div class="flex items-center gap-3">
              <button
                type="button"
                class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                @click="closeModal"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                :disabled="isSaving"
              >
                {{ isSaving ? $t('common.saving') : editingId !== null ? $t('fbSettings.updateKeys') : $t('fbSettings.savePage') }}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Renew / Add Long-Lived Token Modal -->
    <div
      v-if="isRenewModalOpen && renewTarget"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      @click.self="closeRenewModal"
    >
      <div class="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">
              {{ $t('fbSettings.renewModalTitle') }}
            </h2>
            <p class="text-xs text-slate-500">
              {{ renewTarget.name }} · Page ID: <span class="font-mono">{{ renewTarget.page_id }}</span>
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('fbSettings.closeRenewAria')"
            @click="closeRenewModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4 px-6 py-5" @submit.prevent="submitRenewToken">
          <div
            v-if="renewTarget.last_test_error"
            class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <span class="font-semibold">{{ $t('fbSettings.lastError') }}</span> {{ renewTarget.last_test_error }}
          </div>

          <div
            v-if="renewError"
            class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            role="alert"
          >
            {{ renewError }}
          </div>

          <div>
            <label for="fb-renew-token" class="block text-sm font-semibold text-slate-700">
              {{ $t('fbSettings.freshTokenLabel') }}
            </label>
            <p class="mt-0.5 text-[11px] text-slate-500">
              {{ $t('fbSettings.freshTokenHint') }}
            </p>
            <div class="relative mt-1.5">
              <input
                id="fb-renew-token"
                v-model.trim="renewForm.access_token"
                :type="showRenewToken ? 'text' : 'password'"
                required
                autocomplete="off"
                placeholder="EAAGm0PX4ZCpsBA..."
                class="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3.5 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
              <button
                type="button"
                class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                :aria-label="showRenewToken ? $t('fbSettings.hideTokenAria') : $t('fbSettings.showTokenAria')"
                @click="showRenewToken = !showRenewToken"
              >
                <EyeOff v-if="showRenewToken" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 sm:grid-cols-2">
            <div>
              <label for="fb-renew-app-id" class="block text-xs font-semibold text-slate-700">
                {{ $t('fbSettings.metaAppId') }}
              </label>
              <input
                id="fb-renew-app-id"
                v-model.trim="renewForm.app_id"
                type="text"
                placeholder="99887766554433"
                class="mt-1 w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div>
              <div class="flex items-center justify-between gap-1">
                <label for="fb-renew-app-secret" class="block text-xs font-semibold text-slate-700">
                  {{ $t('fbSettings.metaAppSecret') }}
                </label>
                <span v-if="renewTarget.has_app_secret" class="text-[10px] text-indigo-700">
                  {{ $t('fbSettings.savedBadge') }}
                </span>
              </div>
              <div class="relative mt-1">
                <input
                  id="fb-renew-app-secret"
                  v-model.trim="renewForm.app_secret"
                  :type="showRenewSecret ? 'text' : 'password'"
                  :placeholder="renewTarget.has_app_secret ? $t('fbSettings.leaveBlankReuse') : $t('fbSettings.pasteSecretPlaceholder')"
                  class="w-full rounded-lg border border-indigo-200 bg-white py-1.5 pr-9 pl-3 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                <button
                  type="button"
                  class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                  :aria-label="showRenewSecret ? $t('fbSettings.hideSecretAria') : $t('fbSettings.showSecretAria')"
                  @click="showRenewSecret = !showRenewSecret"
                >
                  <EyeOff v-if="showRenewSecret" class="h-3.5 w-3.5" />
                  <Eye v-else class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-indigo-950">
                <input
                  v-model="renewForm.exchange_long_lived"
                  type="checkbox"
                  class="h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-600"
                >
                <span>{{ $t('fbSettings.exchangePermanentCheckbox') }}</span>
              </label>

              <select
                v-model="renewForm.graph_api_version"
                :aria-label="$t('fbSettings.graphApiVersionAria')"
                class="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                <option v-for="ver in BASE_GRAPH_API_VERSIONS" :key="ver" :value="ver">
                  {{ ver }}
                </option>
              </select>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              @click="closeRenewModal"
            >
              {{ $t('common.cancel') }}
            </button>
            <button
              type="submit"
              class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              :disabled="isRenewing || !renewForm.access_token"
            >
              <RefreshCw v-if="isRenewing" class="h-4 w-4 animate-spin" />
              <KeyRound v-else class="h-4 w-4" />
              <span>{{ isRenewing ? $t('fbSettings.renewing') : $t('fbSettings.renewSaveBtn') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('fbSettings.deleteModalTitle')"
      :message="deleteModalMessage"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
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
})

const { t, locale } = useI18n()

useHead(() => ({
  title: t('fbSettings.pageTitle'),
}))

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
  generateLongLivedFacebookTokens,
  renewFacebookSettingToken,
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
    pageError.value = extractApiError(err, t('fbSettings.errLoad'))
  }
}

onMounted(loadSettings)

// Search & Filter
const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const statusTabs = computed<Array<{ label: string; value: 'all' | 'active' | 'inactive' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('common.active'), value: 'active' },
  { label: t('common.inactive'), value: 'inactive' },
])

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
  return parsed.toLocaleString(locale.value === 'km' ? 'km-KH' : 'en-US', {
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
    pageError.value = extractApiError(err, t('fbSettings.errToggle'))
  }
}

async function handleSetDefault(item: FacebookSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    await setDefaultFacebook(item.id)
    pageSuccess.value = t('fbSettings.msgSetDefault', { name: item.name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbSettings.errSetDefault'))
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
    pageSuccess.value = t('fbSettings.msgConnected', {
      page: res.verification.page_name || res.verification.page_id,
      category: res.verification.page_category || t('fbSettings.fbPageFallback'),
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbSettings.errTest'))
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
    pageSuccess.value = t('fbSettings.msgTestPostSent', {
      id: res.post_id,
      page: item.page_name || item.page_id,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbSettings.errSendTest'))
    await loadSettings()
  } finally {
    busyRowId.value = null
  }
}

// Modal State
const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const editingHasAppSecret = ref(false)
const isSaving = ref(false)
const isTestingModal = ref(false)
const showToken = ref(false)
const showAppSecret = ref(false)
const showUserTokenInput = ref(false)
const modalError = ref('')
const modalTestMessage = ref('')
const showUserTokenLookup = ref(false)
const userTokenLookup = ref('')
const isDiscovering = ref(false)
const isGeneratingLongToken = ref(false)
const discoveredTokenIsPermanent = ref(false)
const discoveredPages = ref<DiscoveredFacebookPage[]>([])

const DEFAULT_GRAPH_API_VERSION = 'v27.0'
const BASE_GRAPH_API_VERSIONS = [
  'v27.0',
  'v26.0',
  'v25.0',
  'v24.0',
  'v23.0',
  'v22.0',
  'v21.0',
  'v20.0',
]

const availableGraphVersions = computed(() => {
  const current = form.graph_api_version
  return current && !BASE_GRAPH_API_VERSIONS.includes(current)
    ? [current, ...BASE_GRAPH_API_VERSIONS]
    : BASE_GRAPH_API_VERSIONS
})

const form = reactive({
  name: '',
  page_id: '',
  page_access_token: '',
  app_id: '',
  app_secret: '',
  graph_api_version: DEFAULT_GRAPH_API_VERSION,
  default_footer: '',
  is_long_lived_token: false,
  is_active: true,
  is_default: false,
})

const canGenerateLongLived = computed(() => {
  if (!form.app_id) return false
  return Boolean(form.app_secret || (editingId.value !== null && editingHasAppSecret.value))
})

function openCreateModal() {
  editingId.value = null
  editingHasAppSecret.value = false
  showToken.value = false
  showAppSecret.value = false
  showUserTokenInput.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  showUserTokenLookup.value = true
  userTokenLookup.value = ''
  discoveredTokenIsPermanent.value = false
  discoveredPages.value = []
  form.name = ''
  form.page_id = ''
  form.page_access_token = ''
  form.app_id = ''
  form.app_secret = ''
  form.graph_api_version = DEFAULT_GRAPH_API_VERSION
  form.default_footer = ''
  form.is_long_lived_token = false
  form.is_active = true
  form.is_default = settings.value.length === 0
  isModalOpen.value = true
}

function openEditModal(item: FacebookSetting) {
  editingId.value = item.id
  editingHasAppSecret.value = item.has_app_secret
  showToken.value = false
  showAppSecret.value = false
  showUserTokenInput.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  showUserTokenLookup.value = false
  userTokenLookup.value = ''
  discoveredTokenIsPermanent.value = false
  discoveredPages.value = []
  form.name = item.name
  form.page_id = item.page_id
  form.page_access_token = ''
  form.app_id = item.app_id ?? ''
  form.app_secret = ''
  form.graph_api_version = item.graph_api_version || DEFAULT_GRAPH_API_VERSION
  form.default_footer = item.default_footer ?? ''
  form.is_long_lived_token = item.is_long_lived_token
  form.is_active = item.is_active
  form.is_default = item.is_default
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function handleGenerateLongLivedTokens() {
  if (!userTokenLookup.value) return
  if (!canGenerateLongLived.value) {
    modalError.value = t('fbSettings.errNeedAppKeys')
    return
  }

  modalError.value = ''
  modalTestMessage.value = ''
  discoveredPages.value = []
  discoveredTokenIsPermanent.value = false
  isGeneratingLongToken.value = true

  try {
    const res = await generateLongLivedFacebookTokens({
      access_token: userTokenLookup.value,
      app_id: form.app_id || undefined,
      app_secret: form.app_secret || undefined,
      setting_id: editingId.value ?? undefined,
      graph_api_version: form.graph_api_version,
    })
    discoveredPages.value = res.pages
    discoveredTokenIsPermanent.value = true
    const daysNote = res.expires_in
      ? t('fbSettings.validDaysNote', { days: Math.round(res.expires_in / 86400) })
      : ''
    modalTestMessage.value = t('fbSettings.msgGeneratedTokens', {
      count: res.pages.length,
      daysNote,
    })
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('fbSettings.errGenerateTokens'))
  } finally {
    isGeneratingLongToken.value = false
  }
}

async function handleDiscoverPages() {
  if (!userTokenLookup.value) return
  modalError.value = ''
  modalTestMessage.value = ''
  discoveredPages.value = []
  discoveredTokenIsPermanent.value = false
  isDiscovering.value = true
  try {
    discoveredPages.value = await discoverFacebookPages(
      userTokenLookup.value,
      form.graph_api_version,
    )
    modalTestMessage.value = t('fbSettings.msgFoundPages', {
      count: discoveredPages.value.length,
    })
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('fbSettings.errDiscoverPages'))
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
  form.is_long_lived_token = discoveredTokenIsPermanent.value
  modalError.value = ''
  modalTestMessage.value = discoveredTokenIsPermanent.value
    ? t('fbSettings.msgLoadedPermanent', { name: page.page_name, id: page.page_id })
    : t('fbSettings.msgLoadedPage', { name: page.page_name, id: page.page_id })
}

// Renew / Long-Lived Token Modal State
const isRenewModalOpen = ref(false)
const renewTarget = ref<FacebookSetting | null>(null)
const isRenewing = ref(false)
const renewError = ref('')
const showRenewToken = ref(false)
const showRenewSecret = ref(false)
const renewForm = reactive({
  access_token: '',
  app_id: '',
  app_secret: '',
  exchange_long_lived: true,
  graph_api_version: DEFAULT_GRAPH_API_VERSION,
})

function isRowTokenExpired(item: FacebookSetting): boolean {
  if (item.token_expires_at) {
    const expiry = new Date(item.token_expires_at).getTime()
    if (!Number.isNaN(expiry) && expiry <= Date.now()) {
      return true
    }
  }
  const err = (item.last_test_error ?? '').toLowerCase()
  return (
    item.last_test_status === 'failed' &&
    (err.includes('expired') || err.includes('error validating access token'))
  )
}

function openRenewModal(item: FacebookSetting) {
  renewTarget.value = item
  renewError.value = ''
  showRenewToken.value = false
  showRenewSecret.value = false
  renewForm.access_token = ''
  renewForm.app_id = item.app_id ?? ''
  renewForm.app_secret = ''
  renewForm.exchange_long_lived = true
  renewForm.graph_api_version = item.graph_api_version || DEFAULT_GRAPH_API_VERSION
  isRenewModalOpen.value = true
}

function closeRenewModal() {
  isRenewModalOpen.value = false
  renewTarget.value = null
}

async function submitRenewToken() {
  if (!renewTarget.value || !renewForm.access_token) return
  renewError.value = ''
  pageError.value = ''
  pageSuccess.value = ''
  isRenewing.value = true
  const target = renewTarget.value

  try {
    const res = await renewFacebookSettingToken(target.id, {
      access_token: renewForm.access_token,
      app_id: renewForm.app_id || undefined,
      app_secret: renewForm.app_secret || undefined,
      exchange_long_lived: renewForm.exchange_long_lived,
      graph_api_version: renewForm.graph_api_version,
    })
    const modeLabel = res.exchanged_long_lived
      ? t('fbSettings.modePermanentToken')
      : t('fbSettings.modeStandardToken')
    pageSuccess.value = t('fbSettings.msgRenewed', {
      name: target.name,
      page: res.verification.page_name || res.verification.page_id,
      mode: modeLabel,
    })
    closeRenewModal()
  } catch (err: unknown) {
    renewError.value = extractApiError(err, t('fbSettings.errRenew'))
  } finally {
    isRenewing.value = false
  }
}

async function handleTestInModal() {
  modalError.value = ''
  modalTestMessage.value = ''

  if (!form.page_id) {
    modalError.value = t('fbSettings.errPageIdRequired')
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
      modalTestMessage.value = t('fbSettings.msgVerified', {
        page: verification.page_name || verification.page_id,
        category: verification.page_category || t('fbSettings.fbPageFallback'),
      })
    } else if (editingId.value !== null) {
      const res = await testSavedFacebookConnection(editingId.value)
      modalTestMessage.value = t('fbSettings.msgVerified', {
        page: res.verification.page_name || res.verification.page_id,
        category: res.verification.page_category || t('fbSettings.fbPageFallback'),
      })
    }
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('fbSettings.errTest'))
  } finally {
    isTestingModal.value = false
  }
}

async function saveSetting() {
  if (!form.name || !form.page_id) return
  if (editingId.value === null && !form.page_access_token) {
    modalError.value = t('fbSettings.errTokenRequired')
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
        ...(form.page_access_token ? { is_long_lived_token: form.is_long_lived_token } : {}),
        is_active: form.is_active,
        is_default: form.is_default,
      })
      pageSuccess.value = t('fbSettings.msgUpdated', { name: form.name })
    } else {
      await createFacebookSetting({
        name: form.name,
        page_id: form.page_id,
        page_access_token: form.page_access_token,
        app_id: form.app_id || null,
        app_secret: form.app_secret || null,
        graph_api_version: form.graph_api_version,
        default_footer: form.default_footer || null,
        is_long_lived_token: form.is_long_lived_token,
        is_active: form.is_active,
        is_default: form.is_default,
      })
      pageSuccess.value = t('fbSettings.msgSaved', { name: form.name })
    }
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('fbSettings.errSave'))
  } finally {
    isSaving.value = false
  }
}

// Delete Confirmation
const pendingDelete = ref<FacebookSetting | null>(null)
const deleteModalMessage = computed(() =>
  pendingDelete.value
    ? t('fbSettings.deleteModalMsg', {
        name: pendingDelete.value.name,
        pageId: pendingDelete.value.page_id,
      })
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
    pageSuccess.value = t('fbSettings.msgDeleted', { name: target.name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbSettings.errDelete'))
  }
}
</script>
