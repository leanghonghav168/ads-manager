<template>
  <div class="space-y-5">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">
            {{ $t('tgChat.heading') }}
          </h1>
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            :class="
              isConnected
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-500'
            "
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="isConnected ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'"
            />
            <span>
              {{ isConnected ? $t('fbLive.socketConnected') : $t('fbLive.socketDisconnected') }}
            </span>
          </span>

          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            @click="showFreeOptionsGuide = !showFreeOptionsGuide"
          >
            <HelpCircle class="h-3.5 w-3.5 text-emerald-600" />
            <span>{{ $t('tgChat.freeGuideToggle') }}</span>
          </button>
        </div>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('tgChat.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
        <!-- Unified Source Selector: Free Personal Accounts + Free Bots -->
        <select
          v-model="selectedSourceKey"
          :aria-label="$t('tgChat.botLabel')"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-xs focus:border-indigo-600 focus:outline-none"
          :disabled="!hasAnySource"
          @change="handleSourceChange"
        >
          <option v-if="!hasAnySource" value="">
            {{ $t('tgChat.noActiveBots') }}
          </option>

          <optgroup
            v-if="personalAccounts.length > 0"
            :label="$t('tgChat.groupPersonalAccounts')"
          >
            <option
              v-for="acc in personalAccounts"
              :key="`personal:${acc.id}`"
              :value="`personal:${acc.id}`"
            >
              {{ acc.display_name || acc.label }}{{ acc.username ? ` (${acc.username})` : ` (${acc.phone_number_masked})` }}
            </option>
          </optgroup>

          <optgroup
            v-if="activeBots.length > 0"
            :label="$t('tgChat.groupBots')"
          >
            <option
              v-for="bot in activeBots"
              :key="`bot:${bot.id}`"
              :value="`bot:${bot.id}`"
            >
              {{ bot.name }}{{ bot.bot_username ? ` (${bot.bot_username})` : '' }}
            </option>
          </optgroup>
        </select>

        <!-- Connect Free Personal Account (No Telegram Premium) -->
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 shadow-xs transition hover:bg-emerald-100"
          @click="openPersonalLoginModal"
        >
          <UserPlus class="h-4 w-4 text-emerald-600" />
          <span>{{ $t('tgChat.connectPersonalBtn') }}</span>
        </button>

        <button
          v-if="selectedPersonalAccount"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-2 text-xs font-semibold text-rose-600 shadow-xs transition hover:bg-rose-50"
          :title="$t('tgChat.disconnectPersonalBtn')"
          @click="showDisconnectConfirm = true"
        >
          <Trash2 class="h-4 w-4" />
        </button>

        <button
          v-if="activeShareUrl"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 shadow-xs transition hover:bg-sky-100"
          @click="copyShareLink"
        >
          <Copy class="h-4 w-4" />
          <span>{{ $t('tgChat.copyBotLinkBtn') }}</span>
        </button>

        <NuxtLink
          to="/dashboard/post/telegram"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Send class="h-4 w-4 text-sky-600" />
          <span>{{ $t('tgChat.telegramPostBtn') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/settings/telegram"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Settings class="h-4 w-4 text-slate-500" />
          <span>{{ $t('tgChat.botSettingsBtn') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          :disabled="isLoadingConversations || !hasAnySource"
          @click="loadConversations"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoadingConversations }" />
          <span>{{ $t('tgChat.syncBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Collapsible Non-Premium Free Options Guide -->
    <section
      v-if="showFreeOptionsGuide"
      class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4"
    >
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-bold uppercase tracking-wide text-emerald-900">
          {{ $t('tgChat.freeGuideToggle') }}
        </p>
        <button
          type="button"
          class="rounded-md p-1 text-emerald-700 hover:bg-emerald-100"
          @click="showFreeOptionsGuide = false"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div class="rounded-xl border border-emerald-200/80 bg-white p-3">
          <p class="text-xs font-bold text-slate-900">{{ $t('tgChat.freeOpt1Title') }}</p>
          <p class="mt-1 text-[11px] leading-relaxed text-slate-600">
            {{ $t('tgChat.freeOpt1Desc') }}
          </p>
          <button
            type="button"
            class="mt-2 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
            @click="openPersonalLoginModal"
          >
            <UserPlus class="h-3.5 w-3.5" />
            <span>{{ $t('tgChat.connectPersonalBtn') }}</span>
          </button>
        </div>

        <div class="rounded-xl border border-emerald-200/80 bg-white p-3">
          <p class="text-xs font-bold text-slate-900">{{ $t('tgChat.freeOpt2Title') }}</p>
          <p class="mt-1 text-[11px] leading-relaxed text-slate-600">
            {{ $t('tgChat.freeOpt2Desc') }}
          </p>
        </div>

        <div class="rounded-xl border border-emerald-200/80 bg-white p-3">
          <p class="text-xs font-bold text-slate-900">{{ $t('tgChat.freeOpt3Title') }}</p>
          <p class="mt-1 text-[11px] leading-relaxed text-slate-600">
            {{ $t('tgChat.freeOpt3Desc') }}
          </p>
        </div>
      </div>
    </section>

    <!-- Missing Source Warning (Neither Personal Account nor Bot Configured) -->
    <div
      v-if="!isLoadingSettings && !hasAnySource"
      class="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div class="flex items-start gap-3">
        <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p class="text-sm font-bold text-amber-900">{{ $t('tgChat.noActiveBots') }}</p>
          <p class="mt-0.5 text-xs text-amber-800">
            {{ $t('tgChat.businessTipDesc', { bot: '@BotFather' }) }}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          @click="openPersonalLoginModal"
        >
          <UserPlus class="h-3.5 w-3.5" />
          <span>{{ $t('tgChat.connectPersonalBtn') }}</span>
        </button>

        <NuxtLink
          to="/dashboard/settings/telegram"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
        >
          <span>{{ $t('tgPost.configureBotBtn') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Feedback & Error Banners -->
    <div
      v-if="pageSuccess"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
      role="status"
    >
      {{ pageSuccess }}
    </div>

    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <div
      v-if="telegramApiNotice"
      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
    >
      <strong>{{ $t('tgChat.apiNoticePrefix') }}</strong> {{ telegramApiNotice }}
    </div>

    <!-- Main 2-Pane Telegram Chat Workspace -->
    <div class="grid min-h-[620px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:grid-cols-12">
      <!-- Left: Conversations Sidebar -->
      <aside class="flex flex-col border-b border-slate-200 bg-slate-50/40 lg:col-span-4 lg:border-r lg:border-b-0">
        <div class="space-y-2.5 border-b border-slate-200 bg-white p-4">
          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('tgChat.searchPlaceholder')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
            >
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 font-semibold">
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="filterMode === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="filterMode = 'all'"
              >
                {{ $t('tgChat.filterAll') }} ({{ conversations.length }})
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="filterMode === 'unread' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="filterMode = 'unread'"
              >
                {{ $t('tgChat.filterUnread') }} ({{ unreadTotalCount }})
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="filterMode === 'personal' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="filterMode = 'personal'"
              >
                {{ $t('tgChat.filterBusiness') }} ({{ personalOrBusinessCount }})
              </button>
            </div>
          </div>
        </div>

        <div class="max-h-[540px] flex-1 divide-y divide-slate-100 overflow-y-auto">
          <div v-if="isLoadingConversations && conversations.length === 0" class="p-8 text-center text-xs text-slate-500">
            {{ $t('tgChat.loadingConversations') }}
          </div>

          <div v-else-if="filteredConversations.length === 0" class="space-y-3 p-6 text-center">
            <MessageCircle class="mx-auto h-8 w-8 text-slate-300" />
            <div>
              <p class="text-xs font-semibold text-slate-700">{{ $t('tgChat.emptyConversationsTitle') }}</p>
              <p class="mt-1 text-[11px] leading-relaxed text-slate-500">
                {{ $t('tgChat.emptyConversationsDesc', { bot: activeSourceHandle }) }}
              </p>
            </div>

            <div class="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-left">
              <p class="text-[11px] font-bold text-emerald-900">{{ $t('tgChat.businessTipTitle') }}</p>
              <p class="text-[11px] leading-relaxed text-emerald-800">
                {{ $t('tgChat.businessTipDesc', { bot: activeSourceHandle }) }}
              </p>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                @click="openPersonalLoginModal"
              >
                <UserPlus class="h-3.5 w-3.5" />
                <span>{{ $t('tgChat.connectPersonalBtn') }}</span>
              </button>
            </div>
          </div>

          <button
            v-for="conv in filteredConversations"
            :key="conv.id"
            type="button"
            class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-indigo-50/40"
            :class="activeConversationId === conv.id ? 'bg-indigo-50/80' : ''"
            @click="selectConversation(conv)"
          >
            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              :class="
                conv.is_personal_account || conv.is_business_chat
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-sky-100 text-sky-700'
              "
            >
              {{ initialsFor(conv.customer_name) }}
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-1.5">
                  <p class="truncate text-xs font-bold text-slate-900">
                    {{ conv.customer_name }}
                  </p>
                  <span
                    class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                    :class="
                      conv.is_personal_account || conv.is_business_chat
                        ? 'bg-emerald-100 text-emerald-700'
                        : conv.chat_type === 'group' || conv.chat_type === 'supergroup'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-sky-100 text-sky-700'
                    "
                  >
                    {{
                      conv.is_personal_account
                        ? $t('tgChat.personalFreeBadge')
                        : conv.is_business_chat
                          ? $t('tgChat.businessBadge')
                          : conv.chat_type === 'group' || conv.chat_type === 'supergroup'
                            ? $t('tgChat.groupBadge')
                            : $t('tgChat.botBadge')
                    }}
                  </span>
                </div>
                <span class="shrink-0 text-[10px] text-slate-400 tabular-nums">
                  {{ formatTime(conv.updated_time) }}
                </span>
              </div>

              <p v-if="conv.customer_username" class="truncate text-[11px] font-medium text-sky-600">
                {{ conv.customer_username }}
              </p>

              <div class="mt-0.5 flex items-center justify-between gap-2">
                <p class="truncate text-xs text-slate-500">
                  {{ conv.snippet || $t('tgChat.noSnippet') }}
                </p>
                <span
                  v-if="conv.unread_count > 0"
                  class="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums"
                >
                  {{ conv.unread_count }}
                </span>
              </div>
            </div>
          </button>
        </div>
      </aside>

      <!-- Right: Active Conversation Thread -->
      <section class="flex flex-col bg-slate-50/30 lg:col-span-8">
        <div
          v-if="!activeConversation"
          class="flex flex-1 flex-col items-center justify-center p-10 text-center"
        >
          <MessageSquare class="h-12 w-12 text-slate-300" />
          <p class="mt-3 text-sm font-semibold text-slate-700">{{ $t('tgChat.selectConvTitle') }}</p>
          <p class="mt-1 max-w-md text-xs text-slate-400">{{ $t('tgChat.selectConvDesc') }}</p>
        </div>

        <template v-else>
          <!-- Thread Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
            <div class="flex items-center gap-3">
              <div
                class="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                :class="
                  activeConversation.is_personal_account || activeConversation.is_business_chat
                    ? 'bg-emerald-600'
                    : 'bg-sky-600'
                "
              >
                {{ initialsFor(activeConversation.customer_name) }}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-sm font-bold text-slate-900">
                    {{ activeConversation.customer_name }}
                  </h2>
                  <a
                    v-if="activeConversation.customer_username"
                    :href="`https://t.me/${activeConversation.customer_username.replace(/^@/, '')}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                    :title="$t('tgChat.openOnTelegram')"
                  >
                    <span>{{ activeConversation.customer_username }}</span>
                    <ExternalLink class="h-3 w-3" />
                  </a>
                </div>
                <p class="text-[11px] text-slate-500">
                  <span class="font-mono text-slate-400">
                    {{ $t('tgChat.chatIdLabel', { id: activeConversation.chat_id }) }}
                  </span>
                  <span class="mx-1.5 text-slate-300">·</span>
                  <span
                    :class="
                      activeConversation.is_personal_account || activeConversation.is_business_chat
                        ? 'font-semibold text-emerald-700'
                        : 'font-medium text-sky-700'
                    "
                  >
                    {{
                      activeConversation.is_personal_account
                        ? $t('tgChat.replyingAsPersonalFree')
                        : activeConversation.is_business_chat
                          ? $t('tgChat.replyingAsPersonal')
                          : $t('tgChat.replyingAsBot', { bot: activeSourceHandle })
                    }}
                  </span>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <NuxtLink
                to="/dashboard/sell"
                class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <ShoppingCart class="h-3.5 w-3.5" />
                <span>{{ $t('tgChat.openPosBtn') }}</span>
              </NuxtLink>

              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                :disabled="isLoadingMessages"
                @click="loadMessages(activeConversation.id)"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoadingMessages }" />
              </button>
            </div>
          </div>

          <!-- Messages Feed -->
          <div
            ref="messagesContainerRef"
            class="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-5"
          >
            <div
              v-if="isLoadingMessages && messages.length === 0"
              class="py-10 text-center text-xs text-slate-500"
            >
              {{ $t('tgChat.loadingMessages') }}
            </div>

            <div
              v-for="msg in messages"
              :key="msg.id"
              class="flex"
              :class="msg.is_from_bot ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-[78%] space-y-1.5 rounded-2xl px-4 py-2.5 text-sm shadow-xs"
                :class="
                  msg.is_from_bot
                    ? 'rounded-br-sm bg-indigo-600 text-white'
                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                "
              >
                <p
                  class="text-[10px] font-semibold"
                  :class="msg.is_from_bot ? 'text-indigo-100' : 'text-slate-500'"
                >
                  {{ msg.sender_name }} · {{ formatTime(msg.created_time) }}
                </p>

                <!-- Media Attachment Preview -->
                <div v-if="msg.has_media" class="space-y-1.5">
                  <template v-if="mediaCache[msg.id]">
                    <img
                      v-if="mediaCache[msg.id]!.mime_type.startsWith('image/')"
                      :src="mediaCache[msg.id]!.data_url"
                      :alt="mediaCache[msg.id]!.file_name || 'Telegram image'"
                      class="max-h-60 rounded-lg border border-black/10 object-contain"
                    >
                    <video
                      v-else-if="mediaCache[msg.id]!.mime_type.startsWith('video/')"
                      :src="mediaCache[msg.id]!.data_url"
                      controls
                      playsinline
                      class="max-h-60 rounded-lg bg-black"
                    />
                    <audio
                      v-else-if="mediaCache[msg.id]!.mime_type.startsWith('audio/')"
                      :src="mediaCache[msg.id]!.data_url"
                      controls
                      class="max-w-full"
                    />
                    <a
                      v-else
                      :href="mediaCache[msg.id]!.data_url"
                      :download="mediaCache[msg.id]!.file_name || 'attachment'"
                      class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold underline"
                      :class="
                        msg.is_from_bot
                          ? 'border-white/30 text-white'
                          : 'border-slate-200 bg-slate-50 text-indigo-700'
                      "
                    >
                      <Paperclip class="h-3.5 w-3.5" />
                      <span>
                        {{
                          $t('tgChat.downloadFileBtn', {
                            name: mediaCache[msg.id]!.file_name || mediaTypeLabel(msg.media_type),
                          })
                        }}
                      </span>
                    </a>
                  </template>

                  <button
                    v-else
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
                    :class="
                      msg.is_from_bot
                        ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    "
                    :disabled="Boolean(loadingMediaIds[msg.id])"
                    @click="loadMessageMedia(msg)"
                  >
                    <ImageIcon v-if="msg.media_type === 'photo' || msg.media_type === 'sticker'" class="h-3.5 w-3.5" />
                    <Paperclip v-else class="h-3.5 w-3.5" />
                    <span>
                      {{
                        loadingMediaIds[msg.id]
                          ? $t('tgChat.loadingAttachment')
                          : $t('tgChat.loadAttachmentBtn', {
                              type: msg.media_file_name || mediaTypeLabel(msg.media_type),
                            })
                      }}
                    </span>
                  </button>
                </div>

                <p v-if="msg.message" class="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                  {{ msg.message }}
                </p>
              </div>
            </div>
          </div>

          <!-- Composer + Quick Replies + Product Quote Helper -->
          <div class="space-y-2.5 border-t border-slate-200 bg-white p-4">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-500">{{ $t('tgChat.quickReplyLabel') }}</span>
              <button
                v-for="preset in quickPresets"
                :key="preset"
                type="button"
                class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                @click="appendDraftText(preset)"
              >
                {{ preset }}
              </button>

              <select
                v-model="selectedQuickProductId"
                class="ml-auto rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                @change="insertProductQuote"
              >
                <option :value="null">{{ $t('tgChat.insertProductPlaceholder') }}</option>
                <option v-for="prod in products" :key="prod.id" :value="prod.id">
                  {{ prod.name }} — {{ formatCurrency(prod.price) }}
                </option>
              </select>
            </div>

            <form class="flex items-end gap-2" @submit.prevent="submitReply">
              <textarea
                v-model="replyDraft"
                rows="2"
                :placeholder="$t('tgChat.replyPlaceholder')"
                class="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @keydown.enter.exact.prevent="submitReply"
              />
              <button
                type="submit"
                :disabled="isSending || !replyDraft.trim() || !activeConversation"
                class="inline-flex h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send class="h-4 w-4" />
                <span>{{ isSending ? $t('fbLive.sending') : $t('fbLive.sendBtn') }}</span>
              </button>
            </form>
          </div>
        </template>
      </section>
    </div>

    <!-- Connect Free Personal Telegram Account Modal (MTProto — No Premium Needed) -->
    <div
      v-if="isPersonalModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div class="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h2 class="text-base font-bold text-slate-900">
              {{ $t('tgChat.personalModalTitle') }}
            </h2>
            <p class="mt-1 text-xs leading-relaxed text-slate-500">
              {{ $t('tgChat.personalModalSub') }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            @click="closePersonalLoginModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="space-y-4 p-5">
          <!-- Setup Instructions -->
          <div class="rounded-xl border border-sky-100 bg-sky-50/70 p-3.5 text-xs text-sky-900">
            <div class="flex items-center justify-between gap-2">
              <p class="font-bold">{{ $t('tgChat.personalHowTitle') }}</p>
              <a
                href="https://my.telegram.org"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 font-bold text-sky-700 underline"
              >
                <span>my.telegram.org</span>
                <ExternalLink class="h-3 w-3" />
              </a>
            </div>
            <ul class="mt-1.5 space-y-1 text-[11px] text-sky-800">
              <li>{{ $t('tgChat.personalHowStep1') }}</li>
              <li>{{ $t('tgChat.personalHowStep2') }}</li>
              <li>{{ $t('tgChat.personalHowStep3') }}</li>
            </ul>
          </div>

          <div
            v-if="personalModalError"
            class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            role="alert"
          >
            {{ personalModalError }}
          </div>

          <!-- Step 1: API ID, API Hash, Phone Number -->
          <form
            v-if="personalStep === 'credentials'"
            class="space-y-3.5"
            @submit.prevent="handleSendPersonalCode"
          >
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('tgChat.personalLabelField') }}
              </label>
              <input
                v-model.trim="personalForm.label"
                type="text"
                :placeholder="$t('tgChat.personalLabelPlaceholder')"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  {{ $t('tgChat.personalApiIdField') }} <span class="text-red-500">*</span>
                </label>
                <input
                  v-model.trim="personalForm.api_id"
                  type="number"
                  required
                  min="1"
                  :placeholder="$t('tgChat.personalApiIdPlaceholder')"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
              </div>

              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700">
                  {{ $t('tgChat.personalPhoneField') }} <span class="text-red-500">*</span>
                </label>
                <input
                  v-model.trim="personalForm.phone_number"
                  type="tel"
                  required
                  :placeholder="$t('tgChat.personalPhonePlaceholder')"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
              </div>
            </div>

            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('tgChat.personalApiHashField') }} <span class="text-red-500">*</span>
              </label>
              <div class="relative">
                <input
                  v-model.trim="personalForm.api_hash"
                  :type="showApiHash ? 'text' : 'password'"
                  required
                  :placeholder="$t('tgChat.personalApiHashPlaceholder')"
                  class="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                <button
                  type="button"
                  class="absolute inset-y-0 right-2 flex items-center px-1.5 text-slate-400 hover:text-slate-600"
                  @click="showApiHash = !showApiHash"
                >
                  <EyeOff v-if="showApiHash" class="h-4 w-4" />
                  <Eye v-else class="h-4 w-4" />
                </button>
              </div>
            </div>

            <div class="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                @click="closePersonalLoginModal"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                :disabled="isSubmittingPersonal"
                class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <span>
                  {{ isSubmittingPersonal ? $t('tgChat.sendingCode') : $t('tgChat.sendCodeBtn') }}
                </span>
              </button>
            </div>
          </form>

          <!-- Step 2: 5-Digit Verification Code & Optional 2FA Password -->
          <form
            v-else
            class="space-y-3.5"
            @submit.prevent="handleVerifyPersonalCode"
          >
            <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              {{
                $t('tgChat.codeSentBanner', {
                  phone: pendingPhoneDisplay,
                  channel: isCodeViaApp ? $t('tgChat.codeViaApp') : $t('tgChat.codeViaSms'),
                })
              }}
            </div>

            <div v-if="!requires2faOnly">
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('tgChat.personalCodeField') }} <span class="text-red-500">*</span>
              </label>
              <input
                v-model.trim="personalForm.phone_code"
                type="text"
                required
                autocomplete="one-time-code"
                :placeholder="$t('tgChat.personalCodePlaceholder')"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base tracking-widest text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div v-if="!show2faField && !requires2faOnly">
              <button
                type="button"
                class="text-xs font-semibold text-indigo-600 hover:underline"
                @click="show2faField = true"
              >
                {{ $t('tgChat.personal2faOptionalToggle') }}
              </button>
            </div>

            <div v-if="show2faField || requires2faOnly">
              <label class="mb-1 block text-xs font-semibold text-slate-700">
                {{ $t('tgChat.personal2faField') }}
                <span v-if="requires2faOnly" class="text-red-500">*</span>
              </label>
              <p v-if="passwordHint" class="mb-1 text-[11px] text-amber-700">
                {{ $t('tgChat.personal2faHintLabel', { hint: passwordHint }) }}
              </p>
              <input
                v-model="personalForm.password"
                type="password"
                :required="requires2faOnly"
                :placeholder="$t('tgChat.personal2faPlaceholder')"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
            </div>

            <div class="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                :disabled="isSubmittingPersonal"
                @click="resetPersonalStep1"
              >
                {{ $t('tgChat.backToStep1Btn') }}
              </button>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  @click="closePersonalLoginModal"
                >
                  {{ $t('common.cancel') }}
                </button>
                <button
                  type="submit"
                  :disabled="isSubmittingPersonal"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <span>
                    {{
                      isSubmittingPersonal
                        ? $t('tgChat.verifyingCode')
                        : $t('tgChat.verifyConnectBtn')
                    }}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>

    <!-- Disconnect Personal Account Confirm Modal -->
    <ConfirmModal
      :open="showDisconnectConfirm"
      :title="$t('tgChat.disconnectPersonalTitle')"
      :message="
        $t('tgChat.disconnectPersonalMsg', {
          name: selectedPersonalAccount?.display_name || selectedPersonalAccount?.label || '',
          phone: selectedPersonalAccount?.phone_number_masked || '',
        })
      "
      :confirm-text="$t('tgChat.disconnectPersonalBtn')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDisconnectPersonal"
      @cancel="showDisconnectConfirm = false"
    />
  </div>
</template>

<script setup lang="ts">
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Image as ImageIcon,
  MessageCircle,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
} from '@lucide/vue'
import type {
  TelegramChatConversationItem,
  TelegramChatConversationsEvent,
  TelegramChatMediaType,
  TelegramChatMessageEvent,
  TelegramChatMessageItem,
} from '~/composables/useTelegramChat'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Telegram Chat',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('tgChat.pageTitle')),
})

