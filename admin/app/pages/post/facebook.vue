<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Post Product to Facebook Page
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Select one or more products, pick photos, customize the post text, and publish directly to your Facebook Page.
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoadingAny"
          @click="loadAllData"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoadingAny }" />
          <span>Refresh</span>
        </button>

        <NuxtLink
          to="/settings/facebook"
          class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          <Settings class="h-4 w-4" />
          <span>Facebook Page Keys</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Missing Page Warning -->
    <div
      v-if="!settingsLoading && activePages.length === 0"
      class="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center"
    >
      <div>
        <p class="font-semibold">No active Facebook Page configured yet.</p>
        <p class="text-xs text-amber-800">
          Add your Facebook Page ID &amp; Page Access Token first so the system can publish posts.
        </p>
      </div>
      <NuxtLink
        to="/settings/facebook"
        class="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
      >
        Configure Facebook Page
      </NuxtLink>
    </div>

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

    <!-- Composer & Preview Grid -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Composer Form -->
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <form class="space-y-4" @submit.prevent="publishPost">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <!-- Target Facebook Page -->
            <div>
              <label for="fb-post-page" class="block text-sm font-semibold text-slate-700">
                Target Facebook Page
              </label>
              <select
                id="fb-post-page"
                v-model.number="form.facebook_setting_id"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option :value="0" disabled>Select Facebook Page...</option>
                <option v-for="page in activePages" :key="page.id" :value="page.id">
                  {{ page.name }} ({{ page.page_name || page.page_id }}){{ page.is_default ? ' ★' : '' }}
                </option>
              </select>
            </div>

            <!-- Optional Link -->
            <div>
              <label for="fb-post-link" class="block text-sm font-semibold text-slate-700">
                Order / Store Link <span class="text-xs font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="fb-post-link"
                v-model.trim="form.link"
                type="url"
                placeholder="https://your-shop.com/order"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>
          </div>

          <!-- Products Picker -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-sm font-semibold text-slate-700">
                Products
                <span class="ml-1 text-xs font-semibold text-indigo-600">
                  ({{ selectedProductIds.length }} selected)
                </span>
              </label>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="text-xs font-semibold text-indigo-600 hover:underline"
                  @click="selectVisibleProducts"
                >
                  Select Visible
                </button>
                <button
                  v-if="selectedProductIds.length > 0"
                  type="button"
                  class="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                  @click="clearSelectedProducts"
                >
                  Clear
                </button>
              </div>
            </div>

            <div class="relative">
              <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                v-model.trim="productSearch"
                type="search"
                placeholder="Search products to attach..."
                class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
              >
            </div>

            <div class="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2">
              <p v-if="filteredPickerProducts.length === 0" class="py-4 text-center text-xs text-slate-400">
                No matching products found.
              </p>
              <label
                v-for="prod in filteredPickerProducts"
                :key="prod.id"
                class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-xs transition"
                :class="
                  selectedProductIds.includes(prod.id)
                    ? 'border-indigo-300 bg-indigo-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                "
              >
                <div class="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    :checked="selectedProductIds.includes(prod.id)"
                    class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    @change="toggleProduct(prod.id)"
                  >
                  <img
                    v-if="prod.image"
                    :src="prod.image"
                    :alt="prod.name"
                    class="h-8 w-8 shrink-0 rounded-md border border-slate-200 object-cover"
                  >
                  <div class="min-w-0">
                    <p class="truncate font-semibold text-slate-900">{{ prod.name }}</p>
                    <p class="truncate text-[11px] text-slate-500">{{ prod.category_name }}</p>
                  </div>
                </div>
                <span class="shrink-0 font-bold text-slate-900 tabular-nums">
                  {{ formatCurrency(discountedPrice(prod.price, prod.discount)) }}
                </span>
              </label>
            </div>
          </div>

          <!-- Template Controls -->
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div class="flex flex-wrap items-center gap-3">
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                <input v-model="templateOptions.includeCategory" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                <span>Category</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                <input v-model="templateOptions.includeDiscount" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                <span>Discount</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                <input v-model="templateOptions.includeVariants" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                <span>Options</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-slate-700">
                <input v-model="templateOptions.includeFooter" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                <span>Footer</span>
              </label>
            </div>

            <button
              type="button"
              class="font-semibold text-indigo-600 hover:underline"
              @click="regenerateMessage"
            >
              Regenerate Text
            </button>
          </div>

          <!-- Message Editor -->
          <div>
            <div class="flex items-center justify-between">
              <label for="fb-post-message" class="block text-sm font-semibold text-slate-700">
                Post Message
              </label>
              <span class="text-xs text-slate-400 tabular-nums">
                {{ form.message.length }} chars
              </span>
            </div>
            <textarea
              id="fb-post-message"
              v-model="form.message"
              rows="7"
              required
              placeholder="Write your Facebook Page post text..."
              class="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              @input="messageEditedManually = true"
            />
          </div>

          <!-- Photos Selection (up to 10) -->
          <div v-if="availableImages.length > 0" class="space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-sm font-semibold text-slate-700">
                Attach Photos ({{ selectedImages.length }}/{{ Math.min(availableImages.length, 10) }})
              </p>
              <button
                type="button"
                class="text-xs font-semibold text-indigo-600 hover:underline"
                @click="selectedImages = availableImages.slice(0, 10).map((i) => i.url)"
              >
                Select All
              </button>
            </div>
            <div class="grid grid-cols-4 gap-2 sm:grid-cols-6">
              <button
                v-for="img in availableImages"
                :key="img.url"
                type="button"
                class="group relative aspect-square overflow-hidden rounded-lg border-2 transition"
                :class="
                  selectedImages.includes(img.url)
                    ? 'border-indigo-600 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 opacity-65 hover:opacity-100'
                "
                @click="toggleImage(img.url)"
              >
                <img :src="img.url" :alt="img.label" class="h-full w-full object-cover">
                <span
                  v-if="selectedImages.includes(img.url)"
                  class="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white"
                >
                  {{ selectedImages.indexOf(img.url) + 1 }}
                </span>
              </button>
            </div>
          </div>

          <div class="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="submit"
              class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="isPublishing || activePages.length === 0 || selectedProductIds.length === 0"
            >
              <Send class="h-4 w-4" />
              <span>{{ isPublishing ? 'Publishing...' : 'Publish to Facebook Page' }}</span>
            </button>
          </div>
        </form>
      </section>

      <!-- Live Facebook Post Preview -->
      <aside class="space-y-4 lg:col-span-5">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p class="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Facebook Page Preview
          </p>

          <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div class="flex items-center gap-3 px-4 py-3">
              <div class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                FB
              </div>
              <div>
                <p class="text-sm font-bold text-slate-900">
                  {{ selectedPage?.page_name || selectedPage?.name || 'Facebook Page' }}
                </p>
                <p class="text-[11px] text-slate-400">Just now · Public</p>
              </div>
            </div>

            <div class="px-4 pb-3 text-sm whitespace-pre-line text-slate-800">
              {{ form.message || 'Select product(s) to preview post message...' }}
            </div>

            <div v-if="selectedImages.length === 1" class="border-t border-slate-100 bg-slate-100">
              <img :src="selectedImages[0]" alt="Facebook preview" class="max-h-72 w-full object-cover">
            </div>
            <div
              v-else-if="selectedImages.length > 1"
              class="grid grid-cols-2 gap-0.5 border-t border-slate-100 bg-slate-100"
            >
              <img
                v-for="(img, idx) in selectedImages.slice(0, 4)"
                :key="idx"
                :src="img"
                alt="Facebook preview"
                class="h-36 w-full object-cover"
              >
            </div>
          </div>
        </div>

        <!-- Recent Facebook Posts -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-sm font-bold text-slate-900">Recent Facebook Posts</h2>
            <span class="text-xs text-slate-400 tabular-nums">{{ posts.length }}</span>
          </div>

          <p v-if="posts.length === 0" class="py-6 text-center text-xs text-slate-400">
            No Facebook posts published yet.
          </p>

          <div v-else class="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            <div
              v-for="post in posts"
              :key="post.id"
              class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="truncate font-bold text-slate-900">{{ post.product_name }}</p>
                  <p class="text-[11px] text-slate-500">
                    {{ post.page_name || post.page_id }} · {{ post.image_count }} photo(s)
                  </p>
                </div>
                <span
                  class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize"
                  :class="
                    post.status === 'sent'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  "
                >
                  {{ post.status }}
                </span>
              </div>

              <p v-if="post.error_message" class="mt-1.5 text-[11px] text-rose-600">
                {{ post.error_message }}
              </p>

              <div class="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span class="font-mono">
                  {{ post.facebook_post_id ? `ID: ${post.facebook_post_id}` : formatDate(post.created_at) }}
                </span>
                <div class="flex items-center gap-2">
                  <button
                    v-if="post.status === 'failed'"
                    type="button"
                    class="font-semibold text-indigo-600 hover:underline"
                    @click="handleRetry(post.id)"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    class="font-semibold text-rose-600 hover:underline"
                    @click="handleDeletePost(post.id)"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { RefreshCw, Search, Send, Settings } from '@lucide/vue'
