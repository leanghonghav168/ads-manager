<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[1px] sm:p-5"
    role="dialog"
    aria-modal="true"
    aria-labelledby="old-post-preview-title"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <!-- Header -->
      <div class="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 id="old-post-preview-title" class="truncate text-lg font-bold text-slate-900">
              {{ $t('postPreview.title') }}
            </h2>
            <span
              class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              :class="
                status === 'sent'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              "
            >
              {{ status === 'sent' ? $t('common.sent') : $t('common.failed') }}
            </span>
            <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {{ mediaBadgeLabel }}
            </span>
          </div>
          <p class="mt-0.5 truncate text-xs text-slate-500">
            {{ title }}<span v-if="subtitle"> · {{ subtitle }}</span>
          </p>
        </div>

        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          :aria-label="$t('postPreview.closeAria')"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Body -->
      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-6">
        <div
          v-if="error"
          class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          role="alert"
        >
          {{ error }}
        </div>

        <div
          v-if="loading"
          class="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center text-xs text-slate-500"
        >
          {{ $t('postPreview.loading') }}
        </div>

        <!-- Facebook Card Preview -->
        <div
          v-else-if="platform === 'facebook'"
          class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div class="flex items-center gap-3 px-4 py-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {{ authorInitials }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-bold text-slate-900">
                {{ authorTitle }}
              </p>
              <p class="truncate text-[11px] text-slate-400">
                {{ formattedDate || $t('common.draft') }} · {{ $t('common.public') }}
                <span v-if="externalId" class="font-mono"> · {{ $t('postPreview.postNumber', { id: externalId }) }}</span>
              </p>
            </div>
          </div>

          <div class="px-4 pb-3">
            <p class="break-words whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {{ message }}
            </p>
          </div>

          <a
            v-if="link"
            :href="link"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-indigo-700 transition hover:bg-indigo-50/70"
          >
            <span class="truncate font-medium">{{ link }}</span>
            <ExternalLink class="h-3.5 w-3.5 shrink-0" />
          </a>

          <div v-if="media.length === 1" class="max-h-96 overflow-hidden border-t border-slate-100 bg-slate-900">
            <video
              v-if="isVideoMedia(media[0]!)"
              :src="media[0]"
              controls
              playsinline
              class="h-full max-h-96 w-full bg-black object-contain"
            />
            <img
              v-else
              :src="media[0]"
              :alt="$t('postPreview.title')"
              class="h-full max-h-96 w-full bg-slate-100 object-contain"
            >
          </div>

          <div
            v-else-if="media.length > 1"
            class="grid grid-cols-2 gap-1 border-t border-slate-100 bg-slate-200"
          >
            <div
              v-for="(mediaUrl, idx) in media"
              :key="`fb-prev-${idx}`"
              class="relative aspect-square overflow-hidden bg-slate-100"
            >
              <video
                v-if="isVideoMedia(mediaUrl)"
                :src="mediaUrl"
                controls
                playsinline
                class="h-full w-full bg-black object-cover"
              />
              <img
                v-else
                :src="mediaUrl"
                :alt="`${$t('postPreview.title')} ${idx + 1}`"
                class="h-full w-full object-cover"
              >
            </div>
          </div>

          <!-- Engagement & Sells Summary Strip -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs">
            <div class="flex flex-wrap items-center gap-3 font-semibold text-slate-600 tabular-nums">
              <span class="inline-flex items-center gap-1 text-sky-700">
                <ThumbsUp class="h-3.5 w-3.5" />
                {{ $t('postPreview.likes', { count: likesCount ?? 0 }) }}
              </span>
              <span class="inline-flex items-center gap-1 text-indigo-700">
                <MessageSquare class="h-3.5 w-3.5" />
                {{ $t('postPreview.comments', { count: commentsCount ?? 0 }) }}
              </span>
              <span class="inline-flex items-center gap-1 text-violet-700">
                <Share2 class="h-3.5 w-3.5" />
                {{ $t('postPreview.shares', { count: sharesCount ?? 0 }) }}
              </span>
            </div>

            <span v-if="sellStats" class="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums">
              <ShoppingBag class="h-3.5 w-3.5" />
              {{ formatCurrency(sellStats.revenue) }} ({{ $t('postPreview.soldOrders', { sold: sellStats.units_sold, orders: sellStats.orders_count }) }})
            </span>
          </div>
        </div>

        <!-- Telegram Bubble Preview -->
        <div
          v-else
          class="overflow-hidden rounded-2xl border border-slate-200 bg-[#e6ebee] shadow-xs"
        >
          <div class="flex items-center gap-3 border-b border-slate-200/80 bg-white px-4 py-2.5">
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">
              {{ authorInitials }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-bold text-slate-900">{{ authorTitle }}</p>
              <p class="truncate text-[11px] text-slate-500">
                {{ subtitle }}
                <span v-if="externalId" class="font-mono"> · {{ $t('postPreview.msgNumber', { id: externalId }) }}</span>
              </p>
            </div>
          </div>

          <div class="p-4">
            <div class="overflow-hidden rounded-2xl rounded-tl-sm bg-white shadow-sm">
              <div v-if="media.length === 1" class="max-h-96 overflow-hidden bg-slate-900">
                <video
                  v-if="isVideoMedia(media[0]!)"
                  :src="media[0]"
                  controls
                  playsinline
                  class="h-full max-h-96 w-full bg-black object-contain"
                />
                <img
                  v-else
                  :src="media[0]"
                  :alt="$t('postPreview.title')"
                  class="h-full max-h-96 w-full bg-slate-100 object-contain"
                >
              </div>

              <div
                v-else-if="media.length > 1"
                class="grid grid-cols-2 gap-0.5 bg-slate-200"
              >
                <div
                  v-for="(mediaUrl, idx) in media"
                  :key="`tg-prev-${idx}`"
                  class="relative aspect-square overflow-hidden bg-slate-100"
                >
                  <video
                    v-if="isVideoMedia(mediaUrl)"
                    :src="mediaUrl"
                    controls
                    playsinline
                    class="h-full w-full bg-black object-cover"
                  />
                  <img
                    v-else
                    :src="mediaUrl"
                    :alt="`${$t('postPreview.title')} ${idx + 1}`"
                    class="h-full w-full object-cover"
                  >
                </div>
              </div>

              <div class="space-y-2 p-4">
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div
                  class="break-words text-sm leading-relaxed text-slate-800 [&_a]:text-sky-600 [&_a]:underline [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_s]:text-slate-400"
                  v-html="renderedTelegramHtml"
                />
                <div v-if="formattedDate" class="text-right text-[10px] text-slate-400">
                  {{ formattedDate }}
                </div>
              </div>
            </div>

            <a
              v-if="buttonText && buttonUrl"
              :href="buttonUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900/75 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-900/90"
            >
              <span>{{ buttonText }}</span>
              <ExternalLink class="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-4">
        <button
          v-if="showReuse"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          @click="emit('reuse')"
        >
          <Copy class="h-3.5 w-3.5" />
          <span>{{ $t('postPreview.reuseBtn') }}</span>
        </button>
        <div v-else />

        <button
          type="button"
          class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          @click="emit('close')"
        >
          {{ $t('common.close') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Copy,
  ExternalLink,
  MessageSquare,
  Share2,
  ShoppingBag,
  ThumbsUp,
  X,
} from '@lucide/vue'
import type { FacebookPostSellStats } from '~/composables/useFacebookPosts'

const props = defineProps<{
  open: boolean
  platform: 'facebook' | 'telegram'
  title: string
  subtitle?: string
  authorTitle: string
  message: string
  media: string[]
  loading?: boolean
  error?: string
  status: 'sent' | 'failed'
  externalId?: string | number | null
  sentAt?: string | null
  link?: string | null
  buttonText?: string | null
  buttonUrl?: string | null
  parseMode?: 'HTML' | 'MarkdownV2'
  likesCount?: number
  commentsCount?: number
  sharesCount?: number
  sellStats?: FacebookPostSellStats
  showReuse?: boolean
}>()

const emit = defineEmits<{
  close: []
  reuse: []
}>()

const { t } = useI18n()

function isVideoMedia(url: string): boolean {
  const trimmed = url.trim()
  if (trimmed.startsWith('data:video/')) return true
  return /\.(mp4|mov|webm|m4v|mkv)(\?|#|$)/i.test(trimmed)
}

const mediaBadgeLabel = computed(() => {
  if (props.media.length === 0) return t('postPreview.textPost')
  if (props.media.length === 1) {
    return isVideoMedia(props.media[0]!) ? t('postPreview.singleVideo') : t('postPreview.singlePhoto')
  }
  const videoCount = props.media.filter((u) => isVideoMedia(u)).length
  const photoCount = props.media.length - videoCount
  const parts: string[] = []
  if (photoCount > 0) parts.push(t('postPreview.photoCount', { count: photoCount }))
  if (videoCount > 0) parts.push(t('postPreview.videoCount', { count: videoCount }))
  return parts.join(', ')
})

const authorInitials = computed(() =>
  (props.authorTitle || (props.platform === 'facebook' ? 'FB' : 'TG'))
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase(),
)

const formattedDate = computed(() => {
  if (!props.sentAt) return ''
  const parsed = new Date(props.sentAt)
  if (Number.isNaN(parsed.getTime())) return props.sentAt
  return parsed.toLocaleString()
})

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const renderedTelegramHtml = computed(() => {
  if (props.platform !== 'telegram') return ''
  if (props.parseMode === 'MarkdownV2') {
    let text = escapeHtml(props.message)
    text = text.replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, '$1')
    text = text
      .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
      .replace(/_([^_\n]+)_/g, '<em>$1</em>')
      .replace(/~([^~\n]+)~/g, '<s>$1</s>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    return text.replace(/\r?\n/g, '<br>')
  }

  let html = escapeHtml(props.message)
  for (const tag of ['b', 'strong', 'i', 'em', 'u', 's', 'code', 'pre']) {
    html = html
      .replace(new RegExp(`&lt;${tag}&gt;`, 'gi'), `<${tag}>`)
      .replace(new RegExp(`&lt;/${tag}&gt;`, 'gi'), `</${tag}>`)
  }
  html = html.replace(
    /&lt;a\s+href=(?:&quot;|&#39;|"|')(https?:\/\/[^\s"'<>]+)(?:&quot;|&#39;|"|')\s*&gt;([\s\S]*?)&lt;\/a&gt;/gi,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>',
  )
  return html.replace(/\r?\n/g, '<br>')
})
</script>
