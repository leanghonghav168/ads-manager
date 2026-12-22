<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('tgSettings.heading') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('tgSettings.subheading') }}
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
          <span>{{ $t('tgSettings.addBtn') }}</span>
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
          <h2 class="text-sm font-bold text-slate-900">{{ $t('tgSettings.checklistTitle') }}</h2>
          <ol class="mt-1.5 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-3 sm:gap-4">
            <li>
              <span class="font-semibold text-slate-800">{{ $t('tgSettings.step1Title') }}</span>
              {{ $t('tgSettings.step1Open') }}
              <span class="font-mono font-semibold">@BotFather</span>
              {{ $t('tgSettings.step1Mid') }}
              <span class="font-mono">/newbot</span>,
              {{ $t('tgSettings.step1End') }} (<span class="font-mono">123456:ABC...</span>).
            </li>
            <li>
              <span class="font-semibold text-slate-800">{{ $t('tgSettings.step2Title') }}</span>
              {{ $t('tgSettings.step2Pre') }}
              <span class="font-semibold">{{ $t('tgSettings.step2Admin') }}</span>
              {{ $t('tgSettings.step2Mid') }}
              <span class="font-semibold">{{ $t('tgSettings.step2Perm') }}</span>{{ $t('tgSettings.step2End') }}
            </li>
            <li>
              <span class="font-semibold text-slate-800">{{ $t('tgSettings.step3Title') }}</span>
              {{ $t('tgSettings.step3Pre') }}
              <span class="font-mono">@channel_username</span>
              {{ $t('tgSettings.step3Mid') }} (<span class="font-mono">-100...</span>)
              {{ $t('tgSettings.step3AndClick') }}
              <span class="font-semibold">{{ $t('tgSettings.step3TestBtn') }}</span>.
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
              :placeholder="$t('tgSettings.searchPlaceholder')"
              :aria-label="$t('tgSettings.searchAria')"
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
          {{ $t('tgSettings.showingCount', { shown: filteredSettings.length, total: settings.length }) }}
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-20 px-5 py-3.5">{{ $t('tgSettings.colId') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgSettings.colBotConfig') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgSettings.colChannel') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgSettings.colToken') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgSettings.colConnection') }}</th>
              <th class="w-36 px-4 py-3.5 whitespace-nowrap">{{ $t('tgSettings.colActive') }}</th>
              <th class="w-52 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && settings.length === 0">
              <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('tgSettings.loading') }}
              </td>
            </tr>

            <tr
              v-for="item in paginatedSettings"
              v-else
              :key="item.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ item.id }}
              </td>

              <td class="px-4 py-3.5">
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
                <p class="mt-0.5 text-xs text-slate-500">
                  <span v-if="item.bot_username" class="font-mono text-slate-600">{{ item.bot_username }}</span>
                  <span v-else>{{ $t('tgSettings.botNotVerified') }}</span>
                  · {{ item.parse_mode }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ item.channel_id }}</p>
                <p class="mt-0.5 text-xs text-slate-500">
                  {{ item.channel_title || $t('tgSettings.channelPendingTest') }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <span class="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700">
                  <ShieldCheck class="h-3.5 w-3.5 text-emerald-600" />
                  {{ item.bot_token_masked }}
                </span>
              </td>

              <td class="px-4 py-3.5">
                <div v-if="item.last_test_status === 'connected'" class="space-y-0.5">
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {{ $t('tgSettings.connected') }}
                  </span>
                  <p v-if="item.last_tested_at" class="text-[11px] text-slate-400">
                    {{ formatDate(item.last_tested_at) }}
                  </p>
                </div>

                <div v-else-if="item.last_test_status === 'failed'" class="space-y-0.5">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
                    :title="item.last_test_error || $t('tgSettings.connectionFailed')"
                  >
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    {{ $t('common.failed') }}
                  </span>
                  <p v-if="item.last_test_error" class="max-w-[200px] truncate text-[11px] text-rose-600" :title="item.last_test_error">
                    {{ item.last_test_error }}
                  </p>
                </div>

                <span
                  v-else
                  class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                >
                  {{ $t('tgSettings.notTested') }}
                </span>
              </td>

              <td class="px-4 py-3.5 whitespace-nowrap">
                <div class="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="item.is_active"
                    :aria-label="$t('tgSettings.toggleActiveAria', { name: item.name })"
                    class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                    :class="item.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                    @click="handleToggleActive(item)"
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
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                    :title="$t('tgSettings.verifyConnectionTitle')"
                    :aria-label="$t('tgSettings.testConnectionAria')"
                    :disabled="busyRowId === item.id"
                    @click="handleTestRow(item)"
                  >
                    <PlugZap class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
                    :title="$t('tgSettings.sendTestTitle')"
                    :aria-label="$t('tgSettings.sendTestAria')"
                    :disabled="busyRowId === item.id"
                    @click="handleSendTestMessage(item)"
                  >
                    <Send class="h-4 w-4" />
                  </button>
                  <button
                    v-if="!item.is_default"
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50"
                    :title="$t('tgSettings.setDefaultTitle')"
                    :aria-label="$t('tgSettings.setDefaultTitle')"
                    :disabled="busyRowId === item.id"
                    @click="handleSetDefault(item)"
                  >
                    <Star class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    :title="$t('tgSettings.editTitle')"
                    :aria-label="$t('tgSettings.editTitle')"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('tgSettings.deleteTitle')"
                    :aria-label="$t('tgSettings.deleteTitle')"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredSettings.length === 0">
              <td colspan="7" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('tgSettings.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('tgSettings.emptyHint') }}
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

    <!-- Add / Edit Telegram Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="telegram-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="telegram-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? $t('tgSettings.modalEditTitle') : $t('tgSettings.modalAddTitle') }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('tgSettings.closeModalAria')"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="flex-1 space-y-4 overflow-y-auto px-6 py-5" @submit.prevent="saveSetting">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <div
            v-if="modalTestMessage"
            class="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            role="status"
          >
            {{ modalTestMessage }}
          </div>

          <div>
            <label for="tg-name" class="block text-sm font-semibold text-slate-700">
              {{ $t('tgSettings.configName') }}
            </label>
            <input
              id="tg-name"
              v-model.trim="form.name"
              type="text"
              required
              :placeholder="$t('tgSettings.configNamePlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div>
            <div class="flex items-center justify-between">
              <label for="tg-bot-token" class="block text-sm font-semibold text-slate-700">
                {{ $t('tgSettings.botToken') }}
              </label>
              <span v-if="editingId !== null" class="text-[11px] text-slate-400">
                {{ $t('tgSettings.keepExistingToken') }}
              </span>
            </div>
            <div class="relative mt-1 flex items-center">
              <input
                id="tg-bot-token"
                v-model.trim="form.bot_token"
                :type="showToken ? 'text' : 'password'"
                :required="editingId === null"
                autocomplete="off"
                :placeholder="editingId !== null ? $t('tgSettings.replaceTokenPlaceholder') : '123456789:ABCdefGHIjklMNOpqrsTUVwxyz...'"
                class="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3.5 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
              <button
                type="button"
                class="absolute right-2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                :aria-label="showToken ? $t('tgSettings.hideTokenAria') : $t('tgSettings.showTokenAria')"
                @click="showToken = !showToken"
              >
                <EyeOff v-if="showToken" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="tg-channel-id" class="block text-sm font-semibold text-slate-700">
                {{ $t('tgSettings.channelIdLabel') }}
              </label>
              <input
                id="tg-channel-id"
                v-model.trim="form.channel_id"
                type="text"
                required
                :placeholder="$t('tgSettings.channelIdPlaceholder', { handle: '@your_channel' })"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="tg-parse-mode" class="block text-sm font-semibold text-slate-700">
                {{ $t('tgSettings.parseModeLabel') }}
              </label>
              <select
                id="tg-parse-mode"
                v-model="form.parse_mode"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option value="HTML">{{ $t('tgSettings.htmlRecommended') }}</option>
                <option value="MarkdownV2">MarkdownV2</option>
              </select>
            </div>
          </div>

          <div>
            <label for="tg-footer" class="block text-sm font-semibold text-slate-700">
              {{ $t('tgSettings.defaultFooterLabel') }}
              <span class="font-normal text-slate-400">({{ $t('common.optional') }})</span>
            </label>
            <textarea
              id="tg-footer"
              v-model="form.default_footer"
              rows="2"
              :placeholder="$t('tgSettings.defaultFooterPlaceholder')"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div>
                <p class="text-sm font-semibold text-slate-700">{{ $t('common.active') }}</p>
                <p class="text-[11px] text-slate-500">{{ $t('tgSettings.allowPostingHint') }}</p>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="form.is_active"
                :aria-label="$t('tgSettings.toggleActiveSwitchAria')"
                class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                :class="form.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                @click="form.is_active = !form.is_active"
              >
                <span
                  class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                  :class="form.is_active ? 'translate-x-5' : 'translate-x-0'"
                />
              </button>
            </div>

            <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div>
                <p class="text-sm font-semibold text-slate-700">{{ $t('common.default') }}</p>
                <p class="text-[11px] text-slate-500">{{ $t('tgSettings.preselectHint') }}</p>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="form.is_default"
                :aria-label="$t('tgSettings.toggleDefaultSwitchAria')"
                class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600/25"
                :class="form.is_default ? 'bg-indigo-600' : 'bg-slate-300'"
                @click="form.is_default = !form.is_default"
              >
                <span
                  class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out"
                  :class="form.is_default ? 'translate-x-5' : 'translate-x-0'"
                />
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
              :disabled="isTestingModal || isSaving || (!form.bot_token && editingId === null)"
              @click="handleTestInModal"
            >
              <PlugZap class="h-3.5 w-3.5" />
              <span>{{ isTestingModal ? $t('tgSettings.testing') : $t('tgSettings.testConnection') }}</span>
            </button>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                @click="closeModal"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                :disabled="isSaving"
              >
                {{
                  isSaving
                    ? $t('common.saving')
                    : editingId !== null
                      ? $t('tgSettings.saveChanges')
                      : $t('tgSettings.saveBotSetting')
                }}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('tgSettings.deleteModalTitle')"
      :message="$t('tgSettings.deleteModalMsg', { name: pendingDelete?.name ?? '', channel: pendingDelete?.channel_id ?? '' })"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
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
  ShieldCheck,
  Star,
  Trash2,
  X,
} from '@lucide/vue'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t, locale } = useI18n()