import type { ProductDTO } from '~/composables/useProducts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'Facebook Post',
})

useHead({
  title: 'Post to Facebook Page | Ads Management',
})

const { products, isLoading: productsLoading, fetchProducts } = useProducts()
const { settings, isLoading: settingsLoading, fetchFacebookSettings } = useFacebookSettings()
const {
  posts,
  isLoading: postsLoading,
  fetchFacebookPosts,
  publishToFacebook,
  retryFacebookPost,
  deleteFacebookPost,
} = useFacebookPosts()
const { findUnitTypeById, fetchUnitTypes } = useUnitTypes()

const pageError = ref('')
const pageSuccess = ref('')
const isPublishing = ref(false)
const productSearch = ref('')
const selectedProductIds = ref<number[]>([])
const selectedImages = ref<string[]>([])
const messageEditedManually = ref(false)

const templateOptions = reactive({
  includeCategory: true,
  includeDiscount: true,
  includeVariants: true,
  includeFooter: true,
})

const form = reactive({
  facebook_setting_id: 0,
  message: '',
  link: '',
})

const isLoadingAny = computed(
  () => productsLoading.value || settingsLoading.value || postsLoading.value,
)

const activePages = computed(() => settings.value.filter((item) => item.is_active))
const selectedPage = computed(
  () => activePages.value.find((item) => item.id === form.facebook_setting_id) ?? null,
)

