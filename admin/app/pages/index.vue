<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <!-- Top Navigation -->
    <header class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="Ads Manager logo" class="h-9 w-9 shrink-0" />
          <div class="leading-tight">
            <p class="text-sm font-bold text-slate-900">{{ $t('common.appName') }}</p>
            <p class="text-[11px] font-medium text-slate-500">{{ $t('landing.brandSubtitle') }}</p>
          </div>
        </NuxtLink>

        <nav class="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <a href="#features" class="transition hover:text-indigo-600">{{ $t('landing.navFeatures') }}</a>
          <a href="#workflow" class="transition hover:text-indigo-600">{{ $t('landing.navWorkflow') }}</a>
          <a href="#modules" class="transition hover:text-indigo-600">{{ $t('landing.navModules') }}</a>
        </nav>

        <div class="flex items-center gap-2.5">
          <LanguageSwitcher />
          <NuxtLink
            v-if="!isAuthenticated"
            to="/dashboard/login"
            class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
          >
            {{ $t('common.signIn') }}
          </NuxtLink>
          <NuxtLink
            to="/dashboard"
            class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
          >
            <span>{{ $t('common.openDashboard') }}</span>
            <ArrowRight class="h-4 w-4" />
          </NuxtLink>
        </div>
      </div>
    </header>

    <!-- Hero Section -->
    <section class="relative overflow-hidden border-b border-slate-200/80 bg-white">
      <div
        class="pointer-events-none absolute inset-0"
        style="background: radial-gradient(ellipse at top right, rgba(79,70,229,0.09), transparent 55%), radial-gradient(ellipse at bottom left, rgba(16,185,129,0.07), transparent 50%);"
      ></div>

      <div class="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
        <div class="min-w-0 space-y-6">
          <span class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600"></span>
            <span>{{ $t('landing.heroBadge') }}</span>
          </span>

          <h1 class="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
            {{ $t('landing.heroTitlePart1') }}
            <span class="text-indigo-600">{{ $t('landing.heroTitleHighlight') }}</span>
          </h1>

          <p class="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {{ $t('landing.heroDesc') }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <NuxtLink
              to="/dashboard"
              class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-600/20"
            >
              <span>{{ $t('landing.launchConsole') }}</span>
              <ArrowRight class="h-4 w-4" />
            </NuxtLink>

            <NuxtLink
              to="/dashboard/sell"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <ShoppingCart class="h-4 w-4 text-emerald-600" />
              <span>{{ $t('landing.openPos') }}</span>
            </NuxtLink>

            <NuxtLink
              to="/dashboard/post/facebook_live"
              class="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-100"
            >
              <Radio class="h-4 w-4 text-rose-500" />
              <span>{{ $t('landing.facebookLive') }}</span>
            </NuxtLink>
          </div>

          <div class="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-slate-500">
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>{{ $t('landing.checkFefo') }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>{{ $t('landing.checkBlocked') }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>{{ $t('landing.checkSocial') }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>{{ $t('landing.checkWebsocket') }}</span>
            </span>
          </div>
        </div>

        <!-- Hero Interactive Preview Card -->
        <div class="min-w-0">
          <div class="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xl">
            <!-- Window Top Bar -->
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
              <div class="flex shrink-0 items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-full bg-rose-400"></span>
                <span class="h-2.5 w-2.5 rounded-full bg-amber-400"></span>
                <span class="h-2.5 w-2.5 rounded-full bg-emerald-400"></span>
              </div>
              <div class="flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                <button
                  v-for="tab in previewTabs"
                  :key="tab.id"
                  type="button"
                  class="whitespace-nowrap rounded-md px-2.5 py-1 transition"
                  :class="
                    activePreviewTab === tab.id
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  "
                  @click="activePreviewTab = tab.id"
                >
                  {{ tab.label }}
                </button>
              </div>
            </div>

            <!-- Preview Panel: FEFO Stock -->
            <div v-if="activePreviewTab === 'stock'" class="space-y-4 p-5">
              <div class="grid grid-cols-3 gap-3">
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{{ $t('landing.preview.sellable') }}</p>
                  <p class="mt-1 text-xl font-bold text-emerald-600 tabular-nums">146</p>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{{ $t('landing.preview.expiring') }}</p>
                  <p class="mt-1 text-xl font-bold text-amber-600 tabular-nums">24</p>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{{ $t('landing.preview.blocked') }}</p>
                  <p class="mt-1 text-xl font-bold text-rose-600 tabular-nums">5</p>
                </div>
              </div>

              <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table class="w-full border-collapse text-left text-xs">
                  <thead class="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th class="px-3 py-2">{{ $t('landing.preview.colBatch') }}</th>
                      <th class="px-3 py-2">{{ $t('landing.preview.colStock') }}</th>
                      <th class="px-3 py-2">{{ $t('landing.preview.colExpired') }}</th>
                      <th class="px-3 py-2 text-right">{{ $t('landing.preview.colStatus') }}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    <tr>
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">{{ $t('landing.preview.batch1') }}</td>
                      <td class="px-3 py-2.5 font-semibold text-slate-700 tabular-nums whitespace-nowrap">24 / 24</td>
                      <td class="px-3 py-2.5 text-slate-500 tabular-nums whitespace-nowrap">Dec 24</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{{ $t('landing.preview.batch1Days') }}</span>
                      </td>
                    </tr>
                    <tr>
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">{{ $t('landing.preview.batch2') }}</td>
                      <td class="px-3 py-2.5 font-semibold text-slate-700 tabular-nums whitespace-nowrap">50 / 50</td>
                      <td class="px-3 py-2.5 text-slate-500 tabular-nums whitespace-nowrap">Jan 15</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">{{ $t('landing.preview.batch2Fresh') }}</span>
                      </td>
                    </tr>
                    <tr class="bg-rose-50/40">
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">{{ $t('landing.preview.batch3') }}</td>
                      <td class="px-3 py-2.5 font-semibold text-rose-700 tabular-nums whitespace-nowrap">5 / 12</td>
                      <td class="px-3 py-2.5 text-rose-600 tabular-nums whitespace-nowrap">Dec 18</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">{{ $t('landing.preview.batch3Blocked') }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Preview Panel: POS -->
            <div v-else-if="activePreviewTab === 'pos'" class="space-y-4 p-5">
              <div class="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs">
                <span class="inline-flex items-center gap-2 font-semibold text-indigo-700">
                  <ScanBarcode class="h-4 w-4" />
                  <span>{{ $t('landing.preview.scannerReady') }}</span>
                </span>
                <span class="font-mono text-[11px] text-indigo-600">8901234567890</span>
              </div>

              <div class="rounded-xl border border-slate-200 bg-white p-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="text-sm font-bold text-slate-900">{{ $t('landing.preview.posItemTitle') }}</p>
                    <p class="mt-0.5 text-xs text-slate-500">{{ $t('landing.preview.posItemSub') }}</p>
                  </div>
                  <span class="text-base font-bold text-indigo-600 tabular-nums">$15</span>
                </div>

                <div class="mt-4 space-y-3 text-xs">
                  <div>
                    <p class="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{{ $t('landing.preview.selectColor') }}</p>
                    <div class="flex gap-2">
                      <span class="rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">{{ $t('landing.preview.colorGray') }}</span>
                      <span class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600">{{ $t('landing.preview.colorBlue') }}</span>
                    </div>
                  </div>
                  <div>
                    <p class="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{{ $t('landing.preview.selectSize') }}</p>
                    <div class="flex gap-2">
                      <span class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600">39</span>
                      <span class="rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">41</span>
                    </div>
                  </div>
                </div>

                <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">{{ $t('landing.preview.sellableInStock') }}</span>
                  <span class="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white">{{ $t('landing.preview.addToCart') }}</span>
                </div>
              </div>
            </div>

            <!-- Preview Panel: Telegram -->
            <div v-else-if="activePreviewTab === 'telegram'" class="space-y-4 p-5">
              <div class="overflow-hidden rounded-xl border border-slate-200 bg-[#e6ebee] p-3.5">
                <div class="overflow-hidden rounded-xl bg-white shadow-sm">
                  <div class="flex items-center gap-2.5 border-b border-slate-100 px-3.5 py-2">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500 text-[10px] font-bold text-white">AM</span>
                    <div>
                      <p class="text-xs font-bold text-slate-900">{{ $t('landing.preview.tgChannel') }}</p>
                      <p class="text-[10px] text-slate-400">{{ $t('landing.preview.tgAlbum') }}</p>
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-0.5 bg-slate-200">
                    <div class="flex h-24 items-center justify-center bg-gradient-to-br from-indigo-100 to-sky-100 text-xs font-semibold text-indigo-700">
                      <ImagePlus class="mr-1.5 h-4 w-4" /> {{ $t('landing.preview.photo') }}
                    </div>
                    <div class="flex h-24 items-center justify-center bg-slate-900 text-xs font-semibold text-white">
                      <Video class="mr-1.5 h-4 w-4 text-emerald-400" /> {{ $t('landing.preview.video') }}
                    </div>
                  </div>
                  <div class="space-y-1 p-3 text-xs text-slate-700">
                    <p class="font-bold text-slate-900">{{ $t('landing.preview.tgPromoTitle') }}</p>
                    <p>{{ $t('landing.preview.tgCategory') }} <strong>$12</strong></p>
                    <p class="text-[11px] text-slate-400">{{ $t('landing.preview.tgUnitHint') }}</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Preview Panel: Facebook Live WebSocket -->
            <div v-else class="space-y-3 p-5">
              <div class="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs">
                <span class="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{{ $t('landing.preview.fbSocketConnected') }}</span>
                </span>
                <span class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {{ $t('landing.preview.fbWatching') }}
                </span>
              </div>

              <div class="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div class="rounded-lg border border-amber-300 bg-amber-50/50 p-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-slate-900">Sokha Chan</span>
                      <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {{ $t('landing.preview.fbBuyerBadge') }}
                      </span>
                    </div>
                    <span class="text-[10px] text-slate-400">{{ $t('landing.preview.fbJustNow') }}</span>
                  </div>
                  <p class="mt-1 text-slate-800">{{ $t('landing.preview.fbSampleComment') }}</p>
                  <div class="mt-2 flex flex-wrap gap-1.5">
                    <span class="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {{ $t('landing.preview.fbQuickReply') }}
                    </span>
                    <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {{ $t('landing.preview.fbOpenPos') }}
                    </span>
                  </div>
                </div>

                <div class="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  <span>{{ $t('landing.preview.fbSyncedSells') }} <strong class="text-emerald-600">{{ $t('landing.preview.fbSoldCount') }}</strong></span>
                  <span class="font-semibold text-indigo-600">{{ $t('landing.preview.fbModerationReady') }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Highlight Strip -->
    <section class="border-b border-slate-200/80 bg-slate-900 text-white">
      <div class="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div v-for="stat in highlights" :key="stat.value">
          <p class="text-xl font-bold tracking-tight text-white sm:text-2xl">{{ stat.value }}</p>
          <p class="mt-1 text-xs text-slate-400 sm:text-sm">{{ stat.label }}</p>
        </div>
      </div>
    </section>

    <!-- Core Features -->
    <section id="features" class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div class="max-w-2xl">
        <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">{{ $t('landing.capabilities.eyebrow') }}</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {{ $t('landing.capabilities.heading') }}
        </h2>
        <p class="mt-3 text-base text-slate-600">
          {{ $t('landing.capabilities.desc') }}
        </p>
      </div>

      <div class="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="feature in features"
          :key="feature.title"
          class="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div>
            <div
              class="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
              :class="feature.iconBg"
            >
              <component :is="feature.icon" class="h-5 w-5" :class="feature.iconColor" />
            </div>
            <h3 class="mt-4 text-base font-bold text-slate-900">{{ feature.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ feature.description }}</p>
          </div>

          <ul class="mt-5 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <li v-for="point in feature.points" :key="point" class="flex items-center gap-2">
              <CheckCircle2 class="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>{{ point }}</span>
            </li>
          </ul>
        </article>
      </div>
    </section>

    <!-- How It Works -->
    <section id="workflow" class="border-y border-slate-200/80 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div class="text-center">
          <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">{{ $t('landing.workflow.eyebrow') }}</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {{ $t('landing.workflow.heading') }}
          </h2>
        </div>

        <ol class="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <li
            v-for="(step, idx) in workflowSteps"
            :key="step.title"
            class="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
          >
            <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 font-mono text-xs font-bold text-white">
              0{{ idx + 1 }}
            </span>
            <h3 class="mt-4 text-sm font-bold text-slate-900">{{ step.title }}</h3>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-600">{{ step.description }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Modules Quick Access -->
    <section id="modules" class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">{{ $t('landing.modules.eyebrow') }}</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {{ $t('landing.modules.heading') }}
          </h2>
        </div>
        <NuxtLink
          to="/dashboard"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <span>{{ $t('landing.modules.goDashboard') }}</span>
          <ArrowRight class="h-4 w-4" />
        </NuxtLink>
      </div>

      <div class="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <NuxtLink
          v-for="mod in moduleLinks"
          :key="mod.to"
          :to="mod.to"
          class="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
        >
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-indigo-50 group-hover:text-indigo-600">
            <component :is="mod.icon" class="h-4 w-4" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-slate-900 group-hover:text-indigo-700">{{ mod.label }}</p>
            <p class="mt-0.5 text-xs text-slate-500">{{ mod.caption }}</p>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- Bottom CTA -->
    <section class="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <div class="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-14">
        <div class="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div class="max-w-xl">
            <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">
              {{ $t('landing.cta.heading') }}
            </h2>
            <p class="mt-2 text-sm text-indigo-100 sm:text-base">
              {{ $t('landing.cta.desc') }}
            </p>
          </div>
          <div class="flex flex-wrap gap-3">
            <NuxtLink
              to="/dashboard/login"
              class="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              {{ $t('landing.cta.signInConsole') }}
            </NuxtLink>
            <NuxtLink
              to="/dashboard"
              class="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              {{ $t('common.openDashboard') }}
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="border-t border-slate-200 bg-white">
      <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div class="flex items-center gap-2">
          <img src="/favicon.svg" alt="Ads Manager logo" class="h-6 w-6 shrink-0" />
          <span class="font-semibold text-slate-700">{{ $t('common.appName') }}</span>
          <span>{{ $t('landing.footer.tagline') }}</span>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-5">
          <NuxtLink to="/dashboard" class="hover:text-indigo-600">{{ $t('nav.dashboard') }}</NuxtLink>
          <NuxtLink to="/dashboard/sell" class="hover:text-indigo-600">{{ $t('landing.footer.pos') }}</NuxtLink>
          <NuxtLink to="/dashboard/stock/in_stock" class="hover:text-indigo-600">{{ $t('landing.footer.stockIn') }}</NuxtLink>
          <NuxtLink to="/dashboard/post/telegram" class="hover:text-indigo-600">{{ $t('landing.footer.telegram') }}</NuxtLink>
          <NuxtLink to="/dashboard/post/facebook" class="hover:text-indigo-600">{{ $t('landing.footer.facebook') }}</NuxtLink>
          <NuxtLink to="/dashboard/post/facebook_live" class="hover:text-indigo-600">{{ $t('landing.footer.fbLive') }}</NuxtLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  FolderTree,
  Globe,
  History,
  ImagePlus,
  LayoutDashboard,
  MessageSquare,
  Package,
  Radio,
  ScanBarcode,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Users,
  Video,
} from '@lucide/vue'

definePageMeta({
  layout: false,
})

const { t } = useI18n()

useHead({
  title: computed(() => t('landing.headTitle')),
})

const { isAuthenticated } = useAuth()

const previewTabs = computed<Array<{ id: 'stock' | 'pos' | 'telegram' | 'facebook'; label: string }>>(() => [
  { id: 'stock', label: t('landing.tabStock') },
  { id: 'pos', label: t('landing.tabPos') },
  { id: 'telegram', label: t('landing.tabTelegram') },
  { id: 'facebook', label: t('landing.tabFacebook') },
])
const activePreviewTab = ref<'stock' | 'pos' | 'telegram' | 'facebook'>('stock')

const highlights = computed(() => [
  { value: t('landing.highlights.fefoValue'), label: t('landing.highlights.fefoLabel') },
  { value: t('landing.highlights.barcodeValue'), label: t('landing.highlights.barcodeLabel') },
  { value: t('landing.highlights.socialValue'), label: t('landing.highlights.socialLabel') },
  { value: t('landing.highlights.liveValue'), label: t('landing.highlights.liveLabel') },
])

interface FeatureCard {
  title: string
  description: string
  icon: Component
  iconBg: string
  iconColor: string
  points: string[]
}

const features = computed<FeatureCard[]>(() => [
  {
    title: t('landing.capabilities.f1Title'),
    description: t('landing.capabilities.f1Desc'),
    icon: Package,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    points: [
      t('landing.capabilities.f1P1'),
      t('landing.capabilities.f1P2'),
      t('landing.capabilities.f1P3'),
    ],
  },
  {
    title: t('landing.capabilities.f2Title'),
    description: t('landing.capabilities.f2Desc'),
    icon: Boxes,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    points: [
      t('landing.capabilities.f2P1'),
      t('landing.capabilities.f2P2'),
      t('landing.capabilities.f2P3'),
    ],
  },
  {
    title: t('landing.capabilities.f3Title'),
    description: t('landing.capabilities.f3Desc'),
    icon: ScanBarcode,
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
    points: [
      t('landing.capabilities.f3P1'),
      t('landing.capabilities.f3P2'),
      t('landing.capabilities.f3P3'),
    ],
  },
  {
    title: t('landing.capabilities.f4Title'),
    description: t('landing.capabilities.f4Desc'),
    icon: Send,
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    points: [
      t('landing.capabilities.f4P1'),
      t('landing.capabilities.f4P2'),
      t('landing.capabilities.f4P3'),
    ],
  },
  {
    title: t('landing.capabilities.f5Title'),
    description: t('landing.capabilities.f5Desc'),
    icon: Radio,
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
    points: [
      t('landing.capabilities.f5P1'),
      t('landing.capabilities.f5P2'),
      t('landing.capabilities.f5P3'),
    ],
  },
  {
    title: t('landing.capabilities.f6Title'),
    description: t('landing.capabilities.f6Desc'),
    icon: ShieldCheck,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    points: [
      t('landing.capabilities.f6P1'),
      t('landing.capabilities.f6P2'),
      t('landing.capabilities.f6P3'),
    ],
  },
])

const workflowSteps = computed(() => [
  {
    title: t('landing.workflow.s1Title'),
    description: t('landing.workflow.s1Desc'),
  },
  {
    title: t('landing.workflow.s2Title'),
    description: t('landing.workflow.s2Desc'),
  },
  {
    title: t('landing.workflow.s3Title'),
    description: t('landing.workflow.s3Desc'),
  },
  {
    title: t('landing.workflow.s4Title'),
    description: t('landing.workflow.s4Desc'),
  },
])

const moduleLinks = computed<Array<{ label: string; caption: string; to: string; icon: Component }>>(() => [
  { label: t('landing.modules.mDashboard'), caption: t('landing.modules.mDashboardCap'), to: '/dashboard', icon: LayoutDashboard },
  { label: t('landing.modules.mProducts'), caption: t('landing.modules.mProductsCap'), to: '/dashboard/product', icon: Package },
  { label: t('landing.modules.mCategories'), caption: t('landing.modules.mCategoriesCap'), to: '/dashboard/product/category', icon: FolderTree },
  { label: t('landing.modules.mStockIn'), caption: t('landing.modules.mStockInCap'), to: '/dashboard/stock/in_stock', icon: Boxes },
  { label: t('landing.modules.mPos'), caption: t('landing.modules.mPosCap'), to: '/dashboard/sell', icon: ShoppingCart },
  { label: t('landing.modules.mHistory'), caption: t('landing.modules.mHistoryCap'), to: '/dashboard/sell/history', icon: History },
  { label: t('landing.modules.mTelegramPost'), caption: t('landing.modules.mTelegramPostCap'), to: '/dashboard/post/telegram', icon: Send },
  { label: t('landing.modules.mFacebookPost'), caption: t('landing.modules.mFacebookPostCap'), to: '/dashboard/post/facebook', icon: MessageSquare },
  { label: t('landing.modules.mFacebookLive'), caption: t('landing.modules.mFacebookLiveCap'), to: '/dashboard/post/facebook_live', icon: Radio },
  { label: t('landing.modules.mUsers'), caption: t('landing.modules.mUsersCap'), to: '/dashboard/user', icon: Users },
  { label: t('landing.modules.mTelegramSettings'), caption: t('landing.modules.mTelegramSettingsCap'), to: '/dashboard/settings/telegram', icon: Settings },
  { label: t('landing.modules.mFacebookSettings'), caption: t('landing.modules.mFacebookSettingsCap'), to: '/dashboard/settings/facebook', icon: Globe },
])
</script>
