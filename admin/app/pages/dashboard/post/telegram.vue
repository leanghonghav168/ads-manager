<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('tgPost.heading') }}
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ $t('tgPost.subheading') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <NuxtLink
          to="/dashboard/post/telegram_chat"
          class="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 shadow-xs transition hover:bg-sky-100"
        >
          <MessageCircle class="h-4 w-4" />
          <span>{{ $t('nav.telegramChat') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/dashboard/settings/telegram"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <Settings class="h-4 w-4" />
          <span>{{ $t('tgPost.botSettingsBtn') }}</span>
        </NuxtLink>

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
          <span>{{ $t('tgPost.newPostBtn') }}</span>
        </button>
      </div>
    </div>

    <!-- Missing Active Bot Warning -->
    <div
      v-if="!isLoadingSettings && activeChannels.length === 0"
      class="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div class="flex items-start gap-3">
        <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p class="text-sm font-bold text-amber-900">{{ $t('tgPost.noBotTitle') }}</p>
          <p class="mt-0.5 text-xs text-amber-800">
            {{ $t('tgPost.noBotHint') }}
          </p>
        </div>
      </div>

      <NuxtLink
        to="/dashboard/settings/telegram"
        class="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700 sm:self-auto"
      >
        <span>{{ $t('tgPost.configureBotBtn') }}</span>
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
              <th class="px-4 py-3.5">{{ $t('tgPost.colChannel') }}</th>
              <th class="px-4 py-3.5">{{ $t('tgPost.colCaption') }}</th>
              <th class="w-24 px-4 py-3.5">{{ $t('tgPost.colMedia') }}</th>
              <th class="w-44 px-4 py-3.5">{{ $t('tgPost.colStatus') }}</th>
              <th class="w-36 px-5 py-3.5 text-right">{{ $t('common.actions') }}</th>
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
                <p class="font-mono text-xs font-semibold text-slate-800">{{ item.channel_id }}</p>
                <p v-if="item.channel_title" class="text-[11px] text-slate-500">{{ item.channel_title }}</p>
              </td>

              <td class="px-4 py-3.5">
                <p class="max-w-xs truncate text-xs text-slate-600" :title="item.caption">
                  {{ stripFormatting(item.caption) }}
                </p>
              </td>

              <td class="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                {{ item.image_count }}
              </td>

              <td class="px-4 py-3.5">
                <div v-if="item.status === 'sent'" class="space-y-0.5">
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {{ $t('common.sent') }}
                    <span v-if="item.telegram_message_id" class="font-mono text-[10px]">
                      #{{ item.telegram_message_id }}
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
                <p class="text-sm font-medium text-slate-600">{{ $t('tgPost.emptyTitle') }}</p>
                <p class="mt-1 text-xs text-slate-400">
                  {{ $t('tgPost.emptyHint') }}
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
      aria-labelledby="telegram-post-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <!-- Modal Header -->
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="telegram-post-modal-title" class="text-lg font-bold text-slate-900">
              {{ $t('tgPost.newPostBtn') }}
            </h2>
            <p class="text-xs text-slate-500">
              {{ $t('tgPost.modalSubtitle') }}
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
          <!-- Left Side: Channel, Multi-Product Picker, Photos, Caption -->
          <div class="min-h-0 space-y-5 overflow-y-auto p-6 lg:col-span-7 lg:border-r lg:border-slate-200">
            <div
              v-if="modalError"
              class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              role="alert"
            >
              {{ modalError }}
            </div>

            <!-- Target Channel & Parse Mode -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label for="post-channel" class="block text-sm font-semibold text-slate-700">
                  {{ $t('tgPost.channelLabel') }}
                </label>
                <select
                  id="post-channel"
                  v-model="selectedSettingId"
                  required
                  class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  <option :value="null" disabled>{{ $t('tgPost.selectChannelPlaceholder') }}</option>
                  <option v-for="ch in activeChannels" :key="ch.id" :value="ch.id">
                    {{ ch.name }} ({{ ch.channel_title || ch.channel_id }}){{ ch.is_default ? ' ★' : '' }}
                  </option>
                </select>
              </div>

              <div>
                <label for="post-parse-mode" class="block text-sm font-semibold text-slate-700">
                  {{ $t('tgPost.parseModeLabel') }}
                </label>
                <select
                  id="post-parse-mode"
                  v-model="selectedParseMode"
                  class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                  <option value="HTML">HTML</option>
                  <option value="MarkdownV2">MarkdownV2</option>
                </select>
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

            <!-- Media Picker (Photos & Videos) across selected products + local uploads -->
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
                multiple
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

              <p v-if="uploadImageError" class="text-[11px] font-medium text-red-600">
                {{ uploadImageError }}
              </p>
              <p v-else class="text-[11px] text-slate-400">
                {{ $t('tgPost.mediaFormatHint') }}
              </p>
            </div>

            <!-- Caption Template Options -->
            <div v-if="selectedProducts.length > 0" class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {{ $t('tgPost.autoFillFields') }}
                </span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  @click="regenerateCaption"
                >
                  <RefreshCw class="h-3 w-3" />
                  <span>{{ $t('tgPost.regenerateCaption') }}</span>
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
                  <span>{{ $t('tgPost.fieldBotFooter') }}</span>
                </label>
              </div>
            </div>

            <!-- Caption Editor -->
            <div>
              <div class="flex items-center justify-between">
                <label for="post-caption" class="block text-sm font-semibold text-slate-700">
                  {{ $t('tgPost.captionLabel') }}
                </label>
                <span
                  class="text-xs font-semibold tabular-nums"
                  :class="isCaptionTooLong ? 'text-red-600' : 'text-slate-400'"
                >
                  {{ form.caption.length }} / {{ maxCaptionLength }}
                </span>
              </div>

              <textarea
                id="post-caption"
                v-model="form.caption"
                rows="6"
                required
                :placeholder="$t('tgPost.captionPlaceholder')"
                class="mt-1 w-full rounded-xl border px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none focus:ring-2"
                :class="
                  isCaptionTooLong
                    ? 'border-red-400 focus:border-red-600 focus:ring-red-600/15'
                    : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
                "
                @input="hasManualCaptionEdit = true"
              />
              <p class="mt-1 text-[11px] text-slate-500">
                <template v-if="selectedParseMode === 'HTML'">
                  {{ $t('tgPost.htmlTagsHint') }}
                  <code class="rounded bg-slate-100 px-1">&lt;b&gt;bold&lt;/b&gt;</code>,
                  <code class="rounded bg-slate-100 px-1">&lt;s&gt;strike&lt;/s&gt;</code>,
                  <code class="rounded bg-slate-100 px-1">&lt;i&gt;italic&lt;/i&gt;</code>.
                </template>
                <template v-else>
                  {{ $t('tgPost.mdFormattingHint') }}
                  <code class="rounded bg-slate-100 px-1">*bold*</code>,
                  <code class="rounded bg-slate-100 px-1">~strike~</code>,
                  <code class="rounded bg-slate-100 px-1">_italic_</code>
                  {{ $t('tgPost.mdEscapedNote') }}
                </template>
                <span v-if="isCaptionTooLong" class="ml-1 font-semibold text-red-600">
                  {{ $t('tgPost.exceedsLimit', { max: maxCaptionLength }) }}
                </span>
              </p>
            </div>

            <!-- Optional Inline Button -->
            <div class="rounded-xl border border-slate-200 p-3.5">
              <p class="text-sm font-semibold text-slate-700">
                {{ $t('tgPost.inlineButtonTitle') }}
                <span class="font-normal text-slate-400">({{ $t('common.optional') }})</span>
              </p>
              <p class="text-xs text-slate-500">
                {{
                  selectedImages.length > 1
                    ? $t('tgPost.inlineButtonUnavailable')
                    : $t('tgPost.inlineButtonHint')
                }}
              </p>

              <!-- Free Non-Premium Chat Link Presets -->
              <div
                v-if="selectedImages.length <= 1 && (selectedChannelBotUrl || connectedPersonalChatUrl)"
                class="mt-2 flex flex-wrap items-center gap-1.5"
              >
                <button
                  v-if="connectedPersonalChatUrl"
                  type="button"
                  class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                  @click="applyChatButtonPreset(connectedPersonalChatUrl)"
                >
                  {{ $t('tgPost.presetPersonalChatBtn', { handle: connectedPersonalHandle }) }}
                </button>
                <button
                  v-if="selectedChannelBotUrl"
                  type="button"
                  class="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100"
                  @click="applyChatButtonPreset(selectedChannelBotUrl)"
                >
                  {{ $t('tgPost.presetBotChatBtn') }}
                </button>
              </div>

              <div class="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  v-model.trim="form.button_text"
                  type="text"
                  :disabled="selectedImages.length > 1"
                  :placeholder="$t('tgPost.buttonLabelPlaceholder')"
                  :aria-label="$t('tgPost.buttonLabelPlaceholder')"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                <input
                  v-model.trim="form.button_url"
                  type="url"
                  :disabled="selectedImages.length > 1"
                  :placeholder="$t('tgPost.buttonUrlPlaceholder')"
                  :aria-label="$t('tgPost.buttonUrlPlaceholder')"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
              </div>
            </div>
          </div>

          <!-- Right Side: Live Telegram Channel Preview -->
          <div class="flex min-h-0 flex-col bg-slate-50/70 lg:col-span-5">
            <div class="min-h-0 flex-1 overflow-y-auto p-5">
              <div class="mb-3 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <Eye class="h-4 w-4 text-indigo-600" />
                  <h3 class="text-sm font-bold text-slate-900">{{ $t('tgPost.livePreviewTitle') }}</h3>
                </div>
                <span class="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                  {{ previewMediaBadgeLabel }}
                </span>
              </div>

              <!-- Telegram Mock Chat Canvas -->
              <div class="overflow-hidden rounded-2xl border border-slate-200 bg-[#e6ebee] shadow-xs">
                <!-- Channel Header -->
                <div class="flex items-center gap-3 border-b border-slate-200/80 bg-white px-4 py-2.5">
                  <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">
                    {{ channelInitials }}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-bold text-slate-900">
                      {{ selectedChannel?.channel_title || selectedChannel?.name || $t('tgPost.channelFallback') }}
                    </p>
                    <p class="truncate text-[11px] text-slate-500">
                      {{ selectedChannel?.channel_id || '@channel' }}
                      <span v-if="selectedChannel?.bot_username"> · {{ $t('tgPost.viaBot', { bot: selectedChannel.bot_username }) }}</span>
                    </p>
                  </div>
                </div>

                <!-- Message Bubble -->
                <div class="p-4">
                  <div class="overflow-hidden rounded-2xl rounded-tl-sm bg-white shadow-sm">
                    <!-- Single Media Preview (Photo or Video) -->
                    <div v-if="selectedImages.length === 1" class="max-h-64 overflow-hidden bg-slate-900">
                      <video
                        v-if="isVideoMedia(selectedImages[0]!)"
                        :src="selectedImages[0]"
                        controls
                        playsinline
                        class="h-full max-h-64 w-full bg-black object-contain"
                      />
                      <img
                        v-else
                        :src="selectedImages[0]"
                        :alt="$t('tgPost.livePreviewTitle')"
                        class="h-full max-h-64 w-full bg-slate-100 object-cover"
                      >
                    </div>

                    <!-- Multi Media Grid Preview -->
                    <div
                      v-else-if="selectedImages.length > 1"
                      class="grid grid-cols-2 gap-0.5 bg-slate-200"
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

                    <!-- Caption Preview -->
                    <div class="space-y-2 p-3.5">
                      <!-- eslint-disable-next-line vue/no-v-html -->
                      <div
                        v-if="form.caption"
                        class="break-words text-[13px] leading-relaxed text-slate-800 [&_a]:text-sky-600 [&_a]:underline [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_s]:text-slate-400"
                        v-html="renderedCaptionPreview"
                      />
                      <p v-else class="text-xs italic text-slate-400">
                        {{ $t('tgPost.previewPlaceholder') }}
                      </p>

                      <div class="flex items-center justify-end gap-1.5 text-[10px] text-slate-400">
                        <Eye class="h-3 w-3" />
                        <span>{{ $t('tgPost.previewLabel') }}</span>
                        <span>·</span>
                        <span>{{ previewTime }}</span>
                      </div>
                    </div>
                  </div>

                  <!-- Inline Keyboard Button Preview -->
                  <a
                    v-if="showPreviewButton"
                    :href="form.button_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900/75 px-4 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-slate-900/90"
                  >
                    <span>{{ form.button_text }}</span>
                    <ExternalLink class="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>

            <!-- Modal Footer inside Right Column (Bottom Bar across modal) -->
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
                <span>{{ isPublishing ? $t('tgPost.sending') : $t('tgPost.sendToTelegram') }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Old Post Preview Modal -->
    <PostPreviewModal
      :open="Boolean(previewSummary)"
      platform="telegram"
      :title="previewSummary?.product_name ?? ''"
      :subtitle="previewSummary ? $t('tgPost.logSubtitle', { channel: previewSummary.channel_id, id: previewSummary.id }) : ''"
      :author-title="previewSummary?.channel_title || previewSummary?.channel_id || $t('tgPost.channelFallback')"
      :message="previewSummary?.caption ?? ''"
      :media="previewMedia"
      :loading="isLoadingPreview"
      :error="previewError"
      :status="previewSummary?.status ?? 'sent'"
      :external-id="previewSummary?.telegram_message_id ?? null"
      :sent-at="previewSummary?.sent_at ?? previewSummary?.created_at ?? null"
      :button-text="previewSummary?.button_text ?? null"
      :button-url="previewSummary?.button_url ?? null"
      :parse-mode="previewSummary?.parse_mode"
      :show-reuse="true"
      @close="closePreviewModal"
      @reuse="reuseFromPreview"
    />

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      :title="$t('tgPost.deleteLogTitle')"
      :message="$t('tgPost.deleteLogMsg', { id: pendingDelete?.id ?? '', name: pendingDelete?.product_name ?? '' })"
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
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Settings,
  Trash2,
  Upload,
  Video,
  X,
} from '@lucide/vue'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t, locale } = useI18n()

useHead(() => ({
  title: t('tgPost.pageTitle'),
}))

const {
  settings: telegramSettings,
  isLoading: isLoadingSettings,
  fetchTelegramSettings,
} = useTelegramSettings()

const {
  products,
  isLoading: isLoadingProducts,
  fetchProducts,
} = useProducts()

const { fetchUnitTypes, findUnitTypeById } = useUnitTypes()

const {
  posts,
  isLoading: isLoadingPosts,
  fetchTelegramPosts,
  fetchTelegramPostDetail,
  publishToTelegram,
  retryTelegramPost,
  deleteTelegramPost,
} = useTelegramPosts()

const { personalAccounts, fetchPersonalAccounts } = useTelegramChat()

const isPageLoading = computed(
  () => isLoadingSettings.value || isLoadingProducts.value || isLoadingPosts.value,
)

const pageError = ref('')
const pageSuccess = ref('')
const modalError = ref('')
const isModalOpen = ref(false)
const isPublishing = ref(false)
const busyPostId = ref<number | null>(null)

const activeChannels = computed(() => telegramSettings.value.filter((item) => item.is_active))
const selectedSettingId = ref<number | null>(null)
const selectedParseMode = ref<TelegramParseMode>('HTML')
const selectedProductIds = ref<number[]>([])
const productSearch = ref('')

const selectedChannel = computed(
  () => activeChannels.value.find((ch) => ch.id === selectedSettingId.value) ?? null,
)

const selectedChannelBotUrl = computed(() => {
  const raw = selectedChannel.value?.bot_username
  if (!raw) return ''
  return `https://t.me/${raw.replace(/^@/, '')}`
})

const connectedPersonalHandle = computed(() => {
  const acc = personalAccounts.value.find((a) => a.username)
  return acc?.username ?? ''
})

const connectedPersonalChatUrl = computed(() => {
  if (!connectedPersonalHandle.value) return ''
  return `https://t.me/${connectedPersonalHandle.value.replace(/^@/, '')}`
})

function applyChatButtonPreset(url: string) {
  if (!form.button_text.trim()) {
    form.button_text = t('tgPost.defaultOrderBtnLabel')
  }
  form.button_url = url
}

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
const hasManualCaptionEdit = ref(false)

const templateOptions = reactive({
  includeCategory: true,
  includeDiscount: true,
  includeUnit: true,
  includeVariants: true,
  includeFooter: true,
})

const form = reactive({
  caption: '',
  button_text: '',
  button_url: '',
})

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

const maxCaptionLength = computed(() => (selectedImages.value.length > 0 ? 1024 : 4096))
const isCaptionTooLong = computed(() => form.caption.length > maxCaptionLength.value)

const showPreviewButton = computed(
  () =>
    selectedImages.value.length <= 1 &&
    Boolean(form.button_text.trim()) &&
    /^https?:\/\//i.test(form.button_url.trim()),
)

const canSubmit = computed(
  () =>
    Boolean(selectedSettingId.value) &&
    selectedProductIds.value.length > 0 &&
    Boolean(form.caption.trim()) &&
    !isCaptionTooLong.value &&
    !isPublishing.value,
)

const channelInitials = computed(() => {
  const name = selectedChannel.value?.channel_title || selectedChannel.value?.name || 'TG'
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
})

const previewTime = computed(() => {
  const now = new Date()
  return now.toLocaleTimeString(locale.value === 'km' ? 'km-KH' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })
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

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeMarkdownV2(text: string): string {
  return text.replace(/([_*[\]()~`>#+\-=|{}.!\\])/g, '\\$1')
}

function renderSafeTelegramHtml(raw: string): string {
  let html = escapeHtml(raw)
  const simpleTags = ['b', 'strong', 'i', 'em', 'u', 's', 'code', 'pre']
  for (const tag of simpleTags) {
    const openRe = new RegExp(`&lt;${tag}&gt;`, 'gi')
    const closeRe = new RegExp(`&lt;/${tag}&gt;`, 'gi')
    html = html.replace(openRe, `<${tag}>`).replace(closeRe, `</${tag}>`)
  }
  html = html.replace(
    /&lt;a\s+href=(?:&quot;|&#39;|"|')(https?:\/\/[^\s"'<>]+)(?:&quot;|&#39;|"|')\s*&gt;([\s\S]*?)&lt;\/a&gt;/gi,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>',
  )
  return html.replace(/\r?\n/g, '<br>')
}

function renderMarkdownV2Preview(raw: string): string {
  let text = escapeHtml(raw)
  text = text.replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, '$1')
  text = text
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
    .replace(/_([^_\n]+)_/g, '<em>$1</em>')
    .replace(/~([^~\n]+)~/g, '<s>$1</s>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
  return text.replace(/\r?\n/g, '<br>')
}

const renderedCaptionPreview = computed(() =>
  selectedParseMode.value === 'HTML'
    ? renderSafeTelegramHtml(form.caption)
    : renderMarkdownV2Preview(form.caption),
)

function stripFormatting(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatSingleProductCaption(prod: ProductDTO, isHtml: boolean, indexPrefix = ''): string[] {
  const lines: string[] = []
  const finalPrice = formatCurrency(discountedPrice(prod.price, prod.discount))
  const basePrice = formatCurrency(prod.price)
  const unit = prod.unittype_id ? findUnitTypeById(prod.unittype_id) : undefined

  const titleText = `${indexPrefix}${prod.name}`
  lines.push(isHtml ? `<b>${escapeHtml(titleText)}</b>` : `*${escapeMarkdownV2(titleText)}*`)

  const categoryPrefix = t('tgPost.tplCategory')
  if (templateOptions.includeCategory && prod.category_name) {
    lines.push(
      isHtml
        ? `${escapeHtml(categoryPrefix)} ${escapeHtml(prod.category_name)}`
        : `${escapeMarkdownV2(categoryPrefix)} ${escapeMarkdownV2(prod.category_name)}`,
    )
  }

  const pricePrefix = t('tgPost.tplPrice')
  if (templateOptions.includeDiscount && prod.discount > 0) {
    lines.push(
      isHtml
        ? `${escapeHtml(pricePrefix)} <b>${finalPrice}</b> <s>${basePrice}</s> (-${prod.discount}%)`
        : `${escapeMarkdownV2(pricePrefix)} *${escapeMarkdownV2(finalPrice)}* ~${escapeMarkdownV2(basePrice)}~ ${escapeMarkdownV2(`(-${prod.discount}%)`)}`,
    )
  } else {
    lines.push(
      isHtml
        ? `${escapeHtml(pricePrefix)} <b>${finalPrice}</b>`
        : `${escapeMarkdownV2(pricePrefix)} *${escapeMarkdownV2(finalPrice)}*`,
    )
  }

  if (templateOptions.includeUnit && unit) {
    const unitLine = t('tgPost.tplUnit', {
      unit: unit.name,
      count: unit.item,
      item:
        unit.item_name ||
        (unit.item === 1 ? t('tgPost.tplItemSingular') : t('tgPost.tplItemPlural')),
    })
    lines.push(isHtml ? escapeHtml(unitLine) : escapeMarkdownV2(unitLine))
  }

  if (templateOptions.includeVariants && prod.option.length > 0) {
    for (const opt of prod.option) {
      const itemsText = opt.product_items
        .map((sub) => `${sub.name} (${formatCurrency(sub.price)})`)
        .join(', ')
      if (itemsText) {
        const line = `• ${opt.name}: ${itemsText}`
        lines.push(isHtml ? escapeHtml(line) : escapeMarkdownV2(line))
      }
    }
  }

  return lines
}

function buildCaptionFromProducts(): string {
  if (selectedProducts.value.length === 0) return ''

  const isHtml = selectedParseMode.value === 'HTML'
  const blocks: string[] = []
  const multi = selectedProducts.value.length > 1

  selectedProducts.value.forEach((prod, index) => {
    const prefix = multi ? `${index + 1}. ` : ''
    blocks.push(formatSingleProductCaption(prod, isHtml, prefix).join('\n'))
  })

  if (templateOptions.includeFooter && selectedChannel.value?.default_footer) {
    blocks.push(
      isHtml
        ? escapeHtml(selectedChannel.value.default_footer)
        : escapeMarkdownV2(selectedChannel.value.default_footer),
    )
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
  if (!hasManualCaptionEdit.value) {
    form.caption = buildCaptionFromProducts()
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
  if (!hasManualCaptionEdit.value) {
    form.caption = buildCaptionFromProducts()
  }
}

function clearSelectedProducts() {
  selectedProductIds.value = []
  syncImagesFromSelectedProducts()
  if (!hasManualCaptionEdit.value) {
    form.caption = ''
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
        if (selectedImages.value.length < 10) {
          selectedImages.value.push(dataUrl)
        } else {
          uploadImageError.value = t('tgPost.errMax10Media')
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

function regenerateCaption() {
  hasManualCaptionEdit.value = false
  form.caption = buildCaptionFromProducts()
}

function selectAllProductImages() {
  selectedImages.value = availableImages.value.slice(0, 10).map((item) => item.url)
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
  activeChannels,
  (channels) => {
    if (channels.length === 0) {
      selectedSettingId.value = null
      return
    }
    if (!channels.some((c) => c.id === selectedSettingId.value)) {
      const def = channels.find((c) => c.is_default) ?? channels[0]
      selectedSettingId.value = def?.id ?? null
      if (def) {
        selectedParseMode.value = def.parse_mode
      }
    }
  },
  { immediate: true },
)

watch(selectedChannel, (channel) => {
  if (channel) {
    selectedParseMode.value = channel.parse_mode
  }
})

watch(
  [() => ({ ...templateOptions }), selectedChannel, selectedParseMode, locale],
  () => {
    if (!hasManualCaptionEdit.value && selectedProducts.value.length > 0) {
      form.caption = buildCaptionFromProducts()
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
  hasManualCaptionEdit.value = false
  form.button_text = ''
  form.button_url = ''

  if (selectedChannel.value) {
    selectedParseMode.value = selectedChannel.value.parse_mode
  }

  const defaultProdId = products.value[0]?.id
  selectedProductIds.value = defaultProdId !== undefined ? [defaultProdId] : []
  syncImagesFromSelectedProducts()
  form.caption = buildCaptionFromProducts()
  isModalOpen.value = true
}

function openReuseModal(item: TelegramPostRecord) {
  modalError.value = ''
  uploadImageError.value = ''
  productSearch.value = ''
  customUploadedImages.value = []
  if (localImageInputRef.value) localImageInputRef.value.value = ''
  if (localVideoInputRef.value) localVideoInputRef.value.value = ''
  if (item.telegram_setting_id && activeChannels.value.some((c) => c.id === item.telegram_setting_id)) {
    selectedSettingId.value = item.telegram_setting_id
  }
  selectedParseMode.value = item.parse_mode

  const validIds = (item.product_ids?.length ? item.product_ids : item.product_id ? [item.product_id] : []).filter(
    (id) => products.value.some((p) => p.id === id),
  )
  selectedProductIds.value = validIds
  syncImagesFromSelectedProducts()
  hasManualCaptionEdit.value = true
  form.caption = item.caption
  form.button_text = item.button_text ?? ''
  form.button_url = item.button_url ?? ''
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
      fetchTelegramSettings(),
      fetchPersonalAccounts().catch(() => {}),
      fetchProducts(),
      fetchUnitTypes(),
      fetchTelegramPosts(),
    ])
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgPost.errLoadAll'))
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
    const canAttachButton = selectedImages.value.length <= 1
    const result = await publishToTelegram({
      product_ids: [...selectedProductIds.value],
      telegram_setting_id: selectedSettingId.value,
      caption: form.caption,
      parse_mode: selectedParseMode.value,
      images: [...selectedImages.value],
      button_text: canAttachButton && form.button_text ? form.button_text : null,
      button_url: canAttachButton && form.button_url ? form.button_url : null,
    })

    const msgPart = result.telegram_message_id
      ? t('tgPost.msgIdSuffix', { id: result.telegram_message_id })
      : ''
    pageSuccess.value = t('tgPost.msgPublished', {
      product: result.product_name,
      channel: result.channel_title || result.channel_id,
      msgPart,
    })
    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, t('tgPost.errPublish'))
    await fetchTelegramPosts().catch(() => {})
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
      item.channel_id.toLowerCase().includes(q) ||
      (item.channel_title?.toLowerCase().includes(q) ?? false) ||
      item.caption.toLowerCase().includes(q)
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

async function handleRetry(item: TelegramPostRecord) {
  pageError.value = ''
  pageSuccess.value = ''
  busyPostId.value = item.id
  try {
    const res = await retryTelegramPost(item.id)
    const msgPart = res.telegram_message_id
      ? t('tgPost.msgIdSuffix', { id: res.telegram_message_id })
      : ''
    pageSuccess.value = t('tgPost.msgPublished', {
      product: res.product_name,
      channel: res.channel_title || res.channel_id,
      msgPart,
    })
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgPost.errRetry'))
    await fetchTelegramPosts().catch(() => {})
  } finally {
    busyPostId.value = null
  }
}

const pendingDelete = ref<TelegramPostRecord | null>(null)
const previewSummary = ref<TelegramPostRecord | null>(null)
const previewMedia = ref<string[]>([])
const isLoadingPreview = ref(false)
const previewError = ref('')

async function openPreviewModal(item: TelegramPostRecord) {
  previewSummary.value = item
  previewMedia.value = []
  previewError.value = ''
  isLoadingPreview.value = true

  try {
    const detail = await fetchTelegramPostDetail(item.id)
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

function requestDeletePost(item: TelegramPostRecord) {
  pendingDelete.value = item
}

async function confirmDeletePost() {
  if (!pendingDelete.value) return
  const target = pendingDelete.value
  pageError.value = ''
  pageSuccess.value = ''
  try {
    await deleteTelegramPost(target.id)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, t('tgPost.errDeleteLog'))
  } finally {
    pendingDelete.value = null
  }
}
</script>