const {
  settings: telegramSettings,
  isLoading: isLoadingSettings,
  fetchTelegramSettings,
} = useTelegramSettings()
const { products, fetchProducts } = useProducts()
const {
  isConnected,
  personalAccounts,
  connectSocket,
  watchChat,
  unwatchChat,
  onSocketEvent,
  fetchPersonalAccounts,
  sendPersonalLoginCode,
  verifyPersonalLoginCode,
  removePersonalAccount,
  fetchChatConversations,
  fetchChatMessages,
  fetchMessageMedia,
  sendChatMessage,
} = useTelegramChat()

const activeBots = computed(() => telegramSettings.value.filter((s) => s.is_active))
const hasAnySource = computed(
  () => personalAccounts.value.length > 0 || activeBots.value.length > 0,
)

// Format: "personal:<id>" or "bot:<id>"
const selectedSourceKey = ref<string>('')
const currentBotUsername = ref<string | null>(null)
const conversations = ref<TelegramChatConversationItem[]>([])
const activeConversationId = ref<number | null>(null)
const messages = ref<TelegramChatMessageItem[]>([])
const mediaCache = reactive<
  Record<number, { data_url: string; mime_type: string; file_name: string | null }>
>({})
const loadingMediaIds = reactive<Record<number, boolean>>({})
const searchQuery = ref('')
const filterMode = ref<'all' | 'unread' | 'personal'>('all')
const isLoadingConversations = ref(false)
const isLoadingMessages = ref(false)
const isSending = ref(false)
const replyDraft = ref('')
const selectedQuickProductId = ref<number | null>(null)
const pageError = ref('')
const pageSuccess = ref('')
const telegramApiNotice = ref('')
const showFreeOptionsGuide = ref(false)
const showDisconnectConfirm = ref(false)
const messagesContainerRef = ref<HTMLDivElement | null>(null)