useHead(() => ({
  title: t('tgSettings.pageTitle'),
}))

const {
  settings,
  isLoading,
  fetchTelegramSettings,
  createTelegramSetting,
  updateTelegramSetting,
  toggleTelegramActive,
  setDefaultTelegram,
  testUnsavedTelegramConnection,
  testSavedTelegramConnection,
  sendTelegramTestMessage,
  deleteTelegramSetting,
} = useTelegramSettings()

const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const pageError = ref('')
const pageSuccess = ref('')
const busyRowId = ref<number | null>(null)

const statusTabs = computed<Array<{ label: string; value: 'all' | 'active' | 'inactive' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('common.active'), value: 'active' },
  { label: t('common.inactive'), value: 'inactive' },
])

const filteredSettings = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return settings.value.filter((item) => {
    if (statusFilter.value === 'active' && !item.is_active) return false
    if (statusFilter.value === 'inactive' && item.is_active) return false
    if (!query) return true
    return (
      item.name.toLowerCase().includes(query) ||
      item.channel_id.toLowerCase().includes(query) ||
      (item.channel_title?.toLowerCase().includes(query) ?? false) ||
      (item.bot_username?.toLowerCase().includes(query) ?? false) ||
      String(item.id).includes(query)
    )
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

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as {
    data?: { message?: string | string[]; statusMessage?: string }
    statusMessage?: string
  }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg.join(', ')
  if (typeof msg === 'string' && msg) return msg
  return fetchErr?.data?.statusMessage || fetchErr?.statusMessage || fallback
}

async function loadSettings() {
  pageError.value = ''
  try {
    await fetchTelegramSettings()
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errLoad'))
  }
}

onMounted(loadSettings)

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(locale.value === 'km' ? 'km-KH' : 'en-US')
}