const selectedProducts = computed(() =>
  selectedProductIds.value
    .map((id) => products.value.find((p) => p.id === id))
    .filter((p): p is ProductDTO => Boolean(p)),
)

const filteredPickerProducts = computed(() => {
  const query = productSearch.value.toLowerCase()
  return products.value.filter(
    (p) =>
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.category_name.toLowerCase().includes(query),
  )
})

const availableImages = computed(() => {
  const seen = new Set<string>()
  const list: Array<{ url: string; label: string }> = []
  for (const prod of selectedProducts.value) {
    if (prod.image && !seen.has(prod.image)) {
      seen.add(prod.image)
      list.push({ url: prod.image, label: prod.name })
    }
    for (const opt of prod.option) {
      for (const sub of opt.product_items) {
        if (sub.image && !seen.has(sub.image)) {
          seen.add(sub.image)
          list.push({ url: sub.image, label: `${prod.name} - ${sub.name}` })
        }
      }
    }
  }
  return list
})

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

function discountedPrice(price: number, discount: number): number {
  if (!discount || discount <= 0) return price
  return Math.max(0, price * (1 - discount / 100))
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value)
}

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

function buildMessageFromProducts(): string {
  if (selectedProducts.value.length === 0) return ''
  const multi = selectedProducts.value.length > 1
  const blocks: string[] = []

  selectedProducts.value.forEach((prod, index) => {
    const lines: string[] = []
    const prefix = multi ? `${index + 1}. ` : ''
    const finalPrice = formatCurrency(discountedPrice(prod.price, prod.discount))
    const basePrice = formatCurrency(prod.price)
    const unit = prod.unittype_id ? findUnitTypeById(prod.unittype_id) : undefined

    lines.push(`${prefix}${prod.name}`)
    if (templateOptions.includeCategory && prod.category_name) {
      lines.push(`Category: ${prod.category_name}`)
    }
    if (templateOptions.includeDiscount && prod.discount > 0) {
      lines.push(`Price: ${finalPrice} (was ${basePrice}, -${prod.discount}%)`)
    } else {
      lines.push(`Price: ${finalPrice}`)
    }
    if (unit) {
      lines.push(`Unit: 1 ${unit.name} = ${unit.item} ${unit.item_name || 'items'}`)
    }
    if (templateOptions.includeVariants && prod.option.length > 0) {
      for (const opt of prod.option) {
        const itemsText = opt.product_items
          .map((sub) => `${sub.name} (${formatCurrency(sub.price)})`)
          .join(', ')
        if (itemsText) {
          lines.push(`• ${opt.name}: ${itemsText}`)
        }
      }
    }
    blocks.push(lines.join('\n'))
  })

  if (templateOptions.includeFooter && selectedPage.value?.default_footer) {
    blocks.push(selectedPage.value.default_footer)
  }

  return blocks.join('\n\n')
}