// Personal Account MTProto Modal State
const isPersonalModalOpen = ref(false)
const personalStep = ref<'credentials' | 'verify'>('credentials')
const isSubmittingPersonal = ref(false)
const personalModalError = ref('')
const showApiHash = ref(false)
const pendingAuthId = ref('')
const pendingPhoneDisplay = ref('')
const isCodeViaApp = ref(true)
const show2faField = ref(false)
const requires2faOnly = ref(false)
const passwordHint = ref<string | null>(null)

const personalForm = reactive({
  label: '',
  api_id: '',
  api_hash: '',
  phone_number: '',
  phone_code: '',
  password: '',
})

const selectedPersonalId = computed<number | undefined>(() => {
  if (!selectedSourceKey.value.startsWith('personal:')) return undefined
  const id = Number(selectedSourceKey.value.slice('personal:'.length))
  return Number.isInteger(id) && id > 0 ? id : undefined
})

const selectedSettingId = computed<number | undefined>(() => {
  if (!selectedSourceKey.value.startsWith('bot:')) return undefined
  const id = Number(selectedSourceKey.value.slice('bot:'.length))
  return Number.isInteger(id) && id > 0 ? id : undefined
})

const selectedPersonalAccount = computed(
  () => personalAccounts.value.find((a) => a.id === selectedPersonalId.value) ?? null,
)