async function handleToggleActive(item: TelegramSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await toggleTelegramActive(item.id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errToggle'))
  }
}

async function handleSetDefault(item: TelegramSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    await setDefaultTelegram(item.id)
    pageSuccess.value = t('tgSettings.msgSetDefault', { name: item.name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errSetDefault'))
  } finally {
    busyRowId.value = null
  }
}

async function handleTestRow(item: TelegramSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    const res = await testSavedTelegramConnection(item.id)
    pageSuccess.value = t('tgSettings.msgConnected', {
      bot: res.verification.bot_username,
      channel: res.verification.channel_title || res.verification.channel_id,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errTest'))
    await loadSettings()
  } finally {
    busyRowId.value = null
  }
}

async function handleSendTestMessage(item: TelegramSetting) {
  pageError.value = ''
  pageSuccess.value = ''
  busyRowId.value = item.id
  try {
    const res = await sendTelegramTestMessage(item.id)
    pageSuccess.value = t('tgSettings.msgTestSent', {
      id: res.message_id,
      channel: item.channel_title || item.channel_id,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errSendTest'))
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
const modalError = ref('')
const modalTestMessage = ref('')

const form = reactive<{
  name: string
  bot_token: string
  channel_id: string
  parse_mode: TelegramParseMode
  default_footer: string
  is_active: boolean
  is_default: boolean
}>({
  name: '',
  bot_token: '',
  channel_id: '',
  parse_mode: 'HTML',
  default_footer: '',
  is_active: true,
  is_default: false,
})

function openCreateModal() {
  editingId.value = null
  showToken.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  form.name = ''
  form.bot_token = ''
  form.channel_id = ''
  form.parse_mode = 'HTML'
  form.default_footer = ''
  form.is_active = true
  form.is_default = settings.value.length === 0
  isModalOpen.value = true
}

function openEditModal(item: TelegramSetting) {
  editingId.value = item.id
  showToken.value = false
  modalError.value = ''
  modalTestMessage.value = ''
  form.name = item.name
  form.bot_token = ''
  form.channel_id = item.channel_id
  form.parse_mode = item.parse_mode
  form.default_footer = item.default_footer ?? ''
  form.is_active = item.is_active
  form.is_default = item.is_default
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function handleTestInModal() {
  modalError.value = ''
  modalTestMessage.value = ''

  if (!form.channel_id) {
    modalError.value = t('tgSettings.errChannelRequired')
    return
  }

  isTestingModal.value = true
  try {
    if (form.bot_token) {
      const verification = await testUnsavedTelegramConnection(form.bot_token, form.channel_id)
      modalTestMessage.value = t('tgSettings.msgVerified', {
        bot: verification.bot_username,
        botName: verification.bot_name,
        channel: verification.channel_title || verification.channel_id,
      })
    } else if (editingId.value !== null) {
      const res = await testSavedTelegramConnection(editingId.value)
      modalTestMessage.value = t('tgSettings.msgVerified', {
        bot: res.verification.bot_username,
        botName: res.verification.bot_name,
        channel: res.verification.channel_title || res.verification.channel_id,
      })
    }
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('tgSettings.errTest'))
  } finally {
    isTestingModal.value = false
  }
}

async function saveSetting() {
  modalError.value = ''
  modalTestMessage.value = ''
  isSaving.value = true

  try {
    if (editingId.value !== null) {
      const payload: Partial<TelegramSettingPayload> = {
        name: form.name,
        channel_id: form.channel_id,
        parse_mode: form.parse_mode,
        default_footer: form.default_footer.trim() || null,
        is_active: form.is_active,
        is_default: form.is_default,
      }
      if (form.bot_token) {
        payload.bot_token = form.bot_token
      }
      await updateTelegramSetting(editingId.value, payload)
      pageSuccess.value = t('tgSettings.msgUpdated', { name: form.name })
    } else {
      await createTelegramSetting({
        name: form.name,
        bot_token: form.bot_token,
        channel_id: form.channel_id,
        parse_mode: form.parse_mode,
        default_footer: form.default_footer.trim() || null,
        is_active: form.is_active,
        is_default: form.is_default,
      })
      pageSuccess.value = t('tgSettings.msgCreated', { name: form.name })
    }

    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('tgSettings.errSave'))
  } finally {
    isSaving.value = false
  }
}

// Delete Confirmation
const pendingDelete = ref<TelegramSetting | null>(null)

function requestDelete(item: TelegramSetting) {
  pendingDelete.value = item
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const target = pendingDelete.value
  pageError.value = ''
  pageSuccess.value = ''

  try {
    await deleteTelegramSetting(target.id)
    pageSuccess.value = t('tgSettings.msgDeleted', { name: target.name })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgSettings.errDelete'))
  } finally {
    pendingDelete.value = null
  }
}
</script>
