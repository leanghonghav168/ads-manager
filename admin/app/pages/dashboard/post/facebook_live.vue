<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">
            {{ $t('fbLive.heading') }}
          </h1>

          <span
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
            :class="
              isSocketConnected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            "
          >
            <span
              class="h-2 w-2 rounded-full"
              :class="isSocketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'"
            />
            <span>{{ isSocketConnected ? $t('fbLive.socketConnected') : $t('fbLive.socketDisconnected') }}</span>
          </span>

          <span
            v-if="connectedLiveId && streamMode"
            class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700"
          >
            <Radio class="h-3.5 w-3.5" />
            <span>{{ $t('fbLive.modeBadge', { mode: streamModeLabel }) }}</span>
          </span>
        </div>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('fbLive.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <NuxtLink
          to="/dashboard/post/facebook"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <MessageSquare class="h-4 w-4" />
          <span>{{ $t('fbLive.facebookPostBtn') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/settings/facebook"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Settings class="h-4 w-4" />
          <span>{{ $t('fbLive.pageSettingsBtn') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          :disabled="isLoadingVideos"
          @click="loadLiveVideos"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoadingVideos }" />
          <span>{{ isLoadingVideos ? $t('common.refreshing') : $t('fbLive.refreshLiveBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Socket / API Feedback -->
    <div
      v-if="socketError"
      class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
      <span>{{ $t('fbLive.wsNotice', { error: socketError }) }}</span>
    </div>

    <div
      v-if="actionError"
      class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
      <span>{{ actionError }}</span>
    </div>

    <div
      v-if="actionSuccess"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700"
    >
      {{ actionSuccess }}
    </div>

    <!-- Stream Selector Bar -->
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- Page Selector -->
        <div class="lg:col-span-4">
          <label for="fb-live-page" class="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('fbLive.pageLabel') }}
          </label>
          <select
            id="fb-live-page"
            v-model="selectedSettingId"
            class="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            @change="handlePageChange"
          >
            <option v-if="activePages.length === 0" :value="null">
              {{ $t('fbLive.noActivePages') }}
            </option>
            <option v-for="page in activePages" :key="page.id" :value="page.id">
              {{ page.page_name || page.name }} ({{ page.page_id }})
            </option>
          </select>
        </div>

        <!-- Discovered Live Videos -->
        <div class="lg:col-span-4">
          <label for="fb-live-video-select" class="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('fbLive.broadcastsLabel', { count: liveVideos.length }) }}
          </label>
          <select
            id="fb-live-video-select"
            v-model="selectedVideoFromList"
            class="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            @change="handleVideoDropdownSelect"
          >
            <option value="">
              {{ liveVideos.length > 0 ? $t('fbLive.selectBroadcastPlaceholder') : $t('fbLive.noLiveVideos') }}
            </option>
            <option v-for="video in liveVideos" :key="video.id" :value="video.id">
              [{{ video.status }}] {{ video.title || video.id }}
              {{ typeof video.live_views === 'number' ? $t('fbLive.watchingCount', { count: video.live_views }) : '' }}
            </option>
          </select>
        </div>

        <!-- Manual ID Quick Connect -->
        <div class="lg:col-span-4">
          <label for="fb-live-manual-id" class="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            {{ $t('fbLive.manualIdLabel') }}
          </label>
          <form class="mt-1.5 flex items-center gap-2" @submit.prevent="connectToStream(manualVideoId)">
            <input
              id="fb-live-manual-id"
              v-model.trim="manualVideoId"
              type="text"
              :placeholder="$t('fbLive.manualIdPlaceholder')"
              class="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
            <button
              type="submit"
              class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              :disabled="!manualVideoId || isConnectingStream"
            >
              <Radio class="h-4 w-4" />
              <span>{{ isConnectingStream ? $t('fbLive.connecting') : $t('fbLive.connectBtn') }}</span>
            </button>
            <button
              v-if="connectedLiveId"
              type="button"
              class="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              :title="$t('fbLive.disconnectTitle')"
              :aria-label="$t('fbLive.disconnectTitle')"
              @click="disconnectCurrentStream"
            >
              <X class="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      <!-- Discovered Live Video Quick Cards -->
      <div v-if="liveVideos.length > 0" class="flex flex-wrap gap-2 pt-1">
        <button
          v-for="video in liveVideos"
          :key="video.id"
          type="button"
          class="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition"
          :class="
            connectedLiveId === video.id
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/15'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
          "
          @click="connectToStream(video.id)"
        >
          <span
            class="h-2 w-2 rounded-full"
            :class="video.status === 'LIVE' ? 'bg-red-500 animate-pulse' : 'bg-slate-400'"
          />
          <span class="max-w-[200px] truncate">{{ video.title || video.id }}</span>
          <span class="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
            {{ video.status }}
          </span>
        </button>
      </div>
    </div>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <!-- Left: Real-Time Comment Stream -->
      <div class="xl:col-span-8 flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <!-- Stream Header & Filters -->
        <div class="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-base font-bold text-slate-900">
              {{ $t('fbLive.feedTitle') }}
            </h2>
            <span class="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
              {{ comments.length }}
            </span>
            <span
              v-if="buyerIntentCount > 0"
              class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
            >
              <Sparkles class="h-3 w-3" />
              <span>{{ $t('fbLive.buyerIntentsCount', { count: buyerIntentCount }) }}</span>
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="commentFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
                @click="commentFilter = 'all'"
              >
                {{ $t('fbLive.filterAll') }}
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="commentFilter === 'buyer' ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-slate-50'"
                @click="commentFilter = 'buyer'"
              >
                {{ $t('fbLive.filterBuyer') }}
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="commentFilter === 'hidden' ? 'bg-slate-700 text-white' : 'text-slate-600 hover:bg-slate-50'"
                @click="commentFilter = 'hidden'"
              >
                {{ $t('fbLive.filterHidden', { count: hiddenCommentIds.length }) }}
              </button>
            </div>

            <button
              v-if="connectedLiveId"
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              :disabled="isConnectingStream"
              @click="refreshCurrentSnapshot"
            >
              <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isConnectingStream }" />
              <span>{{ $t('common.sync') }}</span>
            </button>
          </div>
        </div>

        <!-- Warning from Graph API if any -->
        <div
          v-if="streamGraphError"
          class="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>{{ streamGraphError }}</span>
        </div>

        <!-- Comment List Body -->
        <div class="flex-1 overflow-y-auto p-5 space-y-3 min-h-[420px] max-h-[640px]">
          <div
            v-if="!connectedLiveId"
            class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-16 text-center px-6"
          >
            <Radio class="h-10 w-10 text-slate-300" />
            <p class="mt-3 text-sm font-semibold text-slate-700">
              {{ $t('fbLive.noStreamTitle') }}
            </p>
            <p class="mt-1 max-w-md text-xs text-slate-500">
              {{ $t('fbLive.noStreamHint') }}
            </p>
          </div>

          <div
            v-else-if="isConnectingStream && comments.length === 0"
            class="flex items-center justify-center py-16 text-sm text-slate-500"
          >
            {{ $t('fbLive.connectingStream') }}
          </div>

          <div
            v-else-if="filteredComments.length === 0"
            class="rounded-xl border border-dashed border-slate-200 py-14 text-center text-sm text-slate-500"
          >
            {{ $t('fbLive.waitingComments') }}
          </div>

          <div
            v-for="comment in filteredComments"
            :key="comment.id"
            class="rounded-xl border p-4 transition"
            :class="[
              isCommentHidden(comment.id)
                ? 'border-slate-200 bg-slate-100/70 opacity-70'
                : hasBuyerIntent(comment.message)
                  ? 'border-amber-300 bg-amber-50/40 shadow-xs'
                  : 'border-slate-200 bg-white',
            ]"
          >
            <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-bold text-slate-900">
                    {{ comment.author_name }}
                  </span>
                  <span
                    v-if="hasBuyerIntent(comment.message)"
                    class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800"
                  >
                    <Sparkles class="h-3 w-3" />
                    <span>{{ $t('fbLive.buyerIntentBadge') }}</span>
                  </span>
                  <span
                    v-if="isCommentHidden(comment.id)"
                    class="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                  >
                    {{ $t('fbLive.hiddenOnFb') }}
                  </span>
                  <span v-if="comment.created_time" class="text-xs text-slate-400">
                    {{ formatDate(comment.created_time) }}
                  </span>
                </div>

                <p class="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
                  {{ comment.message || $t('fbLive.noText') }}
                </p>
              </div>

              <!-- Moderation & Reply Controls -->
              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <NuxtLink
                  to="/dashboard/sell"
                  class="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                  :title="$t('fbLive.openPosTitle')"
                >
                  <ShoppingBag class="h-3.5 w-3.5" />
                  <span>{{ $t('fbLive.posShort') }}</span>
                </NuxtLink>

                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  :disabled="hidingCommentId === comment.id"
                  @click="toggleHideComment(comment)"
                >
                  <Eye v-if="isCommentHidden(comment.id)" class="h-3.5 w-3.5" />
                  <EyeOff v-else class="h-3.5 w-3.5" />
                  <span>{{ isCommentHidden(comment.id) ? $t('fbLive.unhideBtn') : $t('fbLive.hideBtn') }}</span>
                </button>

                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  @click="toggleReplyBox(comment.id)"
                >
                  <CornerDownRight class="h-3.5 w-3.5" />
                  <span>{{ $t('fbLive.replyBtn') }}</span>
                </button>
              </div>
            </div>

            <!-- 1-Click Quick Replies (shown on buyer-intent or when reply box open) -->
            <div
              v-if="hasBuyerIntent(comment.message) || activeReplyCommentId === comment.id"
              class="mt-2.5 flex flex-wrap items-center gap-1.5"
            >
              <span class="text-[11px] font-semibold text-slate-400">{{ $t('fbLive.quickReplyLabel') }}</span>
              <button
                v-for="preset in quickReplies"
                :key="preset"
                type="button"
                class="rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                :disabled="isSubmittingReply"
                @click="sendQuickReply(comment, preset)"
              >
                {{ preset }}
              </button>
            </div>

            <!-- Existing Replies -->
            <div
              v-if="comment.replies.length > 0"
              class="mt-3 space-y-2 border-l-2 border-indigo-200 pl-3.5"
            >
              <div
                v-for="reply in comment.replies"
                :key="reply.id"
                class="rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold text-slate-800">{{ reply.author_name }}</span>
                  <span v-if="reply.created_time" class="text-[11px] text-slate-400">
                    {{ formatDate(reply.created_time) }}
                  </span>
                </div>
                <p class="mt-1 whitespace-pre-wrap text-slate-700">
                  {{ reply.message }}
                </p>
              </div>
            </div>

            <!-- Inline Custom Reply Form -->
            <form
              v-if="activeReplyCommentId === comment.id"
              class="mt-3 flex items-center gap-2"
              @submit.prevent="submitCustomReply(comment)"
            >
              <input
                v-model.trim="replyText"
                type="text"
                :placeholder="$t('fbLive.replyPlaceholder')"
                class="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
              <button
                type="submit"
                class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                :disabled="isSubmittingReply || !replyText"
              >
                <Send class="h-3.5 w-3.5" />
                <span>{{ isSubmittingReply ? $t('fbLive.sending') : $t('fbLive.sendBtn') }}</span>
              </button>
            </form>
          </div>
        </div>

        <!-- Bottom Broadcast Comment Composer -->
        <form
          v-if="connectedLiveId"
          class="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:items-center"
          @submit.prevent="submitBroadcastComment"
        >
          <input
            v-model.trim="newCommentText"
            type="text"
            :placeholder="$t('fbLive.broadcastCommentPlaceholder')"
            class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
          <button
            type="submit"
            class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            :disabled="isSubmittingComment || !newCommentText"
          >
            <Send class="h-4 w-4" />
            <span>{{ isSubmittingComment ? $t('fbLive.posting') : $t('fbLive.commentAsPage') }}</span>
          </button>
        </form>
      </div>

      <!-- Right Sidebar: Telemetry & Meta Setup Guide -->
      <div class="xl:col-span-4 space-y-6">
        <!-- Stream Telemetry Card -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900">
              {{ $t('fbLive.telemetryTitle') }}
            </h3>
            <span
              class="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase"
              :class="
                liveStatus === 'LIVE'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-slate-100 text-slate-600'
              "
            >
              {{ liveStatus || (connectedLiveId ? $t('fbLive.statusConnected') : $t('fbLive.statusIdle')) }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div class="flex items-center justify-between text-xs text-slate-500">
                <span>{{ $t('fbLive.liveViewsLabel') }}</span>
                <Users class="h-3.5 w-3.5 text-indigo-500" />
              </div>
              <p class="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {{ liveViews !== null ? liveViews : '—' }}
              </p>
            </div>

            <div class="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div class="flex items-center justify-between text-xs text-slate-500">
                <span>{{ $t('fbLive.capturedLabel') }}</span>
                <MessageSquare class="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <p class="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {{ comments.length }}
              </p>
            </div>
          </div>

          <div v-if="connectedLiveId" class="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
            <p class="text-slate-500">
              {{ $t('fbLive.targetObjectId') }}
              <span class="font-mono font-semibold text-slate-800 break-all">{{ connectedLiveId }}</span>
            </p>
            <p v-if="liveTitle" class="font-semibold text-slate-700">
              {{ liveTitle }}
            </p>
            <a
              v-if="livePermalink"
              :href="livePermalink"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <ExternalLink class="h-3.5 w-3.5" />
              <span>{{ $t('fbLive.openOnFacebook') }}</span>
            </a>
          </div>
        </div>

        <!-- Collapsible Meta App & Webhook Setup Guide -->
        <div class="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <button
            type="button"
            class="flex w-full items-center justify-between bg-slate-50/80 px-5 py-3.5 text-left transition hover:bg-slate-100/70"
            @click="showWebhookGuide = !showWebhookGuide"
          >
            <div class="flex items-center gap-2">
              <ShieldCheck class="h-4 w-4 text-indigo-600" />
              <span class="text-sm font-bold text-slate-900">{{ $t('fbLive.webhookSetupTitle') }}</span>
            </div>
            <ChevronDown
              class="h-4 w-4 text-slate-500 transition-transform"
              :class="{ 'rotate-180': showWebhookGuide }"
            />
          </button>

          <div v-if="showWebhookGuide" class="space-y-4 p-5 text-xs text-slate-600">
            <div>
              <p class="font-semibold text-slate-800">{{ $t('fbLive.webhookStep1Title') }}</p>
              <p class="mt-0.5 text-slate-500">
                {{ $t('fbLive.webhookStep1Hint') }}
              </p>
              <div class="mt-1.5 flex items-center gap-1.5">
                <code class="flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                  {{ webhookFullUrl }}
                </code>
                <button
                  type="button"
                  class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                  :title="$t('fbLive.copyCallbackTitle')"
                  :aria-label="$t('fbLive.copyCallbackTitle')"
                  @click="copyText(webhookFullUrl, $t('fbLive.msgWebhookCopied'))"
                >
                  <Copy class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <p class="font-semibold text-slate-800">{{ $t('fbLive.webhookStep2Title') }}</p>
              <div class="mt-1.5 flex items-center gap-1.5">
                <code class="flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                  {{ webhookConfig.verify_token }}
                </code>
                <button
                  type="button"
                  class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                  :title="$t('fbLive.copyVerifyTitle')"
                  :aria-label="$t('fbLive.copyVerifyTitle')"
                  @click="copyText(webhookConfig.verify_token, $t('fbLive.msgVerifyCopied'))"
                >
                  <Copy class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div class="space-y-1.5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
              <p class="font-semibold text-indigo-900">{{ $t('fbLive.metaChecklistTitle') }}</p>
              <ul class="list-disc pl-4 space-y-1 text-indigo-800">
                <li>
                  <strong>{{ $t('fbLive.checkPermTitle') }}</strong>
                  <code>pages_read_engagement</code>, <code>pages_manage_engagement</code>, <code>pages_read_user_content</code>
                </li>
                <li>
                  <strong>{{ $t('fbLive.checkWebhookTitle') }}</strong>
                  {{ $t('fbLive.checkWebhookDesc') }}
                </li>
                <li>
                  <strong>{{ $t('fbLive.checkSecurityTitle') }}</strong>
                  {{ $t('fbLive.checkSecurityDesc') }}
                </li>
                <li>
                  <strong>{{ $t('fbLive.checkSseTitle') }}</strong>
                  {{ $t('fbLive.checkSseDesc') }}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  AlertTriangle,
  ChevronDown,
  Copy,
  CornerDownRight,
  ExternalLink,
  Eye,
  EyeOff,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from '@lucide/vue'
import type { FacebookCommentItem } from '~/composables/useFacebookPosts'
import type {
  FacebookLiveCommentEvent,
  FacebookLiveReplyEvent,
  FacebookLiveStatusEvent,
  FacebookLiveVideoItem,
} from '~/composables/useFacebookSocket'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t, locale } = useI18n()

useHead(() => ({
  title: t('fbLive.pageTitle'),
}))

const config = useRuntimeConfig()
const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')

const {
  settings: facebookSettings,
  fetchFacebookSettings,
} = useFacebookSettings()

const {
  isConnected: isSocketConnected,
  socketError,
  connectSocket,
  watchLive,
  unwatchLive,
  onSocketEvent,
  fetchWebhookConfig,
  fetchLiveVideos,
  fetchLiveCommentsSnapshot,
  commentOnLiveVideo,
  replyToLiveComment,
  hideLiveComment,
} = useFacebookSocket()

const activePages = computed(() => facebookSettings.value.filter((item) => item.is_active))
const selectedSettingId = ref<number | null>(null)

const liveVideos = ref<FacebookLiveVideoItem[]>([])
const isLoadingVideos = ref(false)
const selectedVideoFromList = ref('')
const manualVideoId = ref('')

const connectedLiveId = ref('')
const connectedSettingId = ref<number | undefined>(undefined)
const isConnectingStream = ref(false)
const streamMode = ref<FacebookLiveStatusEvent['mode'] | ''>('')
const liveStatus = ref<string | null>(null)
const liveViews = ref<number | null>(null)
const liveTitle = ref<string | null>(null)
const livePermalink = ref<string | null>(null)
const streamGraphError = ref('')

const comments = ref<FacebookCommentItem[]>([])
const hiddenCommentIds = ref<string[]>([])
const commentFilter = ref<'all' | 'buyer' | 'hidden'>('all')

const activeReplyCommentId = ref<string | null>(null)
const replyText = ref('')
const isSubmittingReply = ref(false)
const hidingCommentId = ref<string | null>(null)

const newCommentText = ref('')
const isSubmittingComment = ref(false)

const actionError = ref('')
const actionSuccess = ref('')

const showWebhookGuide = ref(true)
const webhookConfig = ref({
  webhook_path: '/webhooks/facebook',
  verify_token: 'ads-manager-fb-webhook',
})

const quickReplies = computed(() => [
  t('fbLive.quickReply1'),
  t('fbLive.quickReply2'),
  t('fbLive.quickReply3'),
])

const webhookFullUrl = computed(() => `${apiBaseUrl}${webhookConfig.value.webhook_path}`)

const streamModeLabel = computed(() => {
  switch (streamMode.value) {
    case 'sse':
      return t('fbLive.modeSse')
    case 'polling':
      return t('fbLive.modePolling')
    case 'webhook':
      return t('fbLive.modeWebhook')
    case 'ended':
      return t('fbLive.modeEnded')
    case 'error':
      return t('fbLive.modeError')
    default:
      return t('fbLive.modeConnected')
  }
})

function hasBuyerIntent(message: string): boolean {
  if (!message) return false
  return /(\b(price|buy|order|want|take|how much|available|cf|confirm|box|pcs|qty|book)\b|តម្លៃ|ប៉ុន្មាន|ទិញ|កម្មង់|កុម្ម៉ង់|យក|កេស|ប្រអប់|មានអត់|សុំតម្លៃ|\$\s*\d|\+\s*\d|0[1-9]\d{6,9})/i.test(
    message,
  )
}

function isCommentHidden(commentId: string): boolean {
  return hiddenCommentIds.value.includes(commentId)
}

const buyerIntentCount = computed(
  () => comments.value.filter((item) => hasBuyerIntent(item.message)).length,
)

const filteredComments = computed(() => {
  if (commentFilter.value === 'buyer') {
    return comments.value.filter((item) => hasBuyerIntent(item.message))
  }
  if (commentFilter.value === 'hidden') {
    return comments.value.filter((item) => isCommentHidden(item.id))
  }
  return comments.value
})

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString(locale.value === 'km' ? 'km-KH' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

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

async function copyText(value: string, feedback: string) {
  actionError.value = ''
  try {
    await navigator.clipboard.writeText(value)
    actionSuccess.value = feedback
  } catch {
    actionError.value = t('fbLive.errClipboard')
  }
}

async function loadLiveVideos() {
  if (!selectedSettingId.value) return
  isLoadingVideos.value = true
  actionError.value = ''
  try {
    const res = await fetchLiveVideos(selectedSettingId.value)
    liveVideos.value = res.live_videos
  } catch (err: unknown) {
    liveVideos.value = []
    actionError.value = extractApiError(err, t('fbLive.errLoadVideos'))
  } finally {
    isLoadingVideos.value = false
  }
}

function handlePageChange() {
  selectedVideoFromList.value = ''
  void loadLiveVideos()
}

function handleVideoDropdownSelect() {
  if (!selectedVideoFromList.value) return
  manualVideoId.value = selectedVideoFromList.value
  void connectToStream(selectedVideoFromList.value)
}

function disconnectCurrentStream() {
  if (connectedLiveId.value) {
    unwatchLive(connectedLiveId.value, connectedSettingId.value)
  }
  connectedLiveId.value = ''
  connectedSettingId.value = undefined
  streamMode.value = ''
  liveStatus.value = null
  liveViews.value = null
  liveTitle.value = null
  livePermalink.value = null
  streamGraphError.value = ''
  comments.value = []
  activeReplyCommentId.value = null
}

async function refreshCurrentSnapshot() {
  if (!connectedLiveId.value) return
  isConnectingStream.value = true
  streamGraphError.value = ''
  try {
    const snapshot = await fetchLiveCommentsSnapshot(
      connectedLiveId.value,
      connectedSettingId.value,
    )
    liveStatus.value = snapshot.status
    liveViews.value = snapshot.live_views
    liveTitle.value = snapshot.title
    livePermalink.value = snapshot.permalink_url
    streamGraphError.value = snapshot.facebook_error ?? ''
    comments.value = snapshot.comments
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbLive.errLoadComments'))
  } finally {
    isConnectingStream.value = false
  }
}

async function connectToStream(rawId: string) {
  const cleanId = rawId.trim()
  if (!cleanId) return

  actionError.value = ''
  actionSuccess.value = ''

  if (connectedLiveId.value) {
    unwatchLive(connectedLiveId.value, connectedSettingId.value)
  }

  manualVideoId.value = cleanId
  connectedLiveId.value = cleanId
  connectedSettingId.value = selectedSettingId.value ?? undefined
  streamMode.value = 'polling'
  comments.value = []
  activeReplyCommentId.value = null
  replyText.value = ''

  watchLive(cleanId, connectedSettingId.value)
  await refreshCurrentSnapshot()
}

function toggleReplyBox(commentId: string) {
  if (activeReplyCommentId.value === commentId) {
    activeReplyCommentId.value = null
    replyText.value = ''
    return
  }
  activeReplyCommentId.value = commentId
  replyText.value = ''
}

async function sendQuickReply(comment: FacebookCommentItem, text: string) {
  actionError.value = ''
  actionSuccess.value = ''
  isSubmittingReply.value = true
  try {
    const res = await replyToLiveComment(
      comment.id,
      text,
      connectedSettingId.value ?? selectedSettingId.value ?? undefined,
      connectedLiveId.value || undefined,
    )
    if (!comment.replies.some((r) => r.id === res.comment.id)) {
      comment.replies.push(res.comment)
      comment.comment_count += 1
    }
    actionSuccess.value = t('fbLive.msgRepliedTo', { name: comment.author_name })
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbLive.errQuickReply'))
  } finally {
    isSubmittingReply.value = false
  }
}

async function submitCustomReply(comment: FacebookCommentItem) {
  if (!replyText.value) return
  await sendQuickReply(comment, replyText.value)
  if (!actionError.value) {
    activeReplyCommentId.value = null
    replyText.value = ''
  }
}

async function toggleHideComment(comment: FacebookCommentItem) {
  const nextHidden = !isCommentHidden(comment.id)
  hidingCommentId.value = comment.id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await hideLiveComment(
      comment.id,
      nextHidden,
      connectedSettingId.value ?? selectedSettingId.value ?? undefined,
    )
    if (nextHidden) {
      if (!hiddenCommentIds.value.includes(comment.id)) {
        hiddenCommentIds.value.push(comment.id)
      }
      actionSuccess.value = t('fbLive.msgHiddenComment', { name: comment.author_name })
    } else {
      hiddenCommentIds.value = hiddenCommentIds.value.filter((id) => id !== comment.id)
      actionSuccess.value = t('fbLive.msgUnhiddenComment', { name: comment.author_name })
    }
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbLive.errVisibility'))
  } finally {
    hidingCommentId.value = null
  }
}

async function submitBroadcastComment() {
  if (!connectedLiveId.value || !newCommentText.value) return
  actionError.value = ''
  actionSuccess.value = ''
  isSubmittingComment.value = true
  try {
    const res = await commentOnLiveVideo(
      connectedLiveId.value,
      newCommentText.value,
      connectedSettingId.value ?? selectedSettingId.value ?? undefined,
    )
    if (!comments.value.some((c) => c.id === res.comment.id)) {
      comments.value.unshift({
        ...res.comment,
        comment_count: 0,
        replies: [],
      })
    }
    newCommentText.value = ''
    actionSuccess.value = t('fbLive.msgCommentPosted')
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbLive.errPostComment'))
  } finally {
    isSubmittingComment.value = false
  }
}

const offLiveComment = onSocketEvent<FacebookLiveCommentEvent>('fb:live:comment', (event) => {
  if (!connectedLiveId.value || event.targetObjectId !== connectedLiveId.value) return
  if (!comments.value.some((item) => item.id === event.id)) {
    comments.value.unshift({
      ...event,
      comment_count: event.comment_count ?? 0,
      replies: event.replies ?? [],
    })
  }
})

const offLiveReply = onSocketEvent<FacebookLiveReplyEvent>('fb:live:reply', (event) => {
  const parent = comments.value.find((item) => item.id === event.parentCommentId)
  if (parent && !parent.replies.some((item) => item.id === event.reply.id)) {
    parent.replies.push(event.reply)
    parent.comment_count += 1
  }
})

const offLiveStatus = onSocketEvent<FacebookLiveStatusEvent>('fb:live:status', (event) => {
  if (!connectedLiveId.value || event.liveVideoId !== connectedLiveId.value) return
  streamMode.value = event.mode
  if (event.status !== undefined) {
    liveStatus.value = event.status
  }
  if (event.live_views !== undefined) {
    liveViews.value = event.live_views
  }
})

onMounted(async () => {
  connectSocket()

  const [, whConfig] = await Promise.all([
    fetchFacebookSettings(),
    fetchWebhookConfig().catch(() => null),
  ])

  if (whConfig) {
    webhookConfig.value = whConfig
  }

  const defaultPage =
    activePages.value.find((page) => page.is_default) ?? activePages.value[0] ?? null
  if (defaultPage) {
    selectedSettingId.value = defaultPage.id
    await loadLiveVideos()
  }
})

onBeforeUnmount(() => {
  if (connectedLiveId.value) {
    unwatchLive(connectedLiveId.value, connectedSettingId.value)
  }
  offLiveComment()
  offLiveReply()
  offLiveStatus()
})
</script>
