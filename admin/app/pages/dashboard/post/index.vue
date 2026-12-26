<template>
  <div class="space-y-5">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">
            {{ $t('socialHub.heading') }}
          </h1>

          <!-- Facebook WebSocket Indicator -->
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            :class="fbSocketConnected ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'"
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="fbSocketConnected ? 'animate-pulse bg-indigo-500' : 'bg-slate-400'"
            />
            <span>{{ $t('socialHub.fbStatusLabel') }}</span>
          </span>

          <!-- Telegram WebSocket Indicator -->
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            :class="tgSocketConnected ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500'"
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="tgSocketConnected ? 'animate-pulse bg-sky-500' : 'bg-slate-400'"
            />
            <span>{{ $t('socialHub.tgStatusLabel') }}</span>
          </span>
        </div>

        <p class="mt-1 text-sm text-slate-500">
          {{ $t('socialHub.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
        <NuxtLink
          to="/dashboard/post/facebook_live"
          class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 shadow-xs transition hover:bg-rose-100"
        >
          <Radio class="h-4 w-4" />
          <span>{{ $t('socialHub.liveStudioBtn') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/post/telegram_chat"
          class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 shadow-xs transition hover:bg-sky-100"
        >
          <MessageCircle class="h-4 w-4" />
          <span>{{ $t('socialHub.openFullTgChat') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/post/facebook_chat"
          class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-100"
        >
          <MessageSquare class="h-4 w-4" />
          <span>{{ $t('socialHub.openFullFbChat') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          :disabled="isSyncingAll"
          @click="syncAll"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isSyncingAll }" />
          <span>{{ $t('socialHub.syncAllBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Top KPI Cards -->
    <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('socialHub.kpiChannelsTitle') }}
            </p>
            <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {{ activeFbPages.length + activeTgSourcesCount }}
            </p>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Share2 class="h-5 w-5" />
          </div>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          {{ $t('socialHub.kpiChannelsDesc', { fb: activeFbPages.length, tg: activeTgSourcesCount }) }}
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('socialHub.kpiPostsTitle') }}
            </p>
            <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {{ fbPosts.length + tgPosts.length }}
            </p>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Send class="h-5 w-5" />
          </div>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          {{ $t('socialHub.kpiPostsDesc', { fb: fbPosts.length, tg: tgPosts.length, failed: failedPostsCount }) }}
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('socialHub.kpiUnreadTitle') }}
            </p>
            <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {{ totalUnreadChats }}
            </p>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <MessageCircle class="h-5 w-5" />
          </div>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          {{ $t('socialHub.kpiUnreadDesc', { fb: fbUnreadCount, tg: tgUnreadCount }) }}
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {{ $t('socialHub.kpiSellsTitle') }}
            </p>
            <p class="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {{ formatCurrency(totalFbRevenue) }}
            </p>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <TrendingUp class="h-5 w-5" />
          </div>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          {{
            $t('socialHub.kpiSellsDesc', {
              likes: totalFbLikes,
              comments: totalFbComments,
              orders: totalFbOrders,
            })
          }}
        </p>
      </div>
    </section>

    <!-- Feedback Banners -->
    <div
      v-if="pageSuccess"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
      role="status"
    >
      {{ pageSuccess }}
    </div>

    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <!-- Navigation Tabs -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-1">
      <div class="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition"
          :class="activeTab === 'inbox' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'inbox'"
        >
          <MessageCircle class="h-4 w-4" />
          <span>{{ $t('socialHub.tabInbox') }}</span>
          <span
            v-if="totalUnreadChats > 0"
            class="rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
            :class="activeTab === 'inbox' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'"
          >
            {{ totalUnreadChats }}
          </span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition"
          :class="activeTab === 'posts' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'posts'"
        >
          <Send class="h-4 w-4" />
          <span>{{ $t('socialHub.tabPosts') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition"
          :class="activeTab === 'channels' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'channels'"
        >
          <Settings class="h-4 w-4" />
          <span>{{ $t('socialHub.tabChannels') }}</span>
        </button>
      </div>
    </div>

    <!-- ==================== TAB 1: UNIFIED REAL-TIME INBOX ==================== -->
    <div
      v-if="activeTab === 'inbox'"
      class="grid min-h-[600px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:grid-cols-12"
    >
      <!-- Left Pane: Combined Messenger + Telegram Threads -->
      <aside class="flex flex-col border-b border-slate-200 bg-slate-50/40 lg:col-span-4 lg:border-r lg:border-b-0">
        <div class="space-y-2.5 border-b border-slate-200 bg-white p-4">
          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="inboxSearch"
              type="search"
              :placeholder="$t('socialHub.searchInboxPlaceholder')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
            >
          </div>

          <div class="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              class="rounded-md px-2.5 py-1 transition"
              :class="inboxPlatformFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
              @click="inboxPlatformFilter = 'all'"
            >
              {{ $t('socialHub.filterAllPlatforms') }} ({{ unifiedConversations.length }})
            </button>
            <button
              type="button"
              class="rounded-md px-2.5 py-1 transition"
              :class="inboxPlatformFilter === 'facebook' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
              @click="inboxPlatformFilter = 'facebook'"
            >
              {{ $t('socialHub.filterFacebook') }} ({{ fbConversations.length }})
            </button>
            <button
              type="button"
              class="rounded-md px-2.5 py-1 transition"
              :class="inboxPlatformFilter === 'telegram' ? 'bg-sky-600 text-white' : 'text-slate-600'"
              @click="inboxPlatformFilter = 'telegram'"
            >
              {{ $t('socialHub.filterTelegram') }} ({{ tgConversationsList.length }})
            </button>
            <button
              type="button"
              class="rounded-md px-2.5 py-1 transition"
              :class="inboxPlatformFilter === 'unread' ? 'bg-amber-600 text-white' : 'text-slate-600'"
              @click="inboxPlatformFilter = 'unread'"
            >
              {{ $t('socialHub.filterUnread') }} ({{ totalUnreadChats }})
            </button>
          </div>
        </div>

        <div class="max-h-[540px] flex-1 divide-y divide-slate-100 overflow-y-auto">
          <div
            v-if="isLoadingInbox && unifiedConversations.length === 0"
            class="p-8 text-center text-xs text-slate-500"
          >
            {{ $t('common.loading') }}
          </div>

          <div
            v-else-if="filteredInboxConversations.length === 0"
            class="space-y-2 p-8 text-center"
          >
            <MessageCircle class="mx-auto h-8 w-8 text-slate-300" />
            <p class="text-xs font-semibold text-slate-700">{{ $t('socialHub.emptyInboxTitle') }}</p>
            <p class="text-[11px] leading-relaxed text-slate-500">{{ $t('socialHub.emptyInboxDesc') }}</p>
          </div>

          <button
            v-for="item in filteredInboxConversations"
            :key="item.key"
            type="button"
            class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-indigo-50/40"
            :class="activeInboxKey === item.key ? 'bg-indigo-50/80' : ''"
            @click="selectUnifiedThread(item)"
          >
            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              :class="
                item.platform === 'facebook'
                  ? 'bg-indigo-100 text-indigo-700'
                  : item.isPersonal
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-sky-100 text-sky-700'
              "
            >
              {{ initialsFor(item.customerName) }}
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-1.5">
                  <p class="truncate text-xs font-bold text-slate-900">
                    {{ item.customerName }}
                  </p>
                  <span
                    class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                    :class="
                      item.platform === 'facebook'
                        ? 'bg-indigo-100 text-indigo-700'
                        : item.isPersonal
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-sky-100 text-sky-700'
                    "
                  >
                    {{
                      item.platform === 'facebook'
                        ? $t('socialHub.platformFbBadge')
                        : item.isPersonal
                          ? $t('socialHub.platformTgPersonalBadge')
                          : $t('socialHub.platformTgBotBadge')
                    }}
                  </span>
                </div>

                <span class="shrink-0 text-[10px] text-slate-400 tabular-nums">
                  {{ formatTime(item.updatedTime) }}
                </span>
              </div>

              <p class="truncate text-[10px] font-medium text-slate-400">
                {{ item.sourceLabel }}
              </p>

              <div class="mt-0.5 flex items-center justify-between gap-2">
                <p class="truncate text-xs text-slate-500">
                  {{ item.snippet || $t('fbChat.noSnippet') }}
                </p>
                <span
                  v-if="item.unreadCount > 0"
                  class="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums"
                >
                  {{ item.unreadCount }}
                </span>
              </div>
            </div>
          </button>
        </div>
      </aside>

      <!-- Right Pane: Active Conversation Thread -->
      <section class="flex flex-col bg-slate-50/30 lg:col-span-8">
        <div
          v-if="!activeUnifiedThread"
          class="flex flex-1 flex-col items-center justify-center p-10 text-center"
        >
          <MessageSquare class="h-12 w-12 text-slate-300" />
          <p class="mt-3 text-sm font-semibold text-slate-700">{{ $t('socialHub.selectThreadTitle') }}</p>
          <p class="mt-1 max-w-md text-xs text-slate-400">{{ $t('socialHub.selectThreadDesc') }}</p>
        </div>

        <template v-else>
          <!-- Thread Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
            <div class="flex items-center gap-3">
              <div
                class="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                :class="
                  activeUnifiedThread.platform === 'facebook'
                    ? 'bg-indigo-600'
                    : activeUnifiedThread.isPersonal
                      ? 'bg-emerald-600'
                      : 'bg-sky-600'
                "
              >
                {{ initialsFor(activeUnifiedThread.customerName) }}
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm font-bold text-slate-900">
                    {{ activeUnifiedThread.customerName }}
                  </h2>
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    :class="
                      activeUnifiedThread.platform === 'facebook'
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'bg-sky-50 text-sky-700'
                    "
                  >
                    {{ activeUnifiedThread.sourceLabel }}
                  </span>
                </div>
                <p class="text-[11px] font-mono text-slate-400">
                  {{ activeUnifiedThread.handleOrId }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <NuxtLink
                to="/dashboard/sell"
                class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <ShoppingCart class="h-3.5 w-3.5" />
                <span>{{ $t('fbChat.openPosBtn') }}</span>
              </NuxtLink>

              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                :disabled="isLoadingThread"
                @click="loadActiveThreadMessages(activeUnifiedThread)"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoadingThread }" />
              </button>
            </div>
          </div>

          <!-- Thread Messages Feed -->
          <div
            ref="messagesContainerRef"
            class="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-5"
          >
            <div v-if="isLoadingThread && activeMessages.length === 0" class="py-10 text-center text-xs text-slate-500">
              {{ $t('common.loading') }}
            </div>

            <div
              v-for="msg in activeMessages"
              :key="msg.id"
              class="flex"
              :class="msg.isFromBusiness ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-[78%] space-y-1.5 rounded-2xl px-4 py-2.5 text-sm shadow-xs"
                :class="
                  msg.isFromBusiness
                    ? activeUnifiedThread.platform === 'facebook'
                      ? 'rounded-br-sm bg-indigo-600 text-white'
                      : 'rounded-br-sm bg-sky-600 text-white'
                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                "
              >
                <p
                  class="text-[10px] font-semibold"
                  :class="msg.isFromBusiness ? 'text-white/80' : 'text-slate-500'"
                >
                  {{ msg.senderName }} · {{ formatTime(msg.createdTime) }}
                </p>

                <!-- Facebook Attachments -->
                <template v-if="msg.fbAttachments.length > 0">
                  <div v-for="att in msg.fbAttachments" :key="att.id" class="space-y-1">
                    <img
                      v-if="att.image_url"
                      :src="att.image_url"
                      :alt="att.name || $t('fbChat.downloadAttachment')"
                      class="max-h-56 rounded-lg border border-black/10 object-contain"
                    >
                    <a
                      v-else-if="att.file_url || att.video_url"
                      :href="att.file_url || att.video_url || '#'"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-2.5 py-1 text-xs font-semibold underline"
                    >
                      <Paperclip class="h-3.5 w-3.5" />
                      <span>{{ att.name || $t('fbChat.downloadAttachment') }}</span>
                    </a>
                  </div>
                </template>

                <!-- Telegram Attachment Lazy Preview -->
                <div v-if="msg.tgHasMedia && msg.tgNumericId" class="space-y-1.5">
                  <template v-if="tgMediaCache[msg.tgNumericId]">
                    <img
                      v-if="tgMediaCache[msg.tgNumericId]!.mime_type.startsWith('image/')"
                      :src="tgMediaCache[msg.tgNumericId]!.data_url"
                      :alt="tgMediaCache[msg.tgNumericId]!.file_name || $t('tgChat.mediaPhoto')"
                      class="max-h-56 rounded-lg border border-black/10 object-contain"
                    >
                    <a
                      v-else
                      :href="tgMediaCache[msg.tgNumericId]!.data_url"
                      :download="tgMediaCache[msg.tgNumericId]!.file_name || 'attachment'"
                      class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 underline"
                    >
                      <Paperclip class="h-3.5 w-3.5" />
                      <span>{{ tgMediaCache[msg.tgNumericId]!.file_name || $t('tgChat.mediaDocument') }}</span>
                    </a>
                  </template>
                  <button
                    v-else
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    :disabled="Boolean(tgLoadingMedia[msg.tgNumericId])"
                    @click="loadTgMessageMedia(msg.tgNumericId!)"
                  >
                    <Paperclip class="h-3.5 w-3.5" />
                    <span>
                      {{
                        tgLoadingMedia[msg.tgNumericId]
                          ? $t('tgChat.loadingAttachment')
                          : $t('tgChat.loadAttachmentBtn', { type: msg.tgMediaType || $t('tgChat.mediaDocument') })
                      }}
                    </span>
                  </button>
                </div>

                <p v-if="msg.text" class="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                  {{ msg.text }}
                </p>
              </div>
            </div>
          </div>

          <!-- Composer -->
          <div class="space-y-2.5 border-t border-slate-200 bg-white p-4">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-500">{{ $t('tgChat.quickReplyLabel') }}</span>
              <button
                v-for="preset in quickPresets"
                :key="preset"
                type="button"
                class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                @click="appendReplyDraft(preset)"
              >
                {{ preset }}
              </button>

              <select
                v-model="selectedChatProductId"
                class="ml-auto rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                @change="insertChatProductQuote"
              >
                <option :value="null">{{ $t('tgChat.insertProductPlaceholder') }}</option>
                <option v-for="prod in products" :key="prod.id" :value="prod.id">
                  {{ prod.name }} — {{ formatCurrency(prod.price) }}
                </option>
              </select>
            </div>

            <form class="flex items-end gap-2" @submit.prevent="submitUnifiedReply">
              <textarea
                v-model="replyDraft"
                rows="2"
                :placeholder="
                  activeUnifiedThread.platform === 'facebook'
                    ? $t('socialHub.replyPlaceholderFb')
                    : $t('socialHub.replyPlaceholderTg')
                "
                class="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @keydown.enter.exact.prevent="submitUnifiedReply"
              />
              <button
                type="submit"
                :disabled="isSendingReply || !replyDraft.trim()"
                class="inline-flex h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send class="h-4 w-4" />
                <span>{{ isSendingReply ? $t('fbLive.sending') : $t('fbLive.sendBtn') }}</span>
              </button>
            </form>
          </div>
        </template>
      </section>
    </div>

    <!-- ==================== TAB 2: CROSS-POST & UNIFIED HISTORY ==================== -->
    <div v-else-if="activeTab === 'posts'" class="space-y-5">
      <!-- Cross-Post Composer Card -->
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div class="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">{{ $t('socialHub.composeCardTitle') }}</h2>
            <p class="text-xs text-slate-500">{{ $t('socialHub.composeCardDesc') }}</p>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 self-start rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:self-auto"
            :disabled="composer.productIds.length === 0"
            @click="autoFillCaption"
          >
            <Sparkles class="h-3.5 w-3.5" />
            <span>{{ $t('socialHub.autoGenerateBtn') }}</span>
          </button>
        </div>

        <form class="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12" @submit.prevent="submitCrossPost">
          <!-- Left: Product Picker & Channels -->
          <div class="space-y-4 lg:col-span-5">
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-slate-700">
                {{ $t('socialHub.selectProductsLabel') }}
              </label>
              <p class="mb-2 text-[11px] text-slate-500">{{ $t('socialHub.noProductsSelected') }}</p>
              <div class="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
                <label
                  v-for="prod in products"
                  :key="prod.id"
                  class="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition"
                  :class="
                    composer.productIds.includes(prod.id)
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  "
                >
                  <div class="flex min-w-0 items-center gap-2">
                    <input
                      v-model="composer.productIds"
                      type="checkbox"
                      :value="prod.id"
                      class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    >
                    <span class="truncate font-semibold">{{ prod.name }}</span>
                  </div>
                  <span class="shrink-0 font-mono text-[11px] font-semibold text-emerald-700">
                    {{ formatCurrency(prod.price) }}
                  </span>
                </label>
              </div>
            </div>

            <div class="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p class="text-xs font-bold text-slate-800">{{ $t('socialHub.targetChannelsLabel') }}</p>

              <!-- Facebook Target -->
              <div class="space-y-1.5">
                <label class="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    v-model="composer.publishFb"
                    type="checkbox"
                    :disabled="activeFbPages.length === 0"
                    class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  >
                  <span>{{ $t('socialHub.targetFacebook') }}</span>
                </label>

                <select
                  v-if="composer.publishFb && activeFbPages.length > 0"
                  v-model="composer.facebookSettingId"
                  :aria-label="$t('socialHub.fbPageSelectLabel')"
                  class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option v-for="p in activeFbPages" :key="p.id" :value="p.id">
                    {{ p.page_name || p.name }} ({{ p.page_id }})
                  </option>
                </select>
                <p v-else-if="activeFbPages.length === 0" class="text-[11px] text-amber-700">
                  {{ $t('socialHub.noActiveFbPage') }}
                </p>
              </div>

              <!-- Telegram Target -->
              <div class="space-y-1.5 border-t border-slate-200/80 pt-2.5">
                <label class="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    v-model="composer.publishTg"
                    type="checkbox"
                    :disabled="activeTgBots.length === 0"
                    class="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  >
                  <span>{{ $t('socialHub.targetTelegram') }}</span>
                </label>

                <select
                  v-if="composer.publishTg && activeTgBots.length > 0"
                  v-model="composer.telegramSettingId"
                  :aria-label="$t('socialHub.tgBotSelectLabel')"
                  class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option v-for="b in activeTgBots" :key="b.id" :value="b.id">
                    {{ b.name }} ({{ b.channel_title || b.channel_id }})
                  </option>
                </select>
                <p v-else-if="activeTgBots.length === 0" class="text-[11px] text-amber-700">
                  {{ $t('socialHub.noActiveTgBot') }}
                </p>
              </div>
            </div>
          </div>

          <!-- Right: Caption, Options & Publish -->
          <div class="space-y-3.5 lg:col-span-7">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('socialHub.captionLabel') }}
              </label>
              <textarea
                v-model="composer.message"
                rows="5"
                :placeholder="$t('socialHub.captionPlaceholder')"
                class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  {{ $t('socialHub.linkUrlLabel') }}
                </label>
                <input
                  v-model.trim="composer.linkUrl"
                  type="url"
                  :placeholder="$t('socialHub.linkUrlPlaceholder')"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
              </div>

              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  {{ $t('socialHub.tgButtonTextLabel') }}
                </label>
                <input
                  v-model.trim="composer.tgButtonText"
                  type="text"
                  :placeholder="$t('socialHub.tgButtonTextPlaceholder')"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label class="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  v-model="composer.attachProductImages"
                  type="checkbox"
                  class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                >
                <span>{{ $t('socialHub.includeImagesLabel', { count: selectedProductImages.length }) }}</span>
              </label>

              <button
                type="submit"
                :disabled="isPublishingCrossPost"
                class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <Send class="h-4 w-4" />
                <span>
                  {{ isPublishingCrossPost ? $t('socialHub.publishingBtn') : $t('socialHub.publishBtn') }}
                </span>
              </button>
            </div>
          </div>
        </form>
      </section>

      <!-- Unified Post History Table -->
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">{{ $t('socialHub.historyTitle') }}</h2>
            <p class="text-xs text-slate-500">{{ $t('socialHub.historyDesc') }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-56">
              <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                v-model.trim="postSearch"
                type="search"
                :placeholder="$t('socialHub.searchPostsPlaceholder')"
                class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
              >
            </div>

            <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="postPlatformFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="postPlatformFilter = 'all'"
              >
                {{ $t('socialHub.filterAllPlatforms') }}
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="postPlatformFilter === 'facebook' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="postPlatformFilter = 'facebook'"
              >
                {{ $t('socialHub.filterFacebook') }}
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="postPlatformFilter === 'telegram' ? 'bg-sky-600 text-white' : 'text-slate-600'"
                @click="postPlatformFilter = 'telegram'"
              >
                {{ $t('socialHub.filterTelegram') }}
              </button>
            </div>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              :disabled="isSyncingFbFeed"
              @click="handleSyncFbFeed"
            >
              <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isSyncingFbFeed }" />
              <span>{{ $t('socialHub.syncFbFeedBtn') }}</span>
            </button>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-5 py-3">{{ $t('socialHub.colPlatform') }}</th>
                <th class="px-4 py-3">{{ $t('socialHub.colProduct') }}</th>
                <th class="px-4 py-3">{{ $t('socialHub.colMetrics') }}</th>
                <th class="px-4 py-3">{{ $t('socialHub.colDate') }}</th>
                <th class="px-5 py-3 text-right">{{ $t('socialHub.colActions') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-if="filteredUnifiedPosts.length === 0">
                <td colspan="5" class="px-5 py-10 text-center text-xs text-slate-500">
                  {{ $t('socialHub.emptyPosts') }}
                </td>
              </tr>

              <tr v-for="row in filteredUnifiedPosts" :key="row.key" class="transition hover:bg-slate-50/80">
                <td class="px-5 py-3.5">
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    :class="
                      row.platform === 'facebook'
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'bg-sky-50 text-sky-700'
                    "
                  >
                    {{ row.platform === 'facebook' ? $t('socialHub.filterFacebook') : $t('socialHub.filterTelegram') }}
                  </span>
                  <p class="mt-1 text-xs font-medium text-slate-600">{{ row.channelLabel }}</p>
                </td>

                <td class="px-4 py-3.5">
                  <p class="font-semibold text-slate-900">{{ row.productName }}</p>
                  <p class="mt-0.5 max-w-md truncate text-xs text-slate-500" :title="row.message">
                    {{ row.message.replace(/\s+/g, ' ').trim() }}
                  </p>
                  <p v-if="row.errorMessage" class="mt-1 max-w-md truncate text-[11px] text-rose-600">
                    {{ row.errorMessage }}
                  </p>
                </td>

                <td class="px-4 py-3.5">
                  <span
                    class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    :class="row.status === 'sent' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
                  >
                    {{ row.status === 'sent' ? $t('common.sent') : $t('common.failed') }}
                  </span>
                  <div v-if="row.platform === 'facebook' && row.fbPost" class="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                    <span>👍 {{ row.fbPost.likes_count }}</span>
                    <span>💬 {{ row.fbPost.comments_count }}</span>
                    <span>🛒 {{ row.fbPost.sell_stats.orders_count }}</span>
                  </div>
                </td>

                <td class="px-4 py-3.5 text-xs text-slate-500">
                  {{ formatTime(row.timestamp) }}
                </td>

                <td class="px-5 py-3.5 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      :title="$t('postPreview.title')"
                      @click="openPreview(row)"
                    >
                      <Eye class="h-3.5 w-3.5" />
                    </button>

                    <button
                      v-if="row.platform === 'facebook' && row.fbPost && row.status === 'sent'"
                      type="button"
                      class="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      @click="openFbEngagement(row.fbPost)"
                    >
                      {{ $t('dashboard.commentsReplyBtn') }}
                    </button>

                    <button
                      v-if="row.status === 'failed'"
                      type="button"
                      class="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                      :title="$t('common.retry')"
                      @click="retryUnifiedPost(row)"
                    >
                      <RefreshCw class="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      class="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      :title="$t('common.delete')"
                      @click="promptDeletePost(row)"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- ==================== TAB 3: CHANNELS & LIVE OVERVIEW ==================== -->
    <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <!-- Facebook Pages + Live Videos -->
      <section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 class="text-base font-bold text-slate-900">{{ $t('socialHub.fbChannelsHeading') }}</h2>
          <NuxtLink
            to="/dashboard/settings/facebook"
            class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Settings class="h-3.5 w-3.5" />
            <span>{{ $t('socialHub.manageFbSettingsBtn') }}</span>
          </NuxtLink>
        </div>

        <div v-if="fbSettings.length === 0" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          {{ $t('socialHub.noActiveFbPage') }}
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="page in fbSettings"
            :key="page.id"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-900">
                  {{ page.page_name || page.name }}
                </p>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  :class="page.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'"
                >
                  {{ page.is_active ? $t('socialHub.activeStatus') : $t('socialHub.inactiveStatus') }}
                </span>
              </div>
              <p class="mt-0.5 font-mono text-[11px] text-slate-500">
                ID: {{ page.page_id }} · {{ page.graph_api_version }}
              </p>
            </div>

            <button
              type="button"
              class="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
              :disabled="testingChannelKey === `fb:${page.id}`"
              @click="testFbConnection(page.id)"
            >
              {{ testingChannelKey === `fb:${page.id}` ? $t('socialHub.testingBtn') : $t('socialHub.testConnBtn') }}
            </button>
          </div>
        </div>

        <!-- Live Streams Summary -->
        <div class="border-t border-slate-100 pt-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500">
              {{ $t('socialHub.liveVideosTitle') }}
            </h3>
            <NuxtLink
              to="/dashboard/post/facebook_live"
              class="text-xs font-semibold text-rose-600 hover:underline"
            >
              {{ $t('socialHub.viewLiveComments') }}
            </NuxtLink>
          </div>

          <p v-if="liveVideos.length === 0" class="mt-2 text-xs text-slate-400">
            {{ $t('socialHub.noLiveVideos') }}
          </p>

          <div v-else class="mt-2 space-y-2">
            <div
              v-for="vid in liveVideos.slice(0, 4)"
              :key="vid.id"
              class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <div class="min-w-0">
                <p class="truncate font-semibold text-slate-800">{{ vid.title || vid.id }}</p>
                <p class="text-[11px] text-slate-500">{{ vid.status }}</p>
              </div>
              <NuxtLink
                to="/dashboard/post/facebook_live"
                class="shrink-0 rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                {{ $t('socialHub.liveStudioBtn') }}
              </NuxtLink>
            </div>
          </div>
        </div>
      </section>

      <!-- Telegram Bots & Personal Accounts -->
      <section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 class="text-base font-bold text-slate-900">{{ $t('socialHub.tgChannelsHeading') }}</h2>
          <NuxtLink
            to="/dashboard/settings/telegram"
            class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Settings class="h-3.5 w-3.5" />
            <span>{{ $t('socialHub.manageTgSettingsBtn') }}</span>
          </NuxtLink>
        </div>

        <!-- Personal MTProto Accounts -->
        <div v-if="tgPersonalAccounts.length > 0" class="space-y-2">
          <div
            v-for="acc in tgPersonalAccounts"
            :key="`tg-p-${acc.id}`"
            class="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-900">
                  {{ acc.display_name || acc.label }}
                </p>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  :class="acc.is_connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'"
                >
                  {{ acc.is_connected ? $t('socialHub.personalOnline') : $t('socialHub.personalOffline') }}
                </span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-500">
                {{ acc.username || acc.phone_number_masked }}
              </p>
            </div>
            <NuxtLink
              to="/dashboard/post/telegram_chat"
              class="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              {{ $t('socialHub.openFullTgChat') }}
            </NuxtLink>
          </div>
        </div>

        <!-- Telegram Bots -->
        <div v-if="tgSettings.length === 0 && tgPersonalAccounts.length === 0" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          {{ $t('socialHub.noActiveTgBot') }}
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="bot in tgSettings"
            :key="`tg-b-${bot.id}`"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-900">{{ bot.name }}</p>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  :class="bot.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'"
                >
                  {{ bot.is_active ? $t('socialHub.activeStatus') : $t('socialHub.inactiveStatus') }}
                </span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-500">
                {{ bot.bot_username || bot.channel_id }}
              </p>
            </div>

            <button
              type="button"
              class="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50"
              :disabled="testingChannelKey === `tg:${bot.id}`"
              @click="testTgConnection(bot.id)"
            >
              {{ testingChannelKey === `tg:${bot.id}` ? $t('socialHub.testingBtn') : $t('socialHub.testConnBtn') }}
            </button>
          </div>
        </div>
      </section>
    </div>

    <!-- Reusable Modals -->
    <FacebookEngagementModal
      :open="engagementOpen"
      :post="selectedFbPostForModal"
      @close="engagementOpen = false"
    />

    <PostPreviewModal
      :open="previewState.open"
      :platform="previewState.platform"
      :title="previewState.title"
      :subtitle="previewState.subtitle"
      :author-title="previewState.authorTitle"
      :message="previewState.message"
      :media="previewState.media"
      :loading="previewState.loading"
      :error="previewState.error"
      :status="previewState.status"
      :external-id="previewState.externalId"
      :sent-at="previewState.sentAt"
      :link="previewState.link"
      :button-text="previewState.buttonText"
      :button-url="previewState.buttonUrl"
      :parse-mode="previewState.parseMode"
      :likes-count="previewState.likesCount"
      :comments-count="previewState.commentsCount"
      :shares-count="previewState.sharesCount"
      :sell-stats="previewState.sellStats"
      @close="previewState.open = false"
    />

    <ConfirmModal
      :open="Boolean(pendingDeleteRow)"
      :title="$t('socialHub.deletePostTitle')"
      :message="
        $t('socialHub.deletePostMsg', {
          platform: pendingDeleteRow?.platform === 'facebook' ? $t('socialHub.filterFacebook') : $t('socialHub.filterTelegram'),
        })
      "
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDeletePost"
      @cancel="pendingDeleteRow = null"
    />
  </div>
</template>

<script setup lang="ts">
import {
  Eye,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  ShoppingCart,
  Sparkles,
  Trash2,
  TrendingUp,
} from '@lucide/vue'
import type { FacebookPostRecord, FacebookPostSellStats } from '~/composables/useFacebookPosts'
import type {
  FacebookChatAttachment,
  FacebookChatConversationItem,
  FacebookChatMessageEvent,
  FacebookChatMessageItem,
  FacebookLiveVideoItem,
} from '~/composables/useFacebookSocket'
import type {
  TelegramChatConversationItem,
  TelegramChatMessageEvent,
  TelegramChatMessageItem,
} from '~/composables/useTelegramChat'
import type { TelegramPostRecord } from '~/composables/useTelegramPosts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Social Hub',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('socialHub.pageTitle')),
})

const { settings: fbSettings, fetchFacebookSettings, testSavedFacebookConnection } = useFacebookSettings()
const { settings: tgSettings, fetchTelegramSettings, testSavedTelegramConnection } = useTelegramSettings()
const {
  posts: fbPosts,
  fetchFacebookPosts,
  fetchFacebookPostDetail,
  publishToFacebook,
  retryFacebookPost,
  deleteFacebookPost,
  syncFacebookPagePosts,
} = useFacebookPosts()
const {
  posts: tgPosts,
  fetchTelegramPosts,
  fetchTelegramPostDetail,
  publishToTelegram,
  retryTelegramPost,
  deleteTelegramPost,
} = useTelegramPosts()
const { products, fetchProducts } = useProducts()

const {
  isConnected: fbSocketConnected,
  connectSocket: connectFbSocket,
  watchChat: watchFbChat,
  unwatchChat: unwatchFbChat,
  onSocketEvent: onFbSocketEvent,
  fetchLiveVideos,
  fetchChatConversations: fetchFbConversations,
  fetchChatMessages: fetchFbMessages,
  sendChatMessage: sendFbMessage,
} = useFacebookSocket()

const {
  isConnected: tgSocketConnected,
  personalAccounts: tgPersonalAccounts,
  connectSocket: connectTgSocket,
  watchChat: watchTgChat,
  unwatchChat: unwatchTgChat,
  onSocketEvent: onTgSocketEvent,
  fetchPersonalAccounts,
  fetchChatConversations: fetchTgConversations,
  fetchChatMessages: fetchTgMessages,
  fetchMessageMedia: fetchTgMedia,
  sendChatMessage: sendTgMessage,
} = useTelegramChat()

interface UnifiedInboxThread {
  key: string
  platform: 'facebook' | 'telegram'
  customerName: string
  handleOrId: string
  sourceLabel: string
  snippet: string
  unreadCount: number
  updatedTime: string
  isPersonal: boolean
  fbConv?: FacebookChatConversationItem
  fbSettingId?: number
  tgConv?: TelegramChatConversationItem
}

interface UnifiedDisplayMessage {
  id: string
  senderName: string
  text: string
  isFromBusiness: boolean
  createdTime: string
  fbAttachments: FacebookChatAttachment[]
  tgNumericId: number | null
  tgHasMedia: boolean
  tgMediaType: string | null
}

interface UnifiedPostRow {
  key: string
  platform: 'facebook' | 'telegram'
  id: number
  channelLabel: string
  productName: string
  message: string
  status: 'sent' | 'failed'
  errorMessage: string | null
  timestamp: string
  fbPost?: FacebookPostRecord
  tgPost?: TelegramPostRecord
}

const activeTab = ref<'inbox' | 'posts' | 'channels'>('inbox')
const isSyncingAll = ref(false)
const isLoadingInbox = ref(false)
const isLoadingThread = ref(false)
const isSendingReply = ref(false)
const isPublishingCrossPost = ref(false)
const isSyncingFbFeed = ref(false)
const testingChannelKey = ref('')

const pageSuccess = ref('')
const pageError = ref('')

// Inbox State
const inboxSearch = ref('')
const inboxPlatformFilter = ref<'all' | 'facebook' | 'telegram' | 'unread'>('all')
const fbConversations = ref<FacebookChatConversationItem[]>([])
const activeFbPageName = ref('')
const activeFbSettingId = ref<number | undefined>(undefined)
const tgConversationsList = ref<TelegramChatConversationItem[]>([])
const tgSourceLabels = reactive<Record<string, string>>({})
const activeInboxKey = ref<string | null>(null)
const activeMessages = ref<UnifiedDisplayMessage[]>([])
const replyDraft = ref('')
const selectedChatProductId = ref<number | null>(null)
const messagesContainerRef = ref<HTMLDivElement | null>(null)
const tgMediaCache = reactive<Record<number, { data_url: string; mime_type: string; file_name: string | null }>>({})
const tgLoadingMedia = reactive<Record<number, boolean>>({})

// Cross-post Composer State
const composer = reactive({
  productIds: [] as number[],
  publishFb: true,
  publishTg: true,
  facebookSettingId: undefined as number | undefined,
  telegramSettingId: undefined as number | undefined,
  message: '',
  linkUrl: '',
  tgButtonText: '',
  attachProductImages: true,
})
const postSearch = ref('')
const postPlatformFilter = ref<'all' | 'facebook' | 'telegram'>('all')
const pendingDeleteRow = ref<UnifiedPostRow | null>(null)

// Live & Engagement Modals
const liveVideos = ref<FacebookLiveVideoItem[]>([])
const engagementOpen = ref(false)
const selectedFbPostForModal = ref<FacebookPostRecord | null>(null)

const previewState = reactive({
  open: false,
  platform: 'facebook' as 'facebook' | 'telegram',
  title: '',
  subtitle: '',
  authorTitle: '',
  message: '',
  media: [] as string[],
  loading: false,
  error: '',
  status: 'sent' as 'sent' | 'failed',
  externalId: null as string | number | null,
  sentAt: null as string | null,
  link: null as string | null,
  buttonText: null as string | null,
  buttonUrl: null as string | null,
  parseMode: 'HTML' as 'HTML' | 'MarkdownV2',
  likesCount: 0,
  commentsCount: 0,
  sharesCount: 0,
  sellStats: undefined as FacebookPostSellStats | undefined,
})

const activeFbPages = computed(() => fbSettings.value.filter((s) => s.is_active))
const activeTgBots = computed(() => tgSettings.value.filter((s) => s.is_active))
const activeTgSourcesCount = computed(
  () => tgPersonalAccounts.value.filter((a) => a.is_active).length + activeTgBots.value.length,
)

const failedPostsCount = computed(
  () =>
    fbPosts.value.filter((p) => p.status === 'failed').length +
    tgPosts.value.filter((p) => p.status === 'failed').length,
)

const fbUnreadCount = computed(() =>
  fbConversations.value.reduce((sum, c) => sum + (c.unread_count || 0), 0),
)
const tgUnreadCount = computed(() =>
  tgConversationsList.value.reduce((sum, c) => sum + (c.unread_count || 0), 0),
)
const totalUnreadChats = computed(() => fbUnreadCount.value + tgUnreadCount.value)

const totalFbLikes = computed(() =>
  fbPosts.value.reduce((sum, p) => sum + (p.likes_count || 0), 0),
)
const totalFbComments = computed(() =>
  fbPosts.value.reduce((sum, p) => sum + (p.comments_count || 0), 0),
)
const totalFbOrders = computed(() =>
  fbPosts.value.reduce((sum, p) => sum + (p.sell_stats?.orders_count || 0), 0),
)
const totalFbRevenue = computed(() =>
  fbPosts.value.reduce((sum, p) => sum + (p.sell_stats?.revenue || 0), 0),
)

const quickPresets = computed(() => [
  t('tgChat.quickReply1'),
  t('tgChat.quickReply2'),
  t('tgChat.quickReply3'),
])

const selectedProductImages = computed(() => {
  const urls: string[] = []
  for (const id of composer.productIds) {
    const prod = products.value.find((p) => p.id === id)
    if (prod?.image) urls.push(prod.image)
  }
  return urls.slice(0, 10)
})

const unifiedConversations = computed<UnifiedInboxThread[]>(() => {
  const list: UnifiedInboxThread[] = []

  for (const c of fbConversations.value) {
    list.push({
      key: `fb:${c.id}`,
      platform: 'facebook',
      customerName: c.customer_name,
      handleOrId: c.customer_id || c.id,
      sourceLabel: activeFbPageName.value || 'Facebook Page',
      snippet: c.snippet,
      unreadCount: c.unread_count || 0,
      updatedTime: c.updated_time,
      isPersonal: false,
      fbConv: c,
      fbSettingId: activeFbSettingId.value,
    })
  }

  for (const c of tgConversationsList.value) {
    const srcKey = c.personal_account_id ? `p:${c.personal_account_id}` : `b:${c.telegram_setting_id ?? 0}`
    list.push({
      key: `tg:${c.id}`,
      platform: 'telegram',
      customerName: c.customer_name,
      handleOrId: c.customer_username || c.chat_id,
      sourceLabel: tgSourceLabels[srcKey] || (c.is_personal_account ? 'Telegram Personal' : 'Telegram Bot'),
      snippet: c.snippet,
      unreadCount: c.unread_count || 0,
      updatedTime: c.updated_time,
      isPersonal: Boolean(c.is_personal_account || c.is_business_chat),
      tgConv: c,
    })
  }

  return list.sort((a, b) => new Date(b.updatedTime).getTime() - new Date(a.updatedTime).getTime())
})

const filteredInboxConversations = computed(() => {
  const q = inboxSearch.value.toLowerCase()
  return unifiedConversations.value.filter((item) => {
    if (inboxPlatformFilter.value === 'facebook' && item.platform !== 'facebook') return false
    if (inboxPlatformFilter.value === 'telegram' && item.platform !== 'telegram') return false
    if (inboxPlatformFilter.value === 'unread' && item.unreadCount <= 0) return false
    if (!q) return true
    return (
      item.customerName.toLowerCase().includes(q) ||
      item.handleOrId.toLowerCase().includes(q) ||
      item.snippet.toLowerCase().includes(q)
    )
  })
})

const activeUnifiedThread = computed(
  () => unifiedConversations.value.find((item) => item.key === activeInboxKey.value) ?? null,
)

const unifiedPosts = computed<UnifiedPostRow[]>(() => {
  const rows: UnifiedPostRow[] = []

  for (const p of fbPosts.value) {
    rows.push({
      key: `fb-post:${p.id}`,
      platform: 'facebook',
      id: p.id,
      channelLabel: p.page_name || p.page_id,
      productName: p.product_name,
      message: p.message,
      status: p.status,
      errorMessage: p.error_message,
      timestamp: p.sent_at || p.created_at,
      fbPost: p,
    })
  }

  for (const p of tgPosts.value) {
    rows.push({
      key: `tg-post:${p.id}`,
      platform: 'telegram',
      id: p.id,
      channelLabel: p.channel_title || p.channel_id,
      productName: p.product_name,
      message: p.caption,
      status: p.status,
      errorMessage: p.error_message,
      timestamp: p.sent_at || p.created_at,
      tgPost: p,
    })
  }

  return rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
})

const filteredUnifiedPosts = computed(() => {
  const q = postSearch.value.toLowerCase()
  return unifiedPosts.value.filter((row) => {
    if (postPlatformFilter.value !== 'all' && row.platform !== postPlatformFilter.value) return false
    if (!q) return true
    return (
      row.productName.toLowerCase().includes(q) ||
      row.channelLabel.toLowerCase().includes(q) ||
      row.message.toLowerCase().includes(q)
    )
  })
})

function extractError(err: unknown, fallback: string): string {
  const e = err as { data?: { message?: string | string[] }; message?: string }
  const msg = e?.data?.message
  if (Array.isArray(msg) && msg.length > 0) return msg[0] || fallback
  if (typeof msg === 'string' && msg) return msg
  return e?.message || fallback
}

function initialsFor(name: string): string {
  return (
    name
      .replace(/^@/, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? '')
      .join('')
      .toUpperCase() || 'CH'
  )
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(locale.value === 'en' ? 'en-US' : 'km-KH', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesContainerRef.value) {
      messagesContainerRef.value.scrollTop = messagesContainerRef.value.scrollHeight
    }
  })
}

async function loadUnifiedInbox() {
  isLoadingInbox.value = true
  try {
    const jobs: Array<Promise<void>> = []

    if (activeFbPages.value.length > 0) {
      const defFb = activeFbPages.value.find((p) => p.is_default) ?? activeFbPages.value[0]!
      activeFbSettingId.value = defFb.id
      activeFbPageName.value = defFb.page_name || defFb.name
      jobs.push(
        fetchFbConversations(defFb.id)
          .then((res) => {
            fbConversations.value = res.conversations
            watchFbChat(res.setting_id)
          })
          .catch(() => {}),
      )
    }

    const nextTgConvs: TelegramChatConversationItem[] = []

    for (const acc of tgPersonalAccounts.value.filter((a) => a.is_active)) {
      tgSourceLabels[`p:${acc.id}`] = acc.display_name || acc.username || acc.label
      jobs.push(
        fetchTgConversations({ personalAccountId: acc.id })
          .then((res) => {
            nextTgConvs.push(...res.conversations)
            watchTgChat({ personalAccountId: acc.id })
          })
          .catch(() => {}),
      )
    }

    for (const bot of activeTgBots.value) {
      tgSourceLabels[`b:${bot.id}`] = bot.bot_username || bot.name
      jobs.push(
        fetchTgConversations({ settingId: bot.id })
          .then((res) => {
            nextTgConvs.push(...res.conversations)
            watchTgChat({ settingId: bot.id })
          })
          .catch(() => {}),
      )
    }

    await Promise.all(jobs)

    // Deduplicate TG conversations by ID
    const tgDedup = new Map<number, TelegramChatConversationItem>()
    for (const c of nextTgConvs) {
      tgDedup.set(c.id, c)
    }
    tgConversationsList.value = Array.from(tgDedup.values())

    if (!activeInboxKey.value && unifiedConversations.value.length > 0) {
      await selectUnifiedThread(unifiedConversations.value[0]!)
    }
  } finally {
    isLoadingInbox.value = false
  }
}

async function loadActiveThreadMessages(thread: UnifiedInboxThread) {
  isLoadingThread.value = true
  pageError.value = ''
  try {
    if (thread.platform === 'facebook' && thread.fbConv) {
      const res = await fetchFbMessages(thread.fbConv.id, thread.fbSettingId)
      activeMessages.value = res.messages.map((m) => ({
        id: `fb:${m.id}`,
        senderName: m.sender_name,
        text: m.message,
        isFromBusiness: m.is_from_page,
        createdTime: m.created_time,
        fbAttachments: m.attachments,
        tgNumericId: null,
        tgHasMedia: false,
        tgMediaType: null,
      }))
    } else if (thread.platform === 'telegram' && thread.tgConv) {
      const res = await fetchTgMessages(
        thread.tgConv.id,
        thread.tgConv.telegram_setting_id ?? undefined,
      )
      activeMessages.value = res.messages.map((m) => ({
        id: `tg:${m.id}`,
        senderName: m.sender_name,
        text: m.message,
        isFromBusiness: m.is_from_bot,
        createdTime: m.created_time,
        fbAttachments: [],
        tgNumericId: m.id,
        tgHasMedia: m.has_media,
        tgMediaType: m.media_type,
      }))
    }
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errLoadMessages'))
  } finally {
    isLoadingThread.value = false
  }
}

async function selectUnifiedThread(thread: UnifiedInboxThread) {
  activeInboxKey.value = thread.key
  if (thread.fbConv) {
    thread.fbConv.unread_count = 0
    watchFbChat(thread.fbSettingId, thread.fbConv.id)
  } else if (thread.tgConv) {
    thread.tgConv.unread_count = 0
    watchTgChat({
      settingId: thread.tgConv.telegram_setting_id ?? undefined,
      personalAccountId: thread.tgConv.personal_account_id ?? undefined,
      conversationId: thread.tgConv.id,
    })
  }
  await loadActiveThreadMessages(thread)
}

async function loadTgMessageMedia(msgId: number) {
  if (tgMediaCache[msgId] || tgLoadingMedia[msgId]) return
  tgLoadingMedia[msgId] = true
  try {
    tgMediaCache[msgId] = await fetchTgMedia(msgId)
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('tgChat.errLoadMedia'))
  } finally {
    tgLoadingMedia[msgId] = false
  }
}

function appendReplyDraft(text: string) {
  replyDraft.value = replyDraft.value ? `${replyDraft.value} ${text}` : text
}

function insertChatProductQuote() {
  if (!selectedChatProductId.value) return
  const prod = products.value.find((p) => p.id === selectedChatProductId.value)
  if (prod) {
    appendReplyDraft(`${prod.name} — ${formatCurrency(prod.price)}`)
  }
  selectedChatProductId.value = null
}

async function submitUnifiedReply() {
  const thread = activeUnifiedThread.value
  const text = replyDraft.value.trim()
  if (!thread || !text || isSendingReply.value) return

  isSendingReply.value = true
  pageError.value = ''
  try {
    if (thread.platform === 'facebook' && thread.fbConv) {
      const recipientId = thread.fbConv.customer_id || ''
      const res = await sendFbMessage(thread.fbConv.id, recipientId, text, thread.fbSettingId)
      const sentId = `fb:${res.message.id}`
      if (!activeMessages.value.some((m) => m.id === sentId)) {
        activeMessages.value.push({
          id: sentId,
          senderName: res.message.sender_name,
          text: res.message.message,
          isFromBusiness: true,
          createdTime: res.message.created_time,
          fbAttachments: res.message.attachments,
          tgNumericId: null,
          tgHasMedia: false,
          tgMediaType: null,
        })
      }
      thread.fbConv.snippet = text
      thread.fbConv.updated_time = res.message.created_time
    } else if (thread.platform === 'telegram' && thread.tgConv) {
      const res = await sendTgMessage(thread.tgConv.id, text, {
        telegramSettingId: thread.tgConv.telegram_setting_id ?? undefined,
        personalAccountId: thread.tgConv.personal_account_id ?? undefined,
      })
      const sentId = `tg:${res.message.id}`
      if (!activeMessages.value.some((m) => m.id === sentId)) {
        activeMessages.value.push({
          id: sentId,
          senderName: res.message.sender_name,
          text: res.message.message,
          isFromBusiness: true,
          createdTime: res.message.created_time,
          fbAttachments: [],
          tgNumericId: res.message.id,
          tgHasMedia: false,
          tgMediaType: null,
        })
      }
      thread.tgConv.snippet = text
      thread.tgConv.updated_time = res.message.created_time
    }
    replyDraft.value = ''
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errSend'))
  } finally {
    isSendingReply.value = false
  }
}

function autoFillCaption() {
  if (composer.productIds.length === 0) return
  const lines = composer.productIds
    .map((id) => products.value.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => {
      const discountTxt = p.discount > 0 ? ` (-$${p.discount})` : ''
      return `✨ ${p.name} — ${formatCurrency(p.price)}${discountTxt}`
    })
  composer.message = lines.join('\n')
}

async function submitCrossPost() {
  const sendFb = composer.publishFb && activeFbPages.value.length > 0
  const sendTg = composer.publishTg && activeTgBots.value.length > 0
  if (!sendFb && !sendTg) {
    pageError.value = t('socialHub.errNoTargetSelected')
    return
  }

  const text = composer.message.trim()
  if (!text) {
    pageError.value = t('socialHub.errEmptyMessage')
    return
  }

  isPublishingCrossPost.value = true
  pageError.value = ''
  pageSuccess.value = ''

  const imgs = composer.attachProductImages ? selectedProductImages.value : []
  const productIdsPayload = composer.productIds.length > 0 ? composer.productIds : undefined

  const succeeded: string[] = []
  const failed: Array<{ name: string; err: string }> = []

  const tasks: Array<Promise<void>> = []

  if (sendFb) {
    tasks.push(
      publishToFacebook({
        ...(productIdsPayload ? { product_ids: productIdsPayload } : {}),
        facebook_setting_id: composer.facebookSettingId,
        message: text,
        ...(imgs.length > 0 ? { images: imgs } : {}),
        ...(composer.linkUrl ? { link: composer.linkUrl } : {}),
      })
        .then(() => {
          succeeded.push('Facebook')
        })
        .catch((err: unknown) => {
          failed.push({ name: 'Facebook', err: extractError(err, 'Publish failed') })
        }),
    )
  }

  if (sendTg) {
    tasks.push(
      publishToTelegram({
        ...(productIdsPayload ? { product_ids: productIdsPayload } : {}),
        telegram_setting_id: composer.telegramSettingId,
        caption: text,
        parse_mode: 'HTML',
        ...(imgs.length > 0 ? { images: imgs } : {}),
        ...(composer.linkUrl && composer.tgButtonText
          ? { button_text: composer.tgButtonText, button_url: composer.linkUrl }
          : {}),
      })
        .then(() => {
          succeeded.push('Telegram')
        })
        .catch((err: unknown) => {
          failed.push({ name: 'Telegram', err: extractError(err, 'Publish failed') })
        }),
    )
  }

  await Promise.all(tasks)
  isPublishingCrossPost.value = false

  if (failed.length === 0) {
    pageSuccess.value = t('socialHub.msgPublishedSuccess', { channels: succeeded.join(' + ') })
    composer.message = ''
    composer.productIds = []
  } else if (succeeded.length > 0) {
    pageError.value = t('socialHub.msgPartialFailure', {
      ok: succeeded.join(' + '),
      fail: failed.map((f) => f.name).join(', '),
      error: failed[0]?.err || '',
    })
  } else {
    pageError.value = failed.map((f) => `${f.name}: ${f.err}`).join(' | ')
  }
}

async function handleSyncFbFeed() {
  isSyncingFbFeed.value = true
  pageError.value = ''
  try {
    await syncFacebookPagePosts()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errLoadConversations'))
  } finally {
    isSyncingFbFeed.value = false
  }
}

function openFbEngagement(post: FacebookPostRecord) {
  selectedFbPostForModal.value = post
  engagementOpen.value = true
}

async function openPreview(row: UnifiedPostRow) {
  previewState.open = true
  previewState.platform = row.platform
  previewState.title = row.productName
  previewState.subtitle = row.channelLabel
  previewState.authorTitle = row.channelLabel
  previewState.message = row.message
  previewState.media = []
  previewState.error = row.errorMessage || ''
  previewState.status = row.status
  previewState.sentAt = row.timestamp
  previewState.loading = true

  try {
    if (row.platform === 'facebook') {
      const detail = await fetchFacebookPostDetail(row.id)
      previewState.media = detail.images
      previewState.externalId = detail.facebook_post_id
      previewState.link = detail.link
      previewState.likesCount = detail.likes_count
      previewState.commentsCount = detail.comments_count
      previewState.sharesCount = detail.shares_count
      previewState.sellStats = detail.sell_stats
      previewState.buttonText = null
      previewState.buttonUrl = null
    } else {
      const detail = await fetchTelegramPostDetail(row.id)
      previewState.media = detail.images
      previewState.externalId = detail.telegram_message_id
      previewState.link = null
      previewState.buttonText = detail.button_text
      previewState.buttonUrl = detail.button_url
      previewState.parseMode = detail.parse_mode
      previewState.sellStats = undefined
    }
  } catch (err: unknown) {
    previewState.error = extractError(err, 'Unable to load full preview.')
  } finally {
    previewState.loading = false
  }
}

async function retryUnifiedPost(row: UnifiedPostRow) {
  pageError.value = ''
  try {
    if (row.platform === 'facebook') {
      await retryFacebookPost(row.id)
    } else {
      await retryTelegramPost(row.id)
    }
    pageSuccess.value = t('socialHub.msgRetried')
  } catch (err: unknown) {
    pageError.value = extractError(err, 'Retry failed.')
  }
}

function promptDeletePost(row: UnifiedPostRow) {
  pendingDeleteRow.value = row
}

async function confirmDeletePost() {
  const row = pendingDeleteRow.value
  pendingDeleteRow.value = null
  if (!row) return
  try {
    if (row.platform === 'facebook') {
      await deleteFacebookPost(row.id)
    } else {
      await deleteTelegramPost(row.id)
    }
    pageSuccess.value = t('socialHub.msgDeleted')
  } catch (err: unknown) {
    pageError.value = extractError(err, 'Delete failed.')
  }
}

async function testFbConnection(id: number) {
  testingChannelKey.value = `fb:${id}`
  pageError.value = ''
  pageSuccess.value = ''
  try {
    const res = await testSavedFacebookConnection(id)
    pageSuccess.value = t('socialHub.msgTestOk', {
      name: res.verification.page_name || res.setting.name,
    })
  } catch (err: unknown) {
    pageError.value = extractError(err, t('socialHub.errTestConn'))
  } finally {
    testingChannelKey.value = ''
  }
}

async function testTgConnection(id: number) {
  testingChannelKey.value = `tg:${id}`
  pageError.value = ''
  pageSuccess.value = ''
  try {
    const res = await testSavedTelegramConnection(id)
    pageSuccess.value = t('socialHub.msgTestOk', {
      name: res.verification.bot_username || res.setting.name,
    })
  } catch (err: unknown) {
    pageError.value = extractError(err, t('socialHub.errTestConn'))
  } finally {
    testingChannelKey.value = ''
  }
}

async function syncAll() {
  if (isSyncingAll.value) return
  isSyncingAll.value = true
  pageError.value = ''
  try {
    await Promise.all([
      fetchFacebookSettings().catch(() => {}),
      fetchTelegramSettings().catch(() => {}),
      fetchPersonalAccounts().catch(() => {}),
      fetchFacebookPosts().catch(() => {}),
      fetchTelegramPosts().catch(() => {}),
      fetchProducts().catch(() => {}),
    ])
    const defFb = activeFbPages.value.find((p) => p.is_default) ?? activeFbPages.value[0]
    if (defFb) {
      composer.facebookSettingId ??= defFb.id
      fetchLiveVideos(defFb.id)
        .then((res) => {
          liveVideos.value = res.live_videos
        })
        .catch(() => {})
    }
    const defTg = activeTgBots.value.find((b) => b.is_default) ?? activeTgBots.value[0]
    if (defTg) {
      composer.telegramSettingId ??= defTg.id
    }
    await loadUnifiedInbox()
  } finally {
    isSyncingAll.value = false
  }
}

let stopFbMsg: (() => void) | null = null
let stopTgMsg: (() => void) | null = null

onMounted(async () => {
  await syncAll()

  connectFbSocket()
  connectTgSocket()

  stopFbMsg = onFbSocketEvent<FacebookChatMessageEvent>('fb:chat:message', (evt) => {
    const msg = evt.message
    const convKey = evt.conversation_id ? `fb:${evt.conversation_id}` : null
    if (convKey && activeInboxKey.value === convKey) {
      const id = `fb:${msg.id}`
      if (!activeMessages.value.some((m) => m.id === id)) {
        activeMessages.value.push({
          id,
          senderName: msg.sender_name,
          text: msg.message,
          isFromBusiness: msg.is_from_page,
          createdTime: msg.created_time,
          fbAttachments: msg.attachments,
          tgNumericId: null,
          tgHasMedia: false,
          tgMediaType: null,
        })
        scrollToBottom()
      }
    }

    const idx = fbConversations.value.findIndex((c) => c.id === evt.conversation_id)
    if (idx >= 0) {
      const existing = fbConversations.value[idx]!
      existing.snippet = msg.message
      existing.updated_time = msg.created_time
      if (!msg.is_from_page && activeInboxKey.value !== `fb:${existing.id}`) {
        existing.unread_count += 1
      }
    }
  })

  stopTgMsg = onTgSocketEvent<TelegramChatMessageEvent>('tg:chat:message', (evt) => {
    const convKey = `tg:${evt.conversation_id}`
    if (activeInboxKey.value === convKey) {
      const id = `tg:${evt.message.id}`
      if (!activeMessages.value.some((m) => m.id === id)) {
        activeMessages.value.push({
          id,
          senderName: evt.message.sender_name,
          text: evt.message.message,
          isFromBusiness: evt.message.is_from_bot,
          createdTime: evt.message.created_time,
          fbAttachments: [],
          tgNumericId: evt.message.id,
          tgHasMedia: evt.message.has_media,
          tgMediaType: evt.message.media_type,
        })
        scrollToBottom()
      }
    }

    const idx = tgConversationsList.value.findIndex((c) => c.id === evt.conversation_id)
    if (idx >= 0) {
      const existing = tgConversationsList.value[idx]!
      existing.snippet = evt.conversation.snippet
      existing.updated_time = evt.conversation.updated_time
      if (!evt.message.is_from_bot && activeInboxKey.value !== convKey) {
        existing.unread_count += 1
      }
    } else {
      tgConversationsList.value.unshift(evt.conversation)
    }
  })
})

onBeforeUnmount(() => {
  stopFbMsg?.()
  stopTgMsg?.()
  if (activeFbSettingId.value) {
    unwatchFbChat(activeFbSettingId.value)
  }
  for (const acc of tgPersonalAccounts.value) {
    unwatchTgChat({ personalAccountId: acc.id })
  }
  for (const bot of activeTgBots.value) {
    unwatchTgChat({ settingId: bot.id })
  }
})
</script>