const selectedBot = computed(
  () => activeBots.value.find((b) => b.id === selectedSettingId.value) ?? null,
)

const activeSourceHandle = computed(() => {
  if (selectedPersonalAccount.value) {
    return (
      selectedPersonalAccount.value.username ||
      selectedPersonalAccount.value.display_name ||
      selectedPersonalAccount.value.label
    )
  }
  const raw = currentBotUsername.value || selectedBot.value?.bot_username
  if (!raw) return selectedBot.value?.name || 'Telegram Bot'
  return raw.startsWith('@') ? raw : `@${raw}`
})

const activeShareUrl = computed(() => {
  if (selectedPersonalAccount.value?.username) {
    return `https://t.me/${selectedPersonalAccount.value.username.replace(/^@/, '')}`
  }
  const raw = currentBotUsername.value || selectedBot.value?.bot_username
  if (!raw) return ''
  return `https://t.me/${raw.replace(/^@/, '')}`
})

const quickPresets = computed(() => [
  t('tgChat.quickReply1'),
  t('tgChat.quickReply2'),
  t('tgChat.quickReply3'),
])

const activeConversation = computed(
  () => conversations.value.find((c) => c.id === activeConversationId.value) ?? null,
)

const unreadTotalCount = computed(
  () => conversations.value.filter((c) => c.unread_count > 0).length,
)

