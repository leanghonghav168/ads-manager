<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('fbPost.heading') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('fbPost.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <NuxtLink
          to="/dashboard/settings/facebook"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Settings class="h-4 w-4" />
          <span>{{ $t('fbPost.pageSettingsBtn') }}</span>
        </NuxtLink>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-100 disabled:opacity-60"
          :disabled="isSyncingPage"
          @click="handleSyncPageFeed"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isSyncingPage }" />
          <span>{{ isSyncingPage ? $t('common.syncing') : $t('fbPost.syncPagePostsBtn') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isPageLoading"
          @click="loadAll"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isPageLoading }" />
          <span>{{ $t('common.refresh') }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>{{ $t('fbPost.newPostBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Missing Active Page Warning -->
    <div
      v-if="!isLoadingSettings && activePages.length === 0"
      class="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div class="flex items-start gap-3">
        <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p class="text-sm font-bold text-amber-900">{{ $t('fbPost.noPageTitle') }}</p>
          <p class="mt-0.5 text-xs text-amber-800">
            {{ $t('fbPost.noPageHint') }}
          </p>
        </div>
      </div>

      <NuxtLink
        to="/dashboard/settings/facebook"
        class="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 sm:self-auto"
      >
        <span>{{ $t('fbPost.configurePageBtn') }}</span>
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

    <!-- Sent Post History Table -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="historySearch"
              type="search"
              :placeholder="$t('tgPost.searchHistoryPlaceholder')"
              :aria-label="$t('tgPost.searchHistoryPlaceholder')"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <div class="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium sm:self-auto">
            <button
              v-for="tab in historyTabs"
              :key="tab.value"
              type="button"
              class="rounded-md px-2.5 py-1.5 transition"
              :class="
                historyStatusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="historyStatusFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <p class="text-xs font-medium text-slate-500">
          {{ $t('tgPost.showingCount', { shown: filteredPosts.length, total: posts.length }) }}
        </p>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-16 px-5 py-3.5">{{ $t('tgPost.colId') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgPost.colProducts') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbPost.colFacebookPage') }}</th>
              <th class="px-4 py-3.5">{{ $t('fbPost.colMessage') }}</th>
              <th class="w-48 px-4 py-3.5 whitespace-nowrap">{{ $t('fbPost.colLikesSells') }}</th>
              <th class="w-44 px-4 py-3.5">{{ $t('tgPost.colStatus') }}</th>
              <th class="w-48 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoadingPosts && posts.length === 0">
              <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">
                {{ $t('tgPost.loadingHistory') }}
              </td>
            </tr>

            <tr
              v-for="item in paginatedPosts"
              v-else
              :key="item.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ item.id }}
              </td>

              <td class="px-4 py-3.5">
                <p class="font-semibold text-slate-900">{{ item.product_name }}</p>
                <div v-if="item.product_names?.length > 1" class="mt-1 flex flex-wrap gap-1">
                  <span
                    v-for="(pName, pIdx) in item.product_names.slice(0, 3)"
                    :key="`${item.id}-${pIdx}`"
                    class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
                  >
                    {{ pName }}
                  </span>
                  <span
                    v-if="item.product_names.length > 3"
                    class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500"
                  >
                    +{{ item.product_names.length - 3 }}
                  </span>
                </div>
              </td>

              <td class="px-4 py-3.5">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ item.page_id }}</p>
                <p v-if="item.page_name" class="text-[11px] text-slate-500">{{ item.page_name }}</p>
              </td>

              <td class="px-4 py-3.5">
                <p class="max-w-xs truncate text-xs text-slate-600" :title="item.message">
                  {{ item.message.replace(/\s+/g, ' ').trim() }}
                </p>
                <p class="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                  {{ $t('fbPost.mediaCount', { count: item.image_count }) }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
                  <span class="inline-flex items-center gap-1 rounded-md bg-sky-50 px-1.5 py-0.5 text-sky-700" :title="$t('fbEngagement.likes')">
                    <ThumbsUp class="h-3 w-3" />
                    {{ item.likes_count ?? 0 }}
                  </span>
                  <span class="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700" :title="$t('fbEngagement.comments')">
                    <MessageSquare class="h-3 w-3" />
                    {{ item.comments_count ?? 0 }}
                  </span>
                  <span class="inline-flex items-center gap-1 rounded-md bg-violet-50 px-1.5 py-0.5 text-violet-700" :title="$t('fbEngagement.shares')">
                    <Share2 class="h-3 w-3" />
                    {{ item.shares_count ?? 0 }}
                  </span>
                </div>
                <p class="mt-1 text-[11px] font-medium text-emerald-700 tabular-nums">
                  {{ $t('fbPost.sellsSummary', { revenue: formatCurrency(item.sell_stats?.revenue ?? 0), units: item.sell_stats?.units_sold ?? 0 }) }}
                </p>
              </td>

              <td class="px-4 py-3.5">
                <div v-if="item.status === 'sent'" class="space-y-0.5">
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {{ $t('common.sent') }}
                    <span v-if="item.facebook_post_id" class="font-mono text-[10px]">
                      #{{ item.facebook_post_id }}
                    </span>
                  </span>
                  <p v-if="item.sent_at" class="text-[11px] text-slate-400">
                    {{ formatDate(item.sent_at) }}
                  </p>
                </div>

                <div v-else class="space-y-0.5">
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    {{ $t('common.failed') }}
                  </span>
                  <p
                    v-if="item.error_message"
                    class="max-w-[180px] truncate text-[11px] text-rose-600"
                    :title="item.error_message"
                  >
                    {{ item.error_message }}
                  </p>
                </div>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    v-if="item.status === 'sent' && item.facebook_post_id"
                    type="button"
                    class="rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 transition hover:bg-indigo-100"
                    :title="$t('fbPost.engagementActionTitle')"
                    :aria-label="$t('fbPost.engagementActionTitle')"
                    @click="openEngagementModal(item)"
                  >
                    <MessageSquare class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    :title="$t('tgPost.previewActionTitle')"
                    :aria-label="$t('tgPost.previewActionTitle')"
                    @click="openPreviewModal(item)"
                  >
                    <Eye class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                    :title="$t('tgPost.reuseActionTitle')"
                    :aria-label="$t('tgPost.reuseActionTitle')"
                    @click="openReuseModal(item)"
                  >
                    <Copy class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
                    :title="$t('tgPost.retryActionTitle')"
                    :aria-label="$t('tgPost.retryActionTitle')"
                    :disabled="busyPostId === item.id"
                    @click="handleRetry(item)"
                  >
                    <RotateCw class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    :title="$t('tgPost.deleteActionTitle')"
                    :aria-label="$t('tgPost.deleteActionTitle')"
                    @click="requestDeletePost(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoadingPosts && filteredPosts.length === 0">
              <td colspan="7" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">{{ $t('fbPost.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('fbPost.emptyHint') }}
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

    <!-- Composer + Right-Side Live Preview Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="facebook-post-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <!-- Modal Header -->
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="facebook-post-modal-title" class="text-lg font-bold text-slate-900">
              {{ $t('fbPost.newPostBtn') }}
            </h2>
            <p class="text-xs text-slate-500">
              {{ $t('fbPost.modalSubtitle') }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('tgPost.closeModalAria')"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <!-- Modal Body: Left Composer + Right Live Preview -->
        <form
          class="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12"
          @submit.prevent="handlePublish"
        >
          <!-- Left Side: Page, Multi-Product Picker, Media, Message -->
          <div class="min-h-0 space-y-5 overflow-y-auto p-6 lg:col-span-7 lg:border-r lg:border-slate-200">
            <div
              v-if="modalError"
              class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              role="alert"
            >
              {{ modalError }}
            </div>

            <!-- Target Page & Optional Store Link -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="fb-post-page" class="block text-sm font-semibold text-slate-700">
                  {{ $t('fbPost.targetPageLabel') }}
                </label>
                <select
                  id="fb-post-page"
                  v-model="selectedSettingId"
                  required
                  class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  <option :value="null" disabled>{{ $t('fbPost.selectPagePlaceholder') }}</option>
                  <option v-for="page in activePages" :key="page.id" :value="page.id">
                    {{ page.name }} ({{ page.page_name || page.page_id }}){{ page.is_default ? ' ★' : '' }}
                  </option>
                </select>
              </div>

              <div>
                <label for="fb-post-link" class="block text-sm font-semibold text-slate-700">
                  {{ $t('fbPost.storeLinkLabel') }}
                  <span class="text-xs font-normal text-slate-400">({{ $t('common.optional') }})</span>
                </label>
                <input
                  id="fb-post-link"
                  v-model.trim="form.link"
                  type="url"
                  :placeholder="$t('fbPost.storeLinkPlaceholder')"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
              </div>
            </div>

            <!-- Multi-Product Picker -->
            <div class="space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-sm font-semibold text-slate-700">
                  {{ $t('tgPost.selectProductsLabel') }}
                  <span class="ml-1 text-xs font-medium text-indigo-600">
                    {{ $t('tgPost.selectedCount', { count: selectedProductIds.length }) }}
                  </span>
                </span>

                <div class="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    class="font-semibold text-indigo-600 hover:text-indigo-700"
                    @click="selectAllFilteredProducts"
                  >
                    {{ $t('tgPost.selectFiltered') }}
                  </button>
                  <span class="text-slate-300">|</span>
                  <button
                    type="button"
                    class="font-semibold text-slate-500 hover:text-slate-700"
                    @click="clearSelectedProducts"
                  >
                    {{ $t('common.clear') }}
                  </button>
                </div>
              </div>

              <!-- Search Input -->
              <div class="relative">
                <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  v-model.trim="productSearch"
                  type="search"
                  :placeholder="$t('tgPost.searchProductsPlaceholder')"
                  :aria-label="$t('tgPost.searchProductsPlaceholder')"
                  class="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
              </div>

              <!-- Selected Product Chips -->
              <div v-if="selectedProducts.length > 0" class="flex flex-wrap gap-1.5">
                <span
                  v-for="prod in selectedProducts"
                  :key="`chip-${prod.id}`"
                  class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                >
                  <span>{{ prod.name }}</span>
                  <button
                    type="button"
                    class="rounded-full text-indigo-500 hover:text-indigo-800"
                    :aria-label="$t('tgPost.removeProductAria', { name: prod.name })"
                    @click="toggleProductSelection(prod.id)"
                  >
                    <X class="h-3 w-3" />
                  </button>
                </span>
              </div>

              <!-- Product Checklist -->
              <div class="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                <div
                  v-if="filteredCatalogProducts.length === 0"
                  class="px-4 py-6 text-center text-xs text-slate-400"
                >
                  {{ $t('tgPost.noMatchingProducts') }}
                </div>

                <label
                  v-for="prod in filteredCatalogProducts"
                  :key="prod.id"
                  class="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition hover:bg-slate-50"
                  :class="isProductSelected(prod.id) ? 'bg-indigo-50/40' : ''"
                >
                  <input
                    type="checkbox"
                    :checked="isProductSelected(prod.id)"
                    class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    @change="toggleProductSelection(prod.id)"
                  >
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    <img
                      v-if="prod.image"
                      :src="prod.image"
                      :alt="prod.name"
                      class="h-full w-full object-cover"
                    >
                    <ImageOff v-else class="h-4 w-4 text-slate-400" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <p class="truncate text-xs font-semibold text-slate-900">{{ prod.name }}</p>
                      <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {{ prod.category_name }}
                      </span>
                    </div>
                    <p class="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      {{ formatCurrency(discountedPrice(prod.price, prod.discount)) }}
                      <span v-if="prod.discount > 0" class="text-rose-600 font-semibold">
                        (-{{ prod.discount }}%)
                      </span>
                      <span v-if="!prod.on_sell" class="ml-1 text-amber-600">· {{ $t('tgPost.offSell') }}</span>
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <!-- Media Picker (Photos & Video) across selected products + local uploads -->
            <div
              class="space-y-2 rounded-xl border border-dashed p-3 transition"
              :class="isDraggingImages ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 bg-slate-50/40'"
              @dragover.prevent="isDraggingImages = true"
              @dragleave.prevent="isDraggingImages = false"
              @drop.prevent="handleLocalImagesDrop"
            >
              <input
                ref="localImageInputRef"
                type="file"
                accept="image/*"
                multiple
                class="hidden"
                @change="handleLocalImagesChange"
              >
              <input
                ref="localVideoInputRef"
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
                class="hidden"
                @change="handleLocalImagesChange"
              >

              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-sm font-semibold text-slate-700">
                  {{ $t('tgPost.mediaToSend') }}
                  <span class="ml-1 text-xs font-normal text-slate-500">
                    {{ $t('tgPost.mediaCountSelected', { count: selectedImages.length }) }}
                  </span>
                </span>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    @click="triggerLocalImagePicker"
                  >
                    <ImagePlus class="h-3 w-3" />
                    <span>{{ $t('tgPost.uploadPhoto') }}</span>
                  </button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-1 font-semibold text-violet-700 transition hover:bg-violet-100"
                    @click="triggerLocalVideoPicker"
                  >
                    <Video class="h-3 w-3" />
                    <span>{{ $t('tgPost.uploadVideo') }}</span>
                  </button>
                  <button
                    type="button"
                    class="font-semibold text-indigo-600 hover:text-indigo-700"
                    @click="selectAllProductImages"
                  >
                    {{ $t('tgPost.selectAll') }}
                  </button>
                  <span class="text-slate-300">|</span>
                  <button
                    type="button"
                    class="font-semibold text-slate-500 hover:text-slate-700"
                    @click="selectedImages = []"
                  >
                    {{ $t('tgPost.textOnly') }}
                  </button>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <div
                  v-for="(imgItem, idx) in availableImages"
                  :key="`${imgItem.url}-${idx}`"
                  class="group relative h-14 w-14 shrink-0"
                >
                  <button
                    type="button"
                    class="relative h-full w-full overflow-hidden rounded-xl border-2 transition"
                    :class="
                      selectedImages.includes(imgItem.url)
                        ? 'border-indigo-600 ring-2 ring-indigo-600/20'
                        : 'border-slate-200 opacity-65 hover:opacity-100'
                    "
                    :title="imgItem.label"
                    @click="toggleImageSelection(imgItem.url)"
                  >
                    <template v-if="isVideoMedia(imgItem.url)">
                      <video
                        :src="imgItem.url"
                        muted
                        playsinline
                        preload="metadata"
                        class="h-full w-full bg-slate-900 object-cover"
                      />
                      <span class="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/30">
                        <Play class="h-4 w-4 fill-white text-white drop-shadow" />
                      </span>
                      <span class="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-slate-900/80 px-1 text-[8px] font-bold text-white">
                        VDO
                      </span>
                    </template>
                    <img
                      v-else
                      :src="imgItem.url"
                      :alt="imgItem.label"
                      class="h-full w-full object-cover"
                    >
                    <span
                      v-if="selectedImages.includes(imgItem.url)"
                      class="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white shadow-xs"
                    >
                      {{ selectedImages.indexOf(imgItem.url) + 1 }}
                    </span>
                  </button>

                  <button
                    v-if="imgItem.isLocal"
                    type="button"
                    class="absolute -top-1.5 -left-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition hover:bg-rose-700"
                    :title="$t('tgPost.removeUploadedMedia')"
                    :aria-label="$t('tgPost.removeUploadedMedia')"
                    @click.stop="removeLocalImage(imgItem.url)"
                  >
                    <X class="h-2.5 w-2.5" />
                  </button>
                </div>

                <button
                  type="button"
                  class="flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-slate-300 bg-white text-slate-500 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-600"
                  :title="$t('tgPost.uploadPhotosHint')"
                  :aria-label="$t('tgPost.uploadPhotosHint')"
                  @click="triggerLocalImagePicker"
                >
                  <Upload class="h-4 w-4" />
                  <span class="text-[10px] font-semibold">{{ $t('tgPost.photoShort') }}</span>
                </button>

                <button
                  type="button"
                  class="flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-violet-300 bg-white text-violet-600 transition hover:border-violet-400 hover:bg-violet-50/50"
                  :title="$t('tgPost.uploadVideosHint')"
                  :aria-label="$t('tgPost.uploadVideosHint')"
                  @click="triggerLocalVideoPicker"
                >
                  <Video class="h-4 w-4" />
                  <span class="text-[10px] font-semibold">{{ $t('tgPost.videoShort') }}</span>
                </button>
              </div>

              <p v-if="hasInvalidMediaMix" class="text-[11px] font-medium text-red-600">
                {{ $t('fbPost.invalidMediaMix') }}
              </p>
              <p v-else-if="uploadImageError" class="text-[11px] font-medium text-red-600">
                {{ uploadImageError }}
              </p>
              <p v-else class="text-[11px] text-slate-400">
                {{ $t('fbPost.mediaFormatHint') }}
              </p>
            </div>

            <!-- Caption Template Options -->
            <div v-if="selectedProducts.length > 0" class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {{ $t('fbPost.autoFillFields') }}
                </span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  @click="regenerateMessage"
                >
                  <RefreshCw class="h-3 w-3" />
                  <span>{{ $t('fbPost.regenerateMessage') }}</span>
                </button>
              </div>

              <div class="flex flex-wrap gap-3 text-xs text-slate-700">
                <label class="inline-flex cursor-pointer items-center gap-1.5">
                  <input v-model="templateOptions.includeCategory" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                  <span>{{ $t('tgPost.fieldCategory') }}</span>
                </label>
                <label class="inline-flex cursor-pointer items-center gap-1.5">
                  <input v-model="templateOptions.includeDiscount" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                  <span>{{ $t('tgPost.fieldDiscount') }}</span>
                </label>
                <label class="inline-flex cursor-pointer items-center gap-1.5">
                  <input v-model="templateOptions.includeUnit" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                  <span>{{ $t('tgPost.fieldUnitPack') }}</span>
                </label>
                <label class="inline-flex cursor-pointer items-center gap-1.5">
                  <input v-model="templateOptions.includeVariants" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                  <span>{{ $t('tgPost.fieldVariants') }}</span>
                </label>
                <label class="inline-flex cursor-pointer items-center gap-1.5">
                  <input v-model="templateOptions.includeFooter" type="checkbox" class="rounded border-slate-300 text-indigo-600">
                  <span>{{ $t('fbPost.fieldPageFooter') }}</span>
                </label>
              </div>
            </div>

            <!-- Message Editor -->
            <div>
              <div class="flex items-center justify-between">
                <label for="fb-post-message" class="block text-sm font-semibold text-slate-700">
                  {{ $t('fbPost.messageLabel') }}
                </label>
                <span class="text-xs font-semibold text-slate-400 tabular-nums">
                  {{ $t('fbPost.charsCount', { count: form.message.length }) }}
                </span>
              </div>

              <textarea
                id="fb-post-message"
                v-model="form.message"
                rows="6"
                required
                :placeholder="$t('fbPost.messagePlaceholder')"
                class="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                @input="hasManualMessageEdit = true"
              />
            </div>
          </div>

          <!-- Right Side: Live Facebook Page Preview -->
          <div class="flex min-h-0 flex-col bg-slate-50/70 lg:col-span-5">
            <div class="min-h-0 flex-1 overflow-y-auto p-5">
              <div class="mb-3 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <Eye class="h-4 w-4 text-indigo-600" />
                  <h3 class="text-sm font-bold text-slate-900">{{ $t('fbPost.livePreviewTitle') }}</h3>
                </div>
                <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                  {{ previewMediaBadgeLabel }}
                </span>
              </div>

              <!-- Facebook Post Mock Card -->
              <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <!-- Page Header -->
                <div class="flex items-center gap-3 px-4 py-3">
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {{ pageInitials }}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-bold text-slate-900">
                      {{ selectedPage?.page_name || selectedPage?.name || $t('fbPost.pageFallback') }}
                    </p>
                    <p class="truncate text-[11px] text-slate-400">
                      {{ $t('fbPost.justNowPublic') }}
                      <span v-if="selectedPage?.page_id"> · ID {{ selectedPage.page_id }}</span>
                    </p>
                  </div>
                </div>

                <!-- Post Text -->
                <div class="px-4 pb-3">
                  <p v-if="form.message" class="break-words whitespace-pre-line text-[13px] leading-relaxed text-slate-800">
                    {{ form.message }}
                  </p>
                  <p v-else class="text-xs italic text-slate-400">
                    {{ $t('fbPost.previewPlaceholder') }}
                  </p>
                </div>

                <!-- Optional Link Preview Bar -->
                <a
                  v-if="showPreviewLink"
                  :href="form.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-indigo-700 transition hover:bg-indigo-50/70"
                >
                  <span class="truncate font-medium">{{ form.link }}</span>
                  <ExternalLink class="h-3.5 w-3.5 shrink-0" />
                </a>

                <!-- Single Media Preview (Photo or Video) -->
                <div v-if="selectedImages.length === 1" class="max-h-72 overflow-hidden border-t border-slate-100 bg-slate-900">
                  <video
                    v-if="isVideoMedia(selectedImages[0]!)"
                    :src="selectedImages[0]"
                    controls
                    playsinline
                    class="h-full max-h-72 w-full bg-black object-contain"
                  />
                  <img
                    v-else
                    :src="selectedImages[0]"
                    :alt="$t('fbPost.livePreviewTitle')"
                    class="h-full max-h-72 w-full bg-slate-100 object-cover"
                  >
                </div>

                <!-- Multi Photo Grid Preview -->
                <div
                  v-else-if="selectedImages.length > 1"
                  class="grid grid-cols-2 gap-0.5 border-t border-slate-100 bg-slate-200"
                >
                  <div
                    v-for="(mediaUrl, idx) in selectedImages.slice(0, 4)"
                    :key="`preview-${idx}`"
                    class="relative aspect-square overflow-hidden bg-slate-100"
                  >
                    <template v-if="isVideoMedia(mediaUrl)">
                      <video
                        :src="mediaUrl"
                        muted
                        playsinline
                        preload="metadata"
                        class="h-full w-full bg-slate-900 object-cover"
                      />
                      <span class="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/25">
                        <Play class="h-7 w-7 fill-white text-white drop-shadow" />
                      </span>
                    </template>
                    <img
                      v-else
                      :src="mediaUrl"
                      :alt="`${$t('tgPost.previewLabel')} ${idx + 1}`"
                      class="h-full w-full object-cover"
                    >
                    <div
                      v-if="idx === 3 && selectedImages.length > 4"
                      class="absolute inset-0 flex items-center justify-center bg-slate-900/55 text-lg font-bold text-white"
                    >
                      +{{ selectedImages.length - 4 }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Modal Footer inside Right Column -->
            <div class="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-5 py-4">
              <button
                type="button"
                class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                @click="closeModal"
              >
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="!canSubmit"
              >
                <Send class="h-4 w-4" />
                <span>{{ isPublishing ? $t('fbPost.publishing') : $t('fbPost.publishToFacebook') }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Old Post Preview Modal -->
    <PostPreviewModal
      :open="Boolean(previewSummary)"
      platform="facebook"
      :title="previewSummary?.product_name ?? ''"
      :subtitle="previewSummary ? $t('fbPost.logNumber', { id: previewSummary.id }) : ''"
      :author-title="previewSummary?.page_name || previewSummary?.page_id || $t('fbPost.pageFallback')"
      :message="previewSummary?.message ?? ''"
      :media="previewMedia"
      :loading="isLoadingPreview"
      :error="previewError"
      :status="previewSummary?.status ?? 'sent'"
      :external-id="previewSummary?.facebook_post_id ?? null"
      :sent-at="previewSummary?.sent_at ?? previewSummary?.created_at ?? null"
      :link="previewSummary?.link ?? null"
      :likes-count="previewSummary?.likes_count"
      :comments-count="previewSummary?.comments_count"
      :shares-count="previewSummary?.shares_count"
      :sell-stats="previewSummary?.sell_stats"
      :show-reuse="true"
      @close="closePreviewModal"
      @reuse="reuseFromPreview"
    />

    <!-- Engagement, Sells & Comments Modal -->
    <FacebookEngagementModal
      :open="Boolean(engagementPost)"
      :post="engagementPost"
      @close="engagementPostId = null"
    />

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('tgPost.deleteLogTitle')"
      :message="$t('fbPost.deleteLogMsg', { id: pendingDelete?.id ?? '', name: pendingDelete?.product_name ?? '' })"
      :confirm-text="$t('common.delete')"
      :cancel-text="$t('common.cancel')"
      variant="danger"
      @confirm="confirmDeletePost"
      @cancel="pendingDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  Eye,
  ImageOff,
  ImagePlus,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Settings,
  Share2,
  ThumbsUp,
  Trash2,
  Upload,
  Video,
  X,
} from '@lucide/vue'
import type { FacebookPostRecord } from '~/composables/useFacebookPosts'
import type { ProductDTO } from '~/composables/useProducts'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t, locale } = useI18n()

useHead(() => ({
  title: t('fbPost.pageTitle'),
}))

const {
  settings: facebookSettings,
  isLoading: isLoadingSettings,
  fetchFacebookSettings,
} = useFacebookSettings()

const {
  products,
  isLoading: isLoadingProducts,
  fetchProducts,
} = useProducts()

const { fetchUnitTypes, findUnitTypeById } = useUnitTypes()

const {
  posts,
  isLoading: isLoadingPosts,
  fetchFacebookPosts,
  fetchFacebookPostDetail,
  publishToFacebook,
  retryFacebookPost,
  deleteFacebookPost,
  syncFacebookPagePosts,
} = useFacebookPosts()

const isPageLoading = computed(
  () => isLoadingSettings.value || isLoadingProducts.value || isLoadingPosts.value,
)
const isSyncingPage = ref(false)

const pageError = ref('')
const pageSuccess = ref('')
const modalError = ref('')
const isModalOpen = ref(false)
const isPublishing = ref(false)
const busyPostId = ref<number | null>(null)

const activePages = computed(() => facebookSettings.value.filter((item) => item.is_active))
const selectedSettingId = ref<number | null>(null)
const selectedProductIds = ref<number[]>([])
const productSearch = ref('')

const selectedPage = computed(
  () => activePages.value.find((page) => page.id === selectedSettingId.value) ?? null,
)

const filteredCatalogProducts = computed(() => {
  const q = productSearch.value.toLowerCase()
  if (!q) return products.value
  return products.value.filter(
    (prod) =>
      prod.name.toLowerCase().includes(q) ||
      prod.category_name.toLowerCase().includes(q) ||
      String(prod.id).includes(q),
  )
})

const selectedProducts = computed(() => {
  const map = new Map(products.value.map((p) => [p.id, p]))
  return selectedProductIds.value
    .map((id) => map.get(id))
    .filter((p): p is ProductDTO => Boolean(p))
})

const customUploadedImages = ref<Array<{ url: string; label: string }>>([])
const localImageInputRef = ref<HTMLInputElement | null>(null)
const localVideoInputRef = ref<HTMLInputElement | null>(null)
const isDraggingImages = ref(false)
const uploadImageError = ref('')

function isVideoMedia(url: string): boolean {
  const trimmed = url.trim()
  if (trimmed.startsWith('data:video/')) return true
  return /\.(mp4|mov|webm|m4v|mkv)(\?|#|$)/i.test(trimmed)
}

const availableImages = computed<Array<{ url: string; label: string; isLocal?: boolean }>>(() => {
  const seen = new Set<string>()
  const list: Array<{ url: string; label: string; isLocal?: boolean }> = []

  for (const prod of selectedProducts.value) {
    if (prod.image && !seen.has(prod.image)) {
      seen.add(prod.image)
      list.push({ url: prod.image, label: t('tgPost.mainImageLabel', { name: prod.name }) })
    }
    for (const opt of prod.option) {
      for (const sub of opt.product_items) {
        if (sub.image && !seen.has(sub.image)) {
          seen.add(sub.image)
          list.push({ url: sub.image, label: `${prod.name} — ${opt.name}: ${sub.name}` })
        }
      }
    }
  }

  for (const custom of customUploadedImages.value) {
    if (!seen.has(custom.url)) {
      seen.add(custom.url)
      list.push({ url: custom.url, label: custom.label, isLocal: true })
    }
  }

  return list
})

const selectedImages = ref<string[]>([])
const hasManualMessageEdit = ref(false)

const templateOptions = reactive({
  includeCategory: true,
  includeDiscount: true,
  includeUnit: true,
  includeVariants: true,
  includeFooter: true,
})

const form = reactive({
  message: '',
  link: '',
})

const hasInvalidMediaMix = computed(
  () =>
    selectedImages.value.length > 1 &&
    selectedImages.value.some((url) => isVideoMedia(url)),
)

const previewMediaBadgeLabel = computed(() => {
  if (selectedImages.value.length === 0) return t('postPreview.textPost')
  if (selectedImages.value.length === 1) {
    return isVideoMedia(selectedImages.value[0]!)
      ? t('postPreview.singleVideo')
      : t('postPreview.singlePhoto')
  }
  const videoCount = selectedImages.value.filter((u) => isVideoMedia(u)).length
  const photoCount = selectedImages.value.length - videoCount
  const parts: string[] = []
  if (photoCount > 0) parts.push(t('postPreview.photoCount', { count: photoCount }))
  if (videoCount > 0) parts.push(t('postPreview.videoCount', { count: videoCount }))
  return t('tgPost.albumBadge', { parts: parts.join(', ') })
})

const showPreviewLink = computed(() => /^https?:\/\//i.test(form.link.trim()))

const canSubmit = computed(
  () =>
    Boolean(selectedSettingId.value) &&
    selectedProductIds.value.length > 0 &&
    Boolean(form.message.trim()) &&
    !hasInvalidMediaMix.value &&
    !isPublishing.value,
)

const pageInitials = computed(() => {
  const name = selectedPage.value?.page_name || selectedPage.value?.name || 'FB'
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
})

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

function formatSingleProductMessage(prod: ProductDTO, indexPrefix = ''): string[] {
  const lines: string[] = []
  const finalPrice = formatCurrency(discountedPrice(prod.price, prod.discount))
  const basePrice = formatCurrency(prod.price)
  const unit = prod.unittype_id ? findUnitTypeById(prod.unittype_id) : undefined

  lines.push(`${indexPrefix}✨ ${prod.name}`)

  if (templateOptions.includeCategory && prod.category_name) {
    lines.push(`${t('tgPost.tplCategory')} ${prod.category_name}`)
  }

  if (templateOptions.includeDiscount && prod.discount > 0) {
    lines.push(
      t('fbPost.tplPriceDiscount', {
        final: finalPrice,
        base: basePrice,
        discount: prod.discount,
      }),
    )
  } else {
    lines.push(t('fbPost.tplPrice', { final: finalPrice }))
  }

  if (templateOptions.includeUnit && unit) {
    lines.push(
      t('tgPost.tplUnit', {
        unit: unit.name,
        count: unit.item,
        item:
          unit.item_name ||
          (unit.item === 1 ? t('tgPost.tplItemSingular') : t('tgPost.tplItemPlural')),
      }),
    )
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

  return lines
}

function buildMessageFromProducts(): string {
  if (selectedProducts.value.length === 0) return ''

  const blocks: string[] = []
  const multi = selectedProducts.value.length > 1

  selectedProducts.value.forEach((prod, index) => {
    const prefix = multi ? `${index + 1}. ` : ''
    blocks.push(formatSingleProductMessage(prod, prefix).join('\n'))
  })

  if (templateOptions.includeFooter && selectedPage.value?.default_footer) {
    blocks.push(selectedPage.value.default_footer)
  }

  return blocks.join('\n\n')
}

function syncImagesFromSelectedProducts() {
  const validSet = new Set(availableImages.value.map((item) => item.url))
  const kept = selectedImages.value.filter((url) => validSet.has(url))
  const next = [...kept]

  for (const prod of selectedProducts.value) {
    if (next.length >= 10) break
    if (prod.image && !next.includes(prod.image)) {
      next.push(prod.image)
    }
  }

  selectedImages.value = next.slice(0, 10)
}

function isProductSelected(id: number): boolean {
  return selectedProductIds.value.includes(id)
}

function toggleProductSelection(id: number) {
  const idx = selectedProductIds.value.indexOf(id)
  if (idx !== -1) {
    selectedProductIds.value.splice(idx, 1)
  } else {
    selectedProductIds.value.push(id)
  }
  syncImagesFromSelectedProducts()
  if (!hasManualMessageEdit.value) {
    form.message = buildMessageFromProducts()
  }
}

function selectAllFilteredProducts() {
  const existing = new Set(selectedProductIds.value)
  for (const prod of filteredCatalogProducts.value) {
    if (!existing.has(prod.id)) {
      selectedProductIds.value.push(prod.id)
      existing.add(prod.id)
    }
  }
  syncImagesFromSelectedProducts()
  if (!hasManualMessageEdit.value) {
    form.message = buildMessageFromProducts()
  }
}

function clearSelectedProducts() {
  selectedProductIds.value = []
  syncImagesFromSelectedProducts()
  if (!hasManualMessageEdit.value) {
    form.message = ''
  }
}

function triggerLocalImagePicker() {
  localImageInputRef.value?.click()
}

function triggerLocalVideoPicker() {
  localVideoInputRef.value?.click()
}

function readLocalImageFiles(files: FileList | File[]) {
  uploadImageError.value = ''
  const maxImageBytes = 5 * 1024 * 1024
  const maxVideoBytes = 45 * 1024 * 1024

  for (const file of Array.from(files)) {
    const isImage = file.type.startsWith('image/')
    const isVideo =
      file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(file.name)

    if (!isImage && !isVideo) {
      uploadImageError.value = t('tgPost.errUnsupportedFile', { name: file.name })
      continue
    }
    const maxBytes = isVideo ? maxVideoBytes : maxImageBytes
    if (file.size > maxBytes) {
      uploadImageError.value = isVideo
        ? t('tgPost.errVideoLimit', { name: file.name })
        : t('tgPost.errImageLimit', { name: file.name })
      continue
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      const dataUrl = reader.result
      if (!customUploadedImages.value.some((item) => item.url === dataUrl)) {
        customUploadedImages.value.push({ url: dataUrl, label: file.name })
      }
      if (!selectedImages.value.includes(dataUrl)) {
        if (isVideo) {
          selectedImages.value = [dataUrl]
          return
        }
        if (selectedImages.value.some((u) => isVideoMedia(u))) {
          uploadImageError.value = t('fbPost.errDeselectVideo')
          return
        }
        if (selectedImages.value.length < 10) {
          selectedImages.value.push(dataUrl)
        } else {
          uploadImageError.value = t('fbPost.errMax10Photos')
        }
      }
    }
    reader.onerror = () => {
      uploadImageError.value = t('tgPost.errReadFile', { name: file.name })
    }
    reader.readAsDataURL(file)
  }
}

function handleLocalImagesChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files?.length) {
    readLocalImageFiles(input.files)
  }
  input.value = ''
}

function handleLocalImagesDrop(event: DragEvent) {
  isDraggingImages.value = false
  if (event.dataTransfer?.files?.length) {
    readLocalImageFiles(event.dataTransfer.files)
  }
}

function removeLocalImage(url: string) {
  customUploadedImages.value = customUploadedImages.value.filter((item) => item.url !== url)
  selectedImages.value = selectedImages.value.filter((item) => item !== url)
}

function regenerateMessage() {
  hasManualMessageEdit.value = false
  form.message = buildMessageFromProducts()
}

function selectAllProductImages() {
  selectedImages.value = availableImages.value
    .filter((item) => !isVideoMedia(item.url))
    .slice(0, 10)
    .map((item) => item.url)
}

function toggleImageSelection(url: string) {
  const idx = selectedImages.value.indexOf(url)
  if (idx !== -1) {
    selectedImages.value.splice(idx, 1)
    return
  }
  if (selectedImages.value.length >= 10) return
  selectedImages.value.push(url)
}

watch(
  activePages,
  (pages) => {
    if (pages.length === 0) {
      selectedSettingId.value = null
      return
    }
    if (!pages.some((p) => p.id === selectedSettingId.value)) {
      const def = pages.find((p) => p.is_default) ?? pages[0]
      selectedSettingId.value = def?.id ?? null
    }
  },
  { immediate: true },
)

watch(
  [() => ({ ...templateOptions }), selectedPage, locale],
  () => {
    if (!hasManualMessageEdit.value && selectedProducts.value.length > 0) {
      form.message = buildMessageFromProducts()
    }
  },
  { deep: true },
)

function openCreateModal() {
  modalError.value = ''
  uploadImageError.value = ''
  productSearch.value = ''
  customUploadedImages.value = []
  if (localImageInputRef.value) localImageInputRef.value.value = ''
  if (localVideoInputRef.value) localVideoInputRef.value.value = ''
  hasManualMessageEdit.value = false
  form.link = ''

  const defaultProdId = products.value[0]?.id
  selectedProductIds.value = defaultProdId !== undefined ? [defaultProdId] : []
  syncImagesFromSelectedProducts()
  form.message = buildMessageFromProducts()
  isModalOpen.value = true
}

function openReuseModal(item: FacebookPostRecord) {
  modalError.value = ''
  uploadImageError.value = ''
  productSearch.value = ''
  customUploadedImages.value = []
  if (localImageInputRef.value) localImageInputRef.value.value = ''
  if (localVideoInputRef.value) localVideoInputRef.value.value = ''
  if (item.facebook_setting_id && activePages.value.some((p) => p.id === item.facebook_setting_id)) {
    selectedSettingId.value = item.facebook_setting_id
  }

  const validIds = (
    item.product_ids?.length ? item.product_ids : item.product_id ? [item.product_id] : []
  ).filter((id) => products.value.some((p) => p.id === id))
  selectedProductIds.value = validIds
  syncImagesFromSelectedProducts()
  hasManualMessageEdit.value = true
  form.message = item.message
  form.link = item.link ?? ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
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

async function loadAll() {
  pageError.value = ''
  try {
    await Promise.all([
      fetchFacebookSettings(),
      fetchProducts(),
      fetchUnitTypes(),
      fetchFacebookPosts(),
    ])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbPost.errLoadAll'))
  }
}

onMounted(loadAll)

async function handlePublish() {
  if (!canSubmit.value || !selectedSettingId.value) return
  modalError.value = ''
  pageError.value = ''
  pageSuccess.value = ''
  isPublishing.value = true

  try {
    const result = await publishToFacebook({
      product_ids: [...selectedProductIds.value],
      facebook_setting_id: selectedSettingId.value,
      message: form.message,
      images: [...selectedImages.value],
      link: form.link || null,
    })

    const postPart = result.facebook_post_id
      ? t('fbPost.postIdSuffix', { id: result.facebook_post_id })
      : ''
    pageSuccess.value = t('fbPost.msgPublished', {
      product: result.product_name,
      page: result.page_name || result.page_id,
      postPart,
    })
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('fbPost.errPublish'))
    await fetchFacebookPosts().catch(() => {})
  } finally {
    isPublishing.value = false
  }
}

// Post History Filtering & Actions
const historySearch = ref('')
const historyStatusFilter = ref<'all' | 'sent' | 'failed'>('all')
const historyTabs = computed<Array<{ label: string; value: 'all' | 'sent' | 'failed' }>>(() => [
  { label: t('common.all'), value: 'all' },
  { label: t('common.sent'), value: 'sent' },
  { label: t('common.failed'), value: 'failed' },
])

const filteredPosts = computed(() => {
  const q = historySearch.value.toLowerCase()
  return posts.value.filter((item) => {
    if (historyStatusFilter.value !== 'all' && item.status !== historyStatusFilter.value) {
      return false
    }
    if (!q) return true
    return (
      item.product_name.toLowerCase().includes(q) ||
      item.page_id.toLowerCase().includes(q) ||
      (item.page_name?.toLowerCase().includes(q) ?? false) ||
      item.message.toLowerCase().includes(q)
    )
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedPosts,
  resetPage,
} = usePagination(filteredPosts)

watch([historySearch, historyStatusFilter], resetPage)

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(locale.value === 'km' ? 'km-KH' : 'en-US')
}

async function handleSyncPageFeed() {
  pageError.value = ''
  pageSuccess.value = ''
  isSyncingPage.value = true
  try {
    const res = await syncFacebookPagePosts(selectedSettingId.value ?? undefined)
    pageSuccess.value = t('fbPost.msgSyncedFeed', {
      synced: res.synced,
      imported: res.imported,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbPost.errSyncFeed'))
  } finally {
    isSyncingPage.value = false
  }
}

async function handleRetry(item: FacebookPostRecord) {
  pageError.value = ''
  pageSuccess.value = ''
  busyPostId.value = item.id
  try {
    const res = await retryFacebookPost(item.id)
    const postPart = res.facebook_post_id
      ? t('fbPost.postIdSuffix', { id: res.facebook_post_id })
      : ''
    pageSuccess.value = t('fbPost.msgPublished', {
      product: res.product_name,
      page: res.page_name || res.page_id,
      postPart,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('fbPost.errRetry'))
    await fetchFacebookPosts().catch(() => {})
  } finally {
    busyPostId.value = null
  }
}

const pendingDelete = ref<FacebookPostRecord | null>(null)
const engagementPostId = ref<number | null>(null)
const engagementPost = computed(
  () => posts.value.find((item) => item.id === engagementPostId.value) ?? null,
)

function openEngagementModal(item: FacebookPostRecord) {
  engagementPostId.value = item.id
}

const previewSummary = ref<FacebookPostRecord | null>(null)
const previewMedia = ref<string[]>([])
const isLoadingPreview = ref(false)
const previewError = ref('')

async function openPreviewModal(item: FacebookPostRecord) {
  previewSummary.value = item
  previewMedia.value = []
  previewError.value = ''
  isLoadingPreview.value = true

  try {
    const detail = await fetchFacebookPostDetail(item.id)
    previewSummary.value = detail
    previewMedia.value = detail.images ?? []
  } catch (err: unknown) {
    previewError.value = extractApiError(err, t('tgPost.errLoadPreview'))
  } finally {
    isLoadingPreview.value = false
  }
}

function closePreviewModal() {
  previewSummary.value = null
  previewMedia.value = []
  previewError.value = ''
}

function reuseFromPreview() {
  const target = previewSummary.value
  const media = [...previewMedia.value]
  closePreviewModal()
  if (!target) return
  openReuseModal(target)
  const productUrlSet = new Set(availableImages.value.map((i) => i.url))
  for (const [idx, mediaUrl] of media.entries()) {
    if (!productUrlSet.has(mediaUrl)) {
      customUploadedImages.value.push({
        url: mediaUrl,
        label: t('tgPost.savedMediaLabel', { index: idx + 1 }),
      })
    }
  }
  if (media.length > 0) {
    selectedImages.value = media.slice(0, 10)
  }
}

function requestDeletePost(item: FacebookPostRecord) {
  pendingDelete.value = item
}

async function confirmDeletePost() {
  if (!pendingDelete.value) return
  const target = pendingDelete.value
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await deleteFacebookPost(target.id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgPost.errDeleteLog'))
  } finally {
    pendingDelete.value = null
  }
}
</script>
