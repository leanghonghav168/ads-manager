<template>
  <div
    v-if="open && post"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-[1px] sm:p-5"
    role="dialog"
    aria-modal="true"
    aria-labelledby="fb-engagement-modal-title"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 id="fb-engagement-modal-title" class="text-lg font-bold text-slate-900 truncate">
              {{ post.product_name }}
            </h2>
            <span class="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              {{ post.page_name || post.page_id }}
            </span>
          </div>
          <p class="mt-0.5 truncate text-xs text-slate-500">
            {{ $t('fbEngagement.postId') }} <span class="font-mono">{{ post.facebook_post_id || $t('common.pending') }}</span>
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span
            v-if="isSocketConnected"
            class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
            :title="$t('fbEngagement.realtimeSocketHint')"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{{ $t('fbEngagement.realtimeSocket') }}</span>
          </span>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            :disabled="isLoading"
            @click="loadEngagement"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': isLoading }" />
            <span>{{ $t('fbEngagement.syncFacebook') }}</span>
          </button>

          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('fbEngagement.closeAria')"
            @click="emit('close')"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
      </div>

      <!-- Scrollable Content -->
      <div class="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
        <!-- Metrics Strip: Likes, Comments, Shares, Sells -->
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div class="rounded-xl border border-sky-100 bg-sky-50/70 p-3.5">
            <div class="flex items-center justify-between text-xs font-semibold text-sky-700">
              <span>{{ $t('fbEngagement.likes') }}</span>
              <ThumbsUp class="h-4 w-4" />
            </div>
            <p class="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
              {{ likesCount }}
            </p>
          </div>

          <div class="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5">
            <div class="flex items-center justify-between text-xs font-semibold text-indigo-700">
              <span>{{ $t('fbEngagement.comments') }}</span>
              <MessageSquare class="h-4 w-4" />
            </div>
            <p class="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
              {{ commentsCount }}
            </p>
          </div>

          <div class="rounded-xl border border-violet-100 bg-violet-50/70 p-3.5">
            <div class="flex items-center justify-between text-xs font-semibold text-violet-700">
              <span>{{ $t('fbEngagement.shares') }}</span>
              <Share2 class="h-4 w-4" />
            </div>
            <p class="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
              {{ sharesCount }}
            </p>
          </div>

          <div class="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <div class="flex items-center justify-between text-xs font-semibold text-emerald-700">
              <span>{{ $t('fbEngagement.productSells') }}</span>
              <ShoppingBag class="h-4 w-4" />
            </div>
            <p class="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
              {{ formatCurrency(sellStats.revenue) }}
            </p>
            <p class="mt-0.5 text-[11px] font-medium text-emerald-700 tabular-nums">
              {{ $t('fbEngagement.soldOrders', { sold: sellStats.units_sold, orders: sellStats.orders_count }) }}
            </p>
          </div>
        </div>

        <!-- Original Post Preview -->
        <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {{ $t('fbEngagement.publishedMessage') }}
          </p>
          <p class="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
            {{ post.message }}
          </p>
        </div>

        <!-- Graph API Warning / Error -->
        <div
          v-if="facebookError"
          class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          role="alert"
        >
          <p class="font-semibold">{{ $t('fbEngagement.syncNotice') }}</p>
          <p class="mt-0.5">{{ facebookError }}</p>
        </div>

        <!-- Comments & Replies Section -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900">
              {{ $t('fbEngagement.commentsAndReplies', { count: comments.length }) }}
            </h3>
            <span v-if="isLoading" class="text-xs text-slate-400">{{ $t('common.syncing') }}</span>
          </div>

          <div
            v-if="isLoading && comments.length === 0"
            class="rounded-xl border border-slate-200 px-4 py-10 text-center text-xs text-slate-500"
          >
            {{ $t('fbEngagement.loadingComments') }}
          </div>

          <div
            v-else-if="comments.length === 0"
            class="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400"
          >
            {{ $t('fbEngagement.noComments') }}
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="comment in comments"
              :key="comment.id"
              class="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <!-- Comment Header -->
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs font-bold text-slate-900">
                      {{ comment.author_name }}
                    </span>
                    <span
                      v-if="comment.author_id && comment.author_id === post.page_id"
                      class="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                    >
                      {{ $t('fbEngagement.pageBadge') }}
                    </span>
                    <span v-if="comment.created_time" class="text-[11px] text-slate-400">
                      {{ formatDate(comment.created_time) }}
                    </span>
                  </div>
                  <p class="mt-1 whitespace-pre-line text-sm text-slate-800">
                    {{ comment.message || $t('fbEngagement.emptyComment') }}
                  </p>
                </div>

                <div class="flex shrink-0 items-center gap-2 text-xs">
                  <span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                    <ThumbsUp class="h-3 w-3" />
                    {{ comment.like_count }}
                  </span>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    @click="toggleReplyBox(comment.id)"
                  >
                    <CornerDownRight class="h-3 w-3" />
                    <span>{{ $t('fbEngagement.reply') }}</span>
                  </button>
                </div>
              </div>

              <!-- Nested Replies -->
              <div
                v-if="comment.replies.length > 0"
                class="mt-3 ml-4 space-y-2 border-l-2 border-slate-200 pl-3.5"
              >
                <div
                  v-for="reply in comment.replies"
                  :key="reply.id"
                  class="rounded-lg bg-slate-50 px-3 py-2"
                >
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs font-bold text-slate-900">{{ reply.author_name }}</span>
                    <span
                      v-if="reply.author_id && reply.author_id === post.page_id"
                      class="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                    >
                      {{ $t('fbEngagement.pageBadge') }}
                    </span>
                    <span v-if="reply.created_time" class="text-[11px] text-slate-400">
                      {{ formatDate(reply.created_time) }}
                    </span>
                  </div>
                  <p class="mt-0.5 whitespace-pre-line text-xs text-slate-700">
                    {{ reply.message }}
                  </p>
                </div>
              </div>

              <!-- Inline Reply Input -->
              <form
                v-if="activeReplyCommentId === comment.id"
                ref="replyFormRef"
                class="mt-3 ml-4 flex flex-col gap-2 rounded-lg border border-indigo-200 bg-indigo-50/60 p-2.5 sm:flex-row"
                @submit.prevent="submitReply(comment)"
              >
                <input
                  ref="replyInputRef"
                  v-model.trim="replyText"
                  type="text"
                  required
                  :placeholder="$t('fbEngagement.replyPlaceholder', { name: comment.author_name })"
                  class="flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                <div class="flex items-center gap-1.5">
                  <button
                    type="submit"
                    class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    :disabled="isSubmittingReply || !replyText"
                  >
                    <Send class="h-3 w-3" />
                    <span>{{ isSubmittingReply ? $t('fbEngagement.sending') : $t('fbEngagement.sendReply') }}</span>
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    @click="activeReplyCommentId = null"
                  >
                    {{ $t('common.cancel') }}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <!-- Pinned Action Feedback (always visible above bottom bar) -->
      <div
        v-if="actionError"
        class="border-t border-red-200 bg-red-50 px-6 py-2.5 text-xs font-medium text-red-700"
        role="alert"
      >
        {{ actionError }}
      </div>
      <div
        v-else-if="actionSuccess"
        class="border-t border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-medium text-emerald-800"
        role="status"
      >
        {{ actionSuccess }}
      </div>

      <!-- Bottom New Top-Level Comment Form -->
      <form
        v-if="post.status === 'sent' && post.facebook_post_id"
        class="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center"
        @submit.prevent="submitNewComment"
      >
        <input
          v-model.trim="newCommentText"
          type="text"
          :placeholder="$t('fbEngagement.newCommentPlaceholder')"
          class="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
        >
        <button
          type="submit"
          class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isSubmittingComment || !newCommentText"
        >
          <Send class="h-4 w-4" />
          <span>{{ isSubmittingComment ? $t('fbEngagement.posting') : $t('fbEngagement.commentAsPage') }}</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  CornerDownRight,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  ShoppingBag,
  ThumbsUp,
  X,
} from '@lucide/vue'
import type {
  FacebookCommentItem,
  FacebookPostRecord,
  FacebookPostSellStats,
} from '~/composables/useFacebookPosts'
import type {
  FacebookPostCommentEvent,
  FacebookPostEngagementEvent,
} from '~/composables/useFacebookSocket'