const personalOrBusinessCount = computed(
  () =>
    conversations.value.filter((c) => c.is_personal_account || c.is_business_chat).length,
)

const filteredConversations = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return conversations.value.filter((conv) => {
    if (filterMode.value === 'unread' && conv.unread_count <= 0) return false
    if (
      filterMode.value === 'personal' &&
      !conv.is_personal_account &&
      !conv.is_business_chat
    ) {
      return false
    }
    if (!q) return true
    return (
      conv.customer_name.toLowerCase().includes(q) ||
      (conv.customer_username?.toLowerCase().includes(q) ?? false) ||
      conv.chat_id.toLowerCase().includes(q) ||
      conv.snippet.toLowerCase().includes(q)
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
      .toUpperCase() || 'TG'
  )
}

function mediaTypeLabel(type: TelegramChatMediaType | null): string {
  switch (type) {
    case 'photo':
      return t('tgChat.mediaPhoto')
    case 'video':
      return t('tgChat.mediaVideo')
    case 'document':
      return t('tgChat.mediaDocument')
    case 'sticker':
      return t('tgChat.mediaSticker')
    case 'voice':
      return t('tgChat.mediaVoice')
    case 'audio':
      return t('tgChat.mediaAudio')
    default:
      return t('tgChat.mediaDocument')
  }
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

async function copyShareLink() {
  if (!activeShareUrl.value) return
  try {
    await navigator.clipboard.writeText(activeShareUrl.value)
    pageSuccess.value = t('tgChat.msgCopiedBotLink', { url: activeShareUrl.value })
    setTimeout(() => {
      pageSuccess.value = ''
    }, 3500)
  } catch {
    pageError.value = t('fbLive.errClipboard')
  }
}

function openPersonalLoginModal() {
  personalModalError.value = ''
  personalStep.value = 'credentials'
  requires2faOnly.value = false
  show2faField.value = false
  passwordHint.value = null
  personalForm.phone_code = ''
  personalForm.password = ''
  isPersonalModalOpen.value = true
}

function closePersonalLoginModal() {
  isPersonalModalOpen.value = false
}

function resetPersonalStep1() {
  personalStep.value = 'credentials'
  personalModalError.value = ''
  requires2faOnly.value = false
}

async function handleSendPersonalCode() {
  if (isSubmittingPersonal.value) return
  isSubmittingPersonal.value = true
  personalModalError.value = ''
  try {
    const res = await sendPersonalLoginCode({
      api_id: Number(personalForm.api_id),
      api_hash: personalForm.api_hash,
      phone_number: personalForm.phone_number,
      ...(personalForm.label ? { label: personalForm.label } : {}),
    })
    pendingAuthId.value = res.auth_id
    pendingPhoneDisplay.value = res.phone_number
    isCodeViaApp.value = res.is_code_via_app
    personalStep.value = 'verify'
  } catch (err: unknown) {
    personalModalError.value = extractError(err, t('tgChat.errSendCode'))
  } finally {
    isSubmittingPersonal.value = false
  }
}

async function handleVerifyPersonalCode() {
  if (isSubmittingPersonal.value || !pendingAuthId.value) return
  isSubmittingPersonal.value = true
  personalModalError.value = ''
  try {
    const res = await verifyPersonalLoginCode({
      auth_id: pendingAuthId.value,
      ...(personalForm.phone_code ? { phone_code: personalForm.phone_code } : {}),
      ...(personalForm.password ? { password: personalForm.password } : {}),
    })

    if (res.requires_password) {
      requires2faOnly.value = true
      show2faField.value = true
      passwordHint.value = res.password_hint
      return
    }

    if (res.account) {
      isPersonalModalOpen.value = false
      pageSuccess.value = t('tgChat.msgPersonalConnected', {
        name: res.account.display_name || res.account.username || res.account.label,
      })
      setTimeout(() => {
        pageSuccess.value = ''
      }, 4000)

      unwatchCurrentSource()
      selectedSourceKey.value = `personal:${res.account.id}`
      activeConversationId.value = null
      messages.value = []
      conversations.value = []
      watchCurrentSource()
      await loadConversations()
    }
  } catch (err: unknown) {
    personalModalError.value = extractError(err, t('tgChat.errVerifyCode'))
  } finally {
    isSubmittingPersonal.value = false
  }
}

async function confirmDisconnectPersonal() {
  const acc = selectedPersonalAccount.value
  showDisconnectConfirm.value = false
  if (!acc) return

  try {
    unwatchCurrentSource()
    await removePersonalAccount(acc.id)
    pageSuccess.value = t('tgChat.msgPersonalDisconnected')
    setTimeout(() => {
      pageSuccess.value = ''
    }, 3500)

    pickDefaultSource()
    activeConversationId.value = null
    messages.value = []
    conversations.value = []
    watchCurrentSource()
    if (hasAnySource.value) {
      await loadConversations()
    }
  } catch (err: unknown) {
    pageError.value = extractError(err, t('tgChat.errDisconnectPersonal'))
  }
}

async function loadMessageMedia(msg: TelegramChatMessageItem, silent = false) {
  if (!msg.has_media || mediaCache[msg.id] || loadingMediaIds[msg.id]) return
  loadingMediaIds[msg.id] = true
  try {
    const res = await fetchMessageMedia(msg.id)
    mediaCache[msg.id] = res
    scrollToBottom()
  } catch (err: unknown) {
    if (!silent) {
      pageError.value = extractError(err, t('tgChat.errLoadMedia'))
    }
  } finally {
    loadingMediaIds[msg.id] = false
  }
}

function autoPreloadInlineImages(list: TelegramChatMessageItem[]) {
  for (const msg of list) {
    if (
      msg.has_media &&
      (msg.media_type === 'photo' || msg.media_type === 'sticker') &&
      !mediaCache[msg.id]
    ) {
      void loadMessageMedia(msg, true)
    }
  }
}

const watchedRoomState = ref<{
  settingId?: number
  personalAccountId?: number
  conversationId?: number
} | null>(null)

function watchCurrentSource(conversationId?: number) {
  if (!hasAnySource.value) return
  if (watchedRoomState.value) {
    unwatchChat(watchedRoomState.value)
  }
  const next = {
    settingId: selectedSettingId.value,
    personalAccountId: selectedPersonalId.value,
    conversationId,
  }
  watchedRoomState.value = next
  watchChat(next)
}

function unwatchCurrentSource(conversationId?: number) {
  if (watchedRoomState.value) {
    unwatchChat(watchedRoomState.value)
    watchedRoomState.value = null
    return
  }
  unwatchChat({
    settingId: selectedSettingId.value,
    personalAccountId: selectedPersonalId.value,
    conversationId,
  })
}

function pickDefaultSource() {
  if (personalAccounts.value.length > 0) {
    selectedSourceKey.value = `personal:${personalAccounts.value[0]!.id}`
    return
  }
  const defBot = activeBots.value.find((b) => b.is_default) ?? activeBots.value[0]
  if (defBot) {
    selectedSourceKey.value = `bot:${defBot.id}`
    currentBotUsername.value = defBot.bot_username
    return
  }
  selectedSourceKey.value = ''
}

async function loadConversations() {
  if (!hasAnySource.value) return
  isLoadingConversations.value = true
  pageError.value = ''
  telegramApiNotice.value = ''
  try {
    const res = await fetchChatConversations({
      settingId: selectedSettingId.value,
      personalAccountId: selectedPersonalId.value,
    })
    conversations.value = res.conversations
    currentBotUsername.value = res.bot_username
    if (res.telegram_error) {
      telegramApiNotice.value = res.telegram_error
    }
    if (!activeConversationId.value && res.conversations.length > 0) {
      await selectConversation(res.conversations[0]!)
    }
  } catch (err: unknown) {
    pageError.value = extractError(err, t('tgChat.errLoadConversations'))
  } finally {
    isLoadingConversations.value = false
  }
}

async function loadMessages(conversationId: number) {
  isLoadingMessages.value = true
  pageError.value = ''
  try {
    const res = await fetchChatMessages(conversationId, selectedSettingId.value)
    messages.value = res.messages
    if (res.telegram_error) {
      telegramApiNotice.value = res.telegram_error
    }
    autoPreloadInlineImages(res.messages)
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('tgChat.errLoadMessages'))
  } finally {
    isLoadingMessages.value = false
  }
}

async function selectConversation(conv: TelegramChatConversationItem) {
  const prevId = activeConversationId.value
  if (prevId && prevId !== conv.id) {
    unwatchCurrentSource(prevId)
  }
  activeConversationId.value = conv.id
  conv.unread_count = 0
  watchCurrentSource(conv.id)
  await loadMessages(conv.id)
}

async function handleSourceChange() {
  activeConversationId.value = null
  currentBotUsername.value = null
  messages.value = []
  conversations.value = []
  watchCurrentSource()
  await loadConversations()
}

function appendDraftText(text: string) {
  replyDraft.value = replyDraft.value ? `${replyDraft.value} ${text}` : text
}

function insertProductQuote() {
  if (!selectedQuickProductId.value) return
  const prod = products.value.find((p) => p.id === selectedQuickProductId.value)
  if (prod) {
    appendDraftText(`${prod.name} — ${formatCurrency(prod.price)}`)
  }
  selectedQuickProductId.value = null
}

async function submitReply() {
  const conv = activeConversation.value
  const text = replyDraft.value.trim()
  if (!conv || !text || isSending.value) return

  isSending.value = true
  pageError.value = ''
  try {
    const res = await sendChatMessage(conv.id, text, {
      telegramSettingId: selectedSettingId.value,
      personalAccountId: selectedPersonalId.value,
    })
    if (!messages.value.some((m) => m.id === res.message.id)) {
      messages.value.push(res.message)
    }
    conv.snippet = text
    conv.updated_time = res.message.created_time
    replyDraft.value = ''
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('tgChat.errSend'))
  } finally {
    isSending.value = false
  }
}

