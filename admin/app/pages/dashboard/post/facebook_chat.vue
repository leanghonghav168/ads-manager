<template>
  <div class="space-y-5">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div class="flex flex-wrap items-center gap-2.5">
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">
            {{ $t('fbChat.heading') }}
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
        </div>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('fbChat.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
        <select
          v-model="selectedSettingId"
          :aria-label="$t('fbLive.pageLabel')"
          class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-xs focus:border-indigo-600 focus:outline-none"
          :disabled="activePages.length === 0"
          @change="handlePageChange"
        >
          <option v-if="activePages.length === 0" :value="null">
            {{ $t('fbLive.noActivePages') }}
          </option>
          <option v-for="p in activePages" :key="p.id" :value="p.id">
            {{ p.page_name || p.name }}
          </option>
        </select>

        <NuxtLink
          to="/dashboard/post/facebook_live"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Radio class="h-4 w-4 text-rose-600" />
          <span>{{ $t('nav.facebookLive') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/settings/facebook"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Settings class="h-4 w-4 text-slate-500" />
          <span>{{ $t('fbLive.pageSettingsBtn') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          :disabled="isLoadingConversations || activePages.length === 0"
          @click="loadConversations"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoadingConversations }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>
      </div>
    </div>

    <!-- Error / Status Banners -->
    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <div
      v-if="facebookApiNotice"
      class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
    >
      <strong>Meta API:</strong> {{ facebookApiNotice }}
    </div>

    <!-- Main 2-Pane Messenger Workspace -->
    <div class="grid min-h-[620px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:grid-cols-12">
      <!-- Left: Conversations Sidebar -->
      <aside class="flex flex-col border-b border-slate-200 bg-slate-50/40 lg:col-span-4 lg:border-r lg:border-b-0">
        <div class="space-y-2.5 border-b border-slate-200 bg-white p-4">
          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              :placeholder="$t('fbChat.searchPlaceholder')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none"
            >
          </div>

          <div class="flex items-center justify-between gap-2 text-xs">
            <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 font-semibold">
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="filterMode === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="filterMode = 'all'"
              >
                {{ $t('fbLive.filterAll') }} ({{ conversations.length }})
              </button>
              <button
                type="button"
                class="rounded-md px-2.5 py-1 transition"
                :class="filterMode === 'unread' ? 'bg-indigo-600 text-white' : 'text-slate-600'"
                @click="filterMode = 'unread'"
              >
                {{ $t('fbChat.filterUnread') }} ({{ unreadTotalCount }})
              </button>
            </div>
          </div>
        </div>

        <div class="max-h-[540px] flex-1 divide-y divide-slate-100 overflow-y-auto">
          <div v-if="isLoadingConversations && conversations.length === 0" class="p-8 text-center text-xs text-slate-500">
            {{ $t('fbChat.loadingConversations') }}
          </div>

          <div v-else-if="filteredConversations.length === 0" class="p-8 text-center">
            <MessageCircle class="mx-auto h-8 w-8 text-slate-300" />
            <p class="mt-2 text-xs font-semibold text-slate-600">{{ $t('fbChat.emptyConversationsTitle') }}</p>
            <p class="mt-1 text-[11px] text-slate-400">{{ $t('fbChat.emptyConversationsDesc') }}</p>
          </div>

          <button
            v-for="conv in filteredConversations"
            :key="conv.id"
            type="button"
            class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-indigo-50/40"
            :class="activeConversationId === conv.id ? 'bg-indigo-50/80' : ''"
            @click="selectConversation(conv)"
          >
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {{ initialsFor(conv.customer_name) }}
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <p class="truncate text-xs font-bold text-slate-900">
                  {{ conv.customer_name }}
                </p>
                <span class="shrink-0 text-[10px] text-slate-400 tabular-nums">
                  {{ formatTime(conv.updated_time) }}
                </span>
              </div>
              <div class="mt-0.5 flex items-center justify-between gap-2">
                <p class="truncate text-xs text-slate-500">
                  {{ conv.snippet || $t('fbChat.noSnippet') }}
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
          <p class="mt-3 text-sm font-semibold text-slate-700">{{ $t('fbChat.selectConvTitle') }}</p>
          <p class="mt-1 max-w-md text-xs text-slate-400">{{ $t('fbChat.selectConvDesc') }}</p>
        </div>

        <template v-else>
          <!-- Thread Header -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
            <div class="flex items-center gap-3">
              <div class="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                {{ initialsFor(activeConversation.customer_name) }}
              </div>
              <div>
                <h2 class="text-sm font-bold text-slate-900">
                  {{ activeConversation.customer_name }}
                </h2>
                <p class="font-mono text-[11px] text-slate-400">
                  PSID: {{ activeCustomerId || '—' }}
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
              {{ $t('fbChat.loadingMessages') }}
            </div>

            <div
              v-for="msg in messages"
              :key="msg.id"
              class="flex"
              :class="msg.is_from_page ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-[78%] space-y-1.5 rounded-2xl px-4 py-2.5 text-sm shadow-xs"
                :class="
                  msg.is_from_page
                    ? 'rounded-br-sm bg-indigo-600 text-white'
                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                "
              >
                <p
                  class="text-[10px] font-semibold"
                  :class="msg.is_from_page ? 'text-indigo-100' : 'text-slate-500'"
                >
                  {{ msg.sender_name }} · {{ formatTime(msg.created_time) }}
                </p>

                <p v-if="msg.message" class="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                  {{ msg.message }}
                </p>

                <img
                  v-if="msg.sticker_url"
                  :src="msg.sticker_url"
                  alt="Sticker"
                  class="max-h-24 rounded-lg"
                >

                <div v-if="msg.attachments.length > 0" class="space-y-1.5">
                  <template v-for="att in msg.attachments" :key="att.id">
                    <img
                      v-if="att.image_url"
                      :src="att.image_url"
                      :alt="att.name || 'Attachment'"
                      class="max-h-56 rounded-lg border border-white/20 object-cover"
                    >
                    <a
                      v-else-if="att.file_url"
                      :href="att.file_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="block text-xs underline"
                    >
                      {{ att.name || $t('fbChat.downloadAttachment') }}
                    </a>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- Composer + Quick Replies + Product Quote Helper -->
          <div class="space-y-2.5 border-t border-slate-200 bg-white p-4">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-semibold text-slate-500">{{ $t('fbLive.quickReplyLabel') }}</span>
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
                <option :value="null">{{ $t('fbChat.insertProductPlaceholder') }}</option>
                <option v-for="prod in products" :key="prod.id" :value="prod.id">
                  {{ prod.name }} — {{ formatCurrency(prod.price) }}
                </option>
              </select>
            </div>

            <form class="flex items-end gap-2" @submit.prevent="submitReply">
              <textarea
                v-model="replyDraft"
                rows="2"
                :placeholder="$t('fbChat.replyPlaceholder')"
                class="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @keydown.enter.exact.prevent="submitReply"
              />
              <button
                type="submit"
                :disabled="isSending || !replyDraft.trim() || !activeCustomerId"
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
  </div>
</template>

<script setup lang="ts">
import {
  MessageCircle,
  MessageSquare,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingCart,
} from '@lucide/vue'
import type {
  FacebookChatConversationItem,
  FacebookChatConversationsEvent,
  FacebookChatMessageEvent,
  FacebookChatMessageItem,
} from '~/composables/useFacebookSocket'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Facebook Chat',
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('fbChat.pageTitle')),
})

const { settings, fetchFacebookSettings } = useFacebookSettings()
const { products, fetchProducts } = useProducts()
const {
  isConnected,
  connectSocket,
  watchChat,
  unwatchChat,
  onSocketEvent,
  fetchChatConversations,
  fetchChatMessages,
  sendChatMessage,
} = useFacebookSocket()

const activePages = computed(() => settings.value.filter((s) => s.is_active))
const selectedSettingId = ref<number | null>(null)
const conversations = ref<FacebookChatConversationItem[]>([])
const activeConversationId = ref<string | null>(null)
const activeCustomerId = ref<string | null>(null)
const messages = ref<FacebookChatMessageItem[]>([])
const searchQuery = ref('')
const filterMode = ref<'all' | 'unread'>('all')
const isLoadingConversations = ref(false)
const isLoadingMessages = ref(false)
const isSending = ref(false)
const replyDraft = ref('')
const selectedQuickProductId = ref<number | null>(null)
const pageError = ref('')
const facebookApiNotice = ref('')
const messagesContainerRef = ref<HTMLDivElement | null>(null)

const quickPresets = computed(() => [
  t('fbLive.quickReply1'),
  t('fbLive.quickReply2'),
  t('fbLive.quickReply3'),
])

const activeConversation = computed(
  () => conversations.value.find((c) => c.id === activeConversationId.value) ?? null,
)

const unreadTotalCount = computed(
  () => conversations.value.filter((c) => c.unread_count > 0).length,
)

const filteredConversations = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return conversations.value.filter((conv) => {
    if (filterMode.value === 'unread' && conv.unread_count <= 0) return false
    if (!q) return true
    return (
      conv.customer_name.toLowerCase().includes(q) ||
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
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase() || 'FB'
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

async function loadConversations() {
  if (!selectedSettingId.value && activePages.value.length === 0) return
  isLoadingConversations.value = true
  pageError.value = ''
  facebookApiNotice.value = ''
  try {
    const res = await fetchChatConversations(selectedSettingId.value ?? undefined)
    conversations.value = res.conversations
    if (res.facebook_error) {
      facebookApiNotice.value = res.facebook_error
    }
    if (!activeConversationId.value && res.conversations.length > 0) {
      await selectConversation(res.conversations[0]!)
    }
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errLoadConversations'))
  } finally {
    isLoadingConversations.value = false
  }
}

async function loadMessages(conversationId: string) {
  isLoadingMessages.value = true
  pageError.value = ''
  try {
    const res = await fetchChatMessages(conversationId, selectedSettingId.value ?? undefined)
    messages.value = res.messages
    activeCustomerId.value = res.customer_id ?? activeConversation.value?.customer_id ?? null
    if (res.facebook_error) {
      facebookApiNotice.value = res.facebook_error
    }
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errLoadMessages'))
  } finally {
    isLoadingMessages.value = false
  }
}

async function selectConversation(conv: FacebookChatConversationItem) {
  const prevId = activeConversationId.value
  if (prevId && prevId !== conv.id) {
    unwatchChat(selectedSettingId.value ?? undefined, prevId)
  }
  activeConversationId.value = conv.id
  activeCustomerId.value = conv.customer_id
  conv.unread_count = 0
  watchChat(selectedSettingId.value ?? undefined, conv.id)
  await loadMessages(conv.id)
}

async function handlePageChange() {
  if (activeConversationId.value) {
    unwatchChat(selectedSettingId.value ?? undefined, activeConversationId.value)
  }
  activeConversationId.value = null
  activeCustomerId.value = null
  messages.value = []
  watchChat(selectedSettingId.value ?? undefined)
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
  const recipientId = activeCustomerId.value
  const text = replyDraft.value.trim()
  if (!conv || !recipientId || !text || isSending.value) return

  isSending.value = true
  pageError.value = ''
  try {
    const res = await sendChatMessage(
      conv.id,
      recipientId,
      text,
      selectedSettingId.value ?? undefined,
    )
    if (!messages.value.some((m) => m.id === res.message.id)) {
      messages.value.push(res.message)
    }
    conv.snippet = text
    conv.updated_time = res.message.created_time
    replyDraft.value = ''
    scrollToBottom()
  } catch (err: unknown) {
    pageError.value = extractError(err, t('fbChat.errSend'))
  } finally {
    isSending.value = false
  }
}

let stopMsgListener: (() => void) | null = null
let stopConvListener: (() => void) | null = null

onMounted(async () => {
  await Promise.all([fetchFacebookSettings().catch(() => {}), fetchProducts().catch(() => {})])
  const def = activePages.value.find((p) => p.is_default) ?? activePages.value[0]
  if (def) selectedSettingId.value = def.id

  connectSocket()
  watchChat(selectedSettingId.value ?? undefined)

  stopMsgListener = onSocketEvent<FacebookChatMessageEvent>('fb:chat:message', (evt) => {
    const incoming = evt.message
    const matchesConv =
      (evt.conversation_id && evt.conversation_id === activeConversationId.value) ||
      (evt.customer_id && evt.customer_id === activeCustomerId.value)

    if (matchesConv) {
      if (!messages.value.some((m) => m.id === incoming.id)) {
        messages.value.push(incoming)
        scrollToBottom()
      }
    }

    const conv = conversations.value.find(
      (c) =>
        (evt.conversation_id && c.id === evt.conversation_id) ||
        (evt.customer_id && c.customer_id === evt.customer_id),
    )
    if (conv) {
      conv.snippet = incoming.message || conv.snippet
      conv.updated_time = incoming.created_time
      if (!incoming.is_from_page && conv.id !== activeConversationId.value) {
        conv.unread_count += 1
      }
    } else if (!incoming.is_from_page) {
      void loadConversations()
    }
  })

  stopConvListener = onSocketEvent<FacebookChatConversationsEvent>(
    'fb:chat:conversations',
    (evt) => {
      if (selectedSettingId.value && evt.setting_id !== selectedSettingId.value) return
      conversations.value = evt.conversations
    },
  )

  await loadConversations()
})

onBeforeUnmount(() => {
  stopMsgListener?.()
  stopConvListener?.()
  unwatchChat(selectedSettingId.value ?? undefined, activeConversationId.value ?? undefined)
})
</script>