const props = defineProps<{
  open: boolean
  post: FacebookPostRecord | null
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()

const {
  fetchFacebookPostEngagement,
  commentOnFacebookPost,
  replyToFacebookComment,
} = useFacebookPosts()

const {
  isConnected: isSocketConnected,
  watchPost,
  unwatchPost,
  onSocketEvent,
} = useFacebookSocket()

const isLoading = ref(false)
const facebookError = ref('')
const actionError = ref('')
const actionSuccess = ref('')
const replyFormRef = ref<HTMLFormElement[] | HTMLFormElement | null>(null)
const replyInputRef = ref<HTMLInputElement[] | HTMLInputElement | null>(null)

const likesCount = ref(0)
const commentsCount = ref(0)
const sharesCount = ref(0)
const sellStats = ref<FacebookPostSellStats>({
  orders_count: 0,
  units_sold: 0,
  revenue: 0,
})
const comments = ref<FacebookCommentItem[]>([])

const activeReplyCommentId = ref<string | null>(null)
const replyText = ref('')
const isSubmittingReply = ref(false)

const newCommentText = ref('')
const isSubmittingComment = ref(false)

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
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

async function loadEngagement() {
  if (!props.post || isLoading.value) return
  facebookError.value = ''
  actionError.value = ''
  actionSuccess.value = ''
  isLoading.value = true

  try {
    const res = await fetchFacebookPostEngagement(props.post.id)
    likesCount.value = res.likes_count
    commentsCount.value = res.comments_count
    sharesCount.value = res.shares_count
    sellStats.value = res.sell_stats
    comments.value = res.comments
    facebookError.value = res.facebook_error ?? ''
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbEngagement.loadFailed'))
  } finally {
    isLoading.value = false
  }
}

const offCommentEvent = onSocketEvent<FacebookPostCommentEvent>('fb:post:comment', (event) => {
  if (!props.open || !props.post || event.postId !== props.post.id) return

  if (event.type === 'comment' && event.comment) {
    const incoming = event.comment
    if (!comments.value.some((item) => item.id === incoming.id)) {
      comments.value.unshift({
        ...incoming,
        comment_count: incoming.comment_count ?? 0,
        replies: incoming.replies ?? [],
      })
    }
    return
  }

  if (event.type === 'reply' && event.reply && event.parentCommentId) {
    const parent = comments.value.find((item) => item.id === event.parentCommentId)
    if (parent && !parent.replies.some((item) => item.id === event.reply!.id)) {
      parent.replies.push(event.reply)
      parent.comment_count += 1
    }
  }
})

const offEngagementEvent = onSocketEvent<FacebookPostEngagementEvent>(
  'fb:post:engagement',
  (event) => {
    if (!props.open || !props.post || event.postId !== props.post.id) return
    likesCount.value = event.likes_count
    commentsCount.value = event.comments_count
    sharesCount.value = event.shares_count
  },
)

onBeforeUnmount(() => {
  if (props.post?.id) {
    unwatchPost(props.post.id)
  }
  offCommentEvent()
  offEngagementEvent()
})

watch(
  [() => props.open, () => props.post?.id] as const,
  ([isOpen, postId], prev) => {
    const prevOpen = prev?.[0]
    const prevPostId = prev?.[1]
    if (prevOpen && prevPostId && (!isOpen || prevPostId !== postId)) {
      unwatchPost(prevPostId)
    }

    if (!isOpen || !postId || !props.post) return
    if (prevOpen === isOpen && prevPostId === postId) return
    likesCount.value = props.post.likes_count ?? 0
    commentsCount.value = props.post.comments_count ?? 0
    sharesCount.value = props.post.shares_count ?? 0
    sellStats.value = props.post.sell_stats ?? {
      orders_count: 0,
      units_sold: 0,
      revenue: 0,
    }
    comments.value = []
    activeReplyCommentId.value = null
    replyText.value = ''
    newCommentText.value = ''
    watchPost(postId)
    void loadEngagement()
  },
  { immediate: true },
)

function toggleReplyBox(commentId: string) {
  if (activeReplyCommentId.value === commentId) {
    activeReplyCommentId.value = null
    replyText.value = ''
    return
  }
  activeReplyCommentId.value = commentId
  replyText.value = ''
  actionError.value = ''
  actionSuccess.value = ''
  void nextTick(() => {
    const formEl = Array.isArray(replyFormRef.value) ? replyFormRef.value[0] : replyFormRef.value
    const inputEl = Array.isArray(replyInputRef.value) ? replyInputRef.value[0] : replyInputRef.value
    formEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    inputEl?.focus()
  })
}

async function submitReply(comment: FacebookCommentItem) {
  if (!props.post || !replyText.value) return
  actionError.value = ''
  actionSuccess.value = ''
  isSubmittingReply.value = true

  try {
    const res = await replyToFacebookComment(props.post.id, comment.id, replyText.value)
    comment.replies.push(res.comment)
    comment.comment_count += 1
    commentsCount.value = res.post.comments_count
    activeReplyCommentId.value = null
    replyText.value = ''
    actionSuccess.value = t('fbEngagement.replySent')
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbEngagement.replyFailed'))
  } finally {
    isSubmittingReply.value = false
  }
}

async function submitNewComment() {
  if (!props.post || !newCommentText.value) return
  actionError.value = ''
  actionSuccess.value = ''
  isSubmittingComment.value = true

  try {
    const res = await commentOnFacebookPost(props.post.id, newCommentText.value)
    comments.value.unshift({
      ...res.comment,
      comment_count: 0,
      replies: [],
    })
    commentsCount.value = res.post.comments_count
    newCommentText.value = ''
    actionSuccess.value = t('fbEngagement.commentPosted')
  } catch (err: unknown) {
    actionError.value = extractApiError(err, t('fbEngagement.commentFailed'))
  } finally {
    isSubmittingComment.value = false
  }
}
</script>