let stopMsgListener: (() => void) | null = null
let stopConvListener: (() => void) | null = null

onMounted(async () => {
  await Promise.all([
    fetchPersonalAccounts().catch(() => {}),
    fetchTelegramSettings().catch(() => {}),
    fetchProducts().catch(() => {}),
  ])
  pickDefaultSource()

  connectSocket()
  watchCurrentSource()

  stopMsgListener = onSocketEvent<TelegramChatMessageEvent>('tg:chat:message', (evt) => {
    if (selectedPersonalId.value) {
      if (evt.personal_account_id !== selectedPersonalId.value) return
    } else if (selectedSettingId.value) {
      if (evt.setting_id !== selectedSettingId.value) return
    }

    const incoming = evt.message
    if (evt.conversation_id === activeConversationId.value) {
      if (!messages.value.some((m) => m.id === incoming.id)) {
        messages.value.push(incoming)
        autoPreloadInlineImages([incoming])
        scrollToBottom()
      }
    }

    const idx = conversations.value.findIndex((c) => c.id === evt.conversation_id)
    if (idx >= 0) {
      const existing = conversations.value[idx]!
      existing.snippet = evt.conversation.snippet
      existing.updated_time = evt.conversation.updated_time
      existing.customer_name = evt.conversation.customer_name
      existing.customer_username = evt.conversation.customer_username
      existing.is_business_chat = evt.conversation.is_business_chat
      existing.is_personal_account = evt.conversation.is_personal_account
      if (!incoming.is_from_bot && existing.id !== activeConversationId.value) {
        existing.unread_count += 1
      }
      if (idx > 0) {
        conversations.value.splice(idx, 1)
        conversations.value.unshift(existing)
      }
    } else {
      conversations.value.unshift(evt.conversation)
    }
  })

  stopConvListener = onSocketEvent<TelegramChatConversationsEvent>(
    'tg:chat:conversations',
    (evt) => {
      if (selectedPersonalId.value) {
        if (evt.personal_account_id !== selectedPersonalId.value) return
      } else if (selectedSettingId.value) {
        if (evt.setting_id !== selectedSettingId.value) return
      }
      const activeId = activeConversationId.value
      conversations.value = evt.conversations.map((item) =>
        item.id === activeId ? { ...item, unread_count: 0 } : item,
      )
    },
  )

  if (hasAnySource.value) {
    await loadConversations()
  }
})

onBeforeUnmount(() => {
  stopMsgListener?.()
  stopConvListener?.()
  unwatchCurrentSource(activeConversationId.value ?? undefined)
})
</script>