function syncImages() {
  const valid = new Set(availableImages.value.map((i) => i.url))
  const kept = selectedImages.value.filter((url) => valid.has(url))
  const next = [...kept]
  for (const prod of selectedProducts.value) {
    if (next.length >= 10) break
    if (prod.image && valid.has(prod.image) && !next.includes(prod.image)) {
      next.push(prod.image)
    }
  }
  selectedImages.value = next.slice(0, 10)
}

function regenerateMessage() {
  messageEditedManually.value = false
  form.message = buildMessageFromProducts()
}

function toggleProduct(id: number) {
  const idx = selectedProductIds.value.indexOf(id)
  if (idx !== -1) {
    selectedProductIds.value.splice(idx, 1)
  } else if (selectedProductIds.value.length < 20) {
    selectedProductIds.value.push(id)
  }
  syncImages()
  if (!messageEditedManually.value) {
    form.message = buildMessageFromProducts()
  }
}

function selectVisibleProducts() {
  const next = [...selectedProductIds.value]
  for (const prod of filteredPickerProducts.value) {
    if (next.length >= 20) break
    if (!next.includes(prod.id)) next.push(prod.id)
  }
  selectedProductIds.value = next
  syncImages()
  if (!messageEditedManually.value) {
    form.message = buildMessageFromProducts()
  }
}

function clearSelectedProducts() {
  selectedProductIds.value = []
  selectedImages.value = []
  if (!messageEditedManually.value) {
    form.message = ''
  }
}

function toggleImage(url: string) {
  const idx = selectedImages.value.indexOf(url)
  if (idx !== -1) {
    selectedImages.value.splice(idx, 1)
  } else if (selectedImages.value.length < 10) {
    selectedImages.value.push(url)
  }
}

watch(
  [() => templateOptions.includeCategory, () => templateOptions.includeDiscount, () => templateOptions.includeVariants, () => templateOptions.includeFooter, () => form.facebook_setting_id],
  () => {
    if (!messageEditedManually.value && selectedProducts.value.length > 0) {
      form.message = buildMessageFromProducts()
    }
  },
)

async function loadAllData() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchProducts(),
      fetchFacebookSettings(),
      fetchFacebookPosts(),
      fetchUnitTypes(),
    ])
    if (!form.facebook_setting_id && activePages.value.length > 0) {
      const def = activePages.value.find((p) => p.is_default) ?? activePages.value[0]
      if (def) form.facebook_setting_id = def.id
    }
    if (selectedProductIds.value.length === 0 && products.value.length > 0) {
      selectedProductIds.value = [products.value[0]!.id]
      syncImages()
      form.message = buildMessageFromProducts()
    }
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Unable to load Facebook posting data.')
  }
}

onMounted(loadAllData)

async function publishPost() {
  if (selectedProductIds.value.length === 0 || !form.facebook_setting_id) return
  pageError.value = ''
  pageSuccess.value = ''
  isPublishing.value = true
  try {
    const post = await publishToFacebook({
      product_ids: selectedProductIds.value,
      facebook_setting_id: form.facebook_setting_id,
      message: form.message,
      images: selectedImages.value,
      link: form.link || null,
    })
    pageSuccess.value = `Published "${post.product_name}" to Facebook Page (${post.facebook_post_id || 'success'}).`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to publish post to Facebook Page.')
    await fetchFacebookPosts()
  } finally {
    isPublishing.value = false
  }
}

async function handleRetry(id: number) {
  pageError.value = ''
  pageSuccess.value = ''
  try {
    const post = await retryFacebookPost(id)
    pageSuccess.value = `Retried and published "${post.product_name}" (${post.facebook_post_id || 'success'}).`
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Retry failed.')
    await fetchFacebookPosts()
  }
}

async function handleDeletePost(id: number) {
  pageError.value = ''
  try {
    await deleteFacebookPost(id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to delete post record.')
  }
}
</script>
