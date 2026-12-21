<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <!-- Top Navigation -->
    <header class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="Ads Manager logo" class="h-9 w-9 shrink-0" />
          <div class="leading-tight">
            <p class="text-sm font-bold text-slate-900">Ads Manager</p>
            <p class="text-[11px] font-medium text-slate-500">Inventory, POS &amp; Social Commerce</p>
          </div>
        </NuxtLink>

        <nav class="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <a href="#features" class="transition hover:text-indigo-600">Features</a>
          <a href="#workflow" class="transition hover:text-indigo-600">Workflow</a>
          <a href="#modules" class="transition hover:text-indigo-600">Modules</a>
        </nav>

        <div class="flex items-center gap-2.5">
          <NuxtLink
            v-if="!isAuthenticated"
            to="/dashboard/login"
            class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
          >
            Sign in
          </NuxtLink>
          <NuxtLink
            to="/dashboard"
            class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
          >
            <span>Open Dashboard</span>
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
            <span>Inventory · FEFO · POS · Telegram · Facebook Live</span>
          </span>

          <h1 class="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Manage products, batch expiry, POS sales, and social commerce in
            <span class="text-indigo-600">one system.</span>
          </h1>

          <p class="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Built for fast-moving stores and live sellers: track box-to-piece units, enforce
            earliest-expiry stock control, scan barcodes at checkout, publish to Telegram and
            Facebook Pages, and moderate Facebook Live comments in real time over WebSocket.
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <NuxtLink
              to="/dashboard"
              class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-600/20"
            >
              <span>Launch Admin Console</span>
              <ArrowRight class="h-4 w-4" />
            </NuxtLink>

            <NuxtLink
              to="/dashboard/sell"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <ShoppingCart class="h-4 w-4 text-emerald-600" />
              <span>Open POS / Sell</span>
            </NuxtLink>

            <NuxtLink
              to="/dashboard/post/facebook_live"
              class="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-100"
            >
              <Radio class="h-4 w-4 text-rose-500" />
              <span>Facebook Live</span>
            </NuxtLink>
          </div>

          <div class="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-slate-500">
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>FEFO Batch Deduction</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>Expired Stock Blocking</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>Telegram &amp; Facebook Pages</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <CheckCircle2 class="h-4 w-4 text-emerald-500" />
              <span>Live Comments WebSocket</span>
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
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Sellable</p>
                  <p class="mt-1 text-xl font-bold text-emerald-600 tabular-nums">146</p>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Expiring</p>
                  <p class="mt-1 text-xl font-bold text-amber-600 tabular-nums">24</p>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white p-3">
                  <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Blocked</p>
                  <p class="mt-1 text-xl font-bold text-rose-600 tabular-nums">5</p>
                </div>
              </div>

              <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table class="w-full border-collapse text-left text-xs">
                  <thead class="border-b border-slate-100 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th class="px-3 py-2">Batch</th>
                      <th class="px-3 py-2">Stock</th>
                      <th class="px-3 py-2">Expired</th>
                      <th class="px-3 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    <tr>
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">Beef Rice · #1</td>
                      <td class="px-3 py-2.5 font-semibold text-slate-700 tabular-nums whitespace-nowrap">24 / 24</td>
                      <td class="px-3 py-2.5 text-slate-500 tabular-nums whitespace-nowrap">Dec 24</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">4d left</span>
                      </td>
                    </tr>
                    <tr>
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">Coca Cola · #2</td>
                      <td class="px-3 py-2.5 font-semibold text-slate-700 tabular-nums whitespace-nowrap">50 / 50</td>
                      <td class="px-3 py-2.5 text-slate-500 tabular-nums whitespace-nowrap">Jan 15</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Fresh</span>
                      </td>
                    </tr>
                    <tr class="bg-rose-50/40">
                      <td class="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">Pepsi · #3</td>
                      <td class="px-3 py-2.5 font-semibold text-rose-700 tabular-nums whitespace-nowrap">5 / 12</td>
                      <td class="px-3 py-2.5 text-rose-600 tabular-nums whitespace-nowrap">Dec 18</td>
                      <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <span class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Blocked</span>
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
                  <span>Scanner Ready · EAN-13 / SKU / Camera</span>
                </span>
                <span class="font-mono text-[11px] text-indigo-600">8901234567890</span>
              </div>

              <div class="rounded-xl border border-slate-200 bg-white p-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="text-sm font-bold text-slate-900">Coca Cola · Box (24 can)</p>
                    <p class="mt-0.5 text-xs text-slate-500">Click product card to pick options</p>
                  </div>
                  <span class="text-base font-bold text-indigo-600 tabular-nums">$15</span>
                </div>

                <div class="mt-4 space-y-3 text-xs">
                  <div>
                    <p class="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Select Color</p>
                    <div class="flex gap-2">
                      <span class="rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">gray</span>
                      <span class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600">blue</span>
                    </div>
                  </div>
                  <div>
                    <p class="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Select Size</p>
                    <div class="flex gap-2">
                      <span class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600">39</span>
                      <span class="rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">41</span>
                    </div>
                  </div>
                </div>

                <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">48 sellable in stock</span>
                  <span class="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white">Add to Cart · $15</span>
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
                      <p class="text-xs font-bold text-slate-900">Store Official Channel</p>
                      <p class="text-[10px] text-slate-400">Album (1 photo, 1 video)</p>
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-0.5 bg-slate-200">
                    <div class="flex h-24 items-center justify-center bg-gradient-to-br from-indigo-100 to-sky-100 text-xs font-semibold text-indigo-700">
                      <ImagePlus class="mr-1.5 h-4 w-4" /> Photo
                    </div>
                    <div class="flex h-24 items-center justify-center bg-slate-900 text-xs font-semibold text-white">
                      <Video class="mr-1.5 h-4 w-4 text-emerald-400" /> Video
                    </div>
                  </div>
                  <div class="space-y-1 p-3 text-xs text-slate-700">
                    <p class="font-bold text-slate-900">Beef Rice — Special Promo</p>
                    <p>Category: Food · Price: <strong>$12</strong></p>
                    <p class="text-[11px] text-slate-400">Unit: 1 box = 12 bottle · Auto-formatted HTML/MarkdownV2</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Preview Panel: Facebook Live WebSocket -->
            <div v-else class="space-y-3 p-5">
              <div class="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs">
                <span class="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Socket Connected · Live SSE + Webhook</span>
                </span>
                <span class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  LIVE · 142 watching
                </span>
              </div>

              <div class="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div class="rounded-lg border border-amber-300 bg-amber-50/50 p-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-slate-900">Sokha Chan</span>
                      <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Buyer Intent
                      </span>
                    </div>
                    <span class="text-[10px] text-slate-400">Just now</span>
                  </div>
                  <p class="mt-1 text-slate-800">Price please! Want 2 boxes · 012 345 678</p>
                  <div class="mt-2 flex flex-wrap gap-1.5">
                    <span class="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      Confirmed! Check DM for order.
                    </span>
                    <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Open POS
                    </span>
                  </div>
                </div>

                <div class="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  <span>Synced Post Sells: <strong class="text-emerald-600">$270 · 36 sold</strong></span>
                  <span class="font-semibold text-indigo-600">Hide / Reply Ready</span>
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
        <div v-for="stat in highlights" :key="stat.label">
          <p class="text-xl font-bold tracking-tight text-white sm:text-2xl">{{ stat.value }}</p>
          <p class="mt-1 text-xs text-slate-400 sm:text-sm">{{ stat.label }}</p>
        </div>
      </div>
    </section>

    <!-- Core Features -->
    <section id="features" class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div class="max-w-2xl">
        <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">Core Capabilities</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Everything needed to stock, market, stream, and sell.
        </h2>
        <p class="mt-3 text-base text-slate-600">
          Every module connects to the same PostgreSQL catalog, NestJS REST API, and Socket.IO
          gateway so inventory counts, expiry rules, social posts, live comments, and orders stay
          synchronized.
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
          <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">End-to-End Workflow</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            From stock arrival to live engagement and completed sale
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
          <p class="text-xs font-bold uppercase tracking-wider text-indigo-600">Workspace Modules</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Jump straight into any module
          </h2>
        </div>
        <NuxtLink
          to="/dashboard"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <span>Go to Dashboard</span>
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
              Ready to run your store operations from one console?
            </h2>
            <p class="mt-2 text-sm text-indigo-100 sm:text-base">
              Sign in to access your dashboard, update FEFO stock batches, scan products in POS,
              broadcast promotions to Telegram &amp; Facebook Pages, and track live comments.
            </p>
          </div>
          <div class="flex flex-wrap gap-3">
            <NuxtLink
              to="/dashboard/login"
              class="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              Sign in to Console
            </NuxtLink>
            <NuxtLink
              to="/dashboard"
              class="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              Open Dashboard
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
          <span class="font-semibold text-slate-700">Ads Manager</span>
          <span>· Inventory, POS, Telegram &amp; Facebook Console</span>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-5">
          <NuxtLink to="/dashboard" class="hover:text-indigo-600">Dashboard</NuxtLink>
          <NuxtLink to="/dashboard/sell" class="hover:text-indigo-600">POS</NuxtLink>
          <NuxtLink to="/dashboard/stock/in_stock" class="hover:text-indigo-600">Stock In</NuxtLink>
          <NuxtLink to="/dashboard/post/telegram" class="hover:text-indigo-600">Telegram</NuxtLink>
          <NuxtLink to="/dashboard/post/facebook" class="hover:text-indigo-600">Facebook</NuxtLink>
          <NuxtLink to="/dashboard/post/facebook_live" class="hover:text-indigo-600">FB Live</NuxtLink>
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

useHead({
  title: 'Ads Manager — Inventory, POS, Telegram & Facebook Live',
})

const { isAuthenticated } = useAuth()

const previewTabs: Array<{ id: 'stock' | 'pos' | 'telegram' | 'facebook'; label: string }> = [
  { id: 'stock', label: 'FEFO Stock' },
  { id: 'pos', label: 'POS & Scan' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'facebook', label: 'FB Live' },
]
const activePreviewTab = ref<'stock' | 'pos' | 'telegram' | 'facebook'>('stock')

const highlights = [
  { value: 'FEFO', label: 'First-Expired, First-Out batch deduction' },
  { value: 'EAN-13 / SKU', label: 'USB scanner & live camera barcode lookup' },
  { value: 'TG + FB Pages', label: 'Multi-media posts, engagement & sales sync' },
  { value: 'WebSocket Live', label: 'Real-time Facebook Live comments & replies' },
]

interface FeatureCard {
  title: string
  description: string
  icon: Component
  iconBg: string
  iconColor: string
  points: string[]
}

const features: FeatureCard[] = [
  {
    title: 'Product Catalog & Barcodes',
    description:
      'Organize products with categories, unit conversions, option groups like Color and Size, and generated option matrices with custom or auto-calculated pricing.',
    icon: Package,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    points: [
      'Unique barcode validation & EAN-13 generator',
      'Option variant thumbnails & prices',
      'On/Off sell availability switch',
    ],
  },
  {
    title: 'Stock In & FEFO Expiry Control',
    description:
      'Track every restock as an individual batch with Stock In Date and Expired Date, live status countdowns, inline editing, and one-click expired batch write-offs.',
    icon: Boxes,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    points: [
      'Flat FEFO batch table with Update modal',
      'Fresh / Expiring Soon / Expired badges',
      'Filter & KPI alerts for upcoming expiry',
    ],
  },
  {
    title: 'Sell / POS & Barcode Scanner',
    description:
      'Fast clickable product cards open a rich detail modal to select Color, Size, and box/piece quantities. Scan via hardware gun or webcam with instant expiry protection.',
    icon: ScanBarcode,
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
    points: [
      'Hardware scanner & camera BarcodeDetector',
      'Grouped option selection modal',
      'Blocks selling expired stock automatically',
    ],
  },
  {
    title: 'Telegram Channel Publishing',
    description:
      'Select one or multiple products, upload photos or videos (MP4, MOV, WEBM), auto-fill HTML or MarkdownV2 captions, and preview the exact message before publishing.',
    icon: Send,
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
    points: [
      'sendPhoto, sendVideo & sendMediaGroup',
      'Inline CTA URL buttons & live preview',
      'Post log history with one-click retry',
    ],
  },
  {
    title: 'Facebook Pages & Live WebSocket',
    description:
      'Publish multi-photo or video posts to Facebook Pages, import older feed posts, sync likes/comments/shares & attributed sells, and moderate Live video comments in real time.',
    icon: Radio,
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-600',
    points: [
      'Long-lived token exchange & Page auto-discovery',
      'Real-time Live SSE & Meta Page Webhooks over Socket.IO',
      'Buyer-intent badges, 1-click replies & hide/unhide moderation',
    ],
  },
  {
    title: 'Orders, Roles & Encrypted Secrets',
    description:
      'Every completed order enforces atomic FEFO batch deduction and exact cancellation restocking, backed by JWT roles and AES-encrypted Telegram & Facebook credentials.',
    icon: ShieldCheck,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    points: [
      'Atomic checkout with exact FEFO restoration on cancel',
      'Developer, admin & client JWT access control',
      'Encrypted bot tokens, Page tokens & Meta App Secret',
    ],
  },
]

const workflowSteps = [
  {
    title: 'Build your catalog',
    description: 'Create categories, unit types (e.g. 1 box = 24 can), options, and products with barcodes.',
  },
  {
    title: 'Stock in by batch',
    description: 'Record incoming quantities with Stock In Date and Expired Date to activate FEFO tracking.',
  },
  {
    title: 'Post & go live',
    description: 'Publish promotions to Telegram and Facebook Pages, or stream Live comments over WebSocket.',
  },
  {
    title: 'Sell & sync orders',
    description: 'Reply to buyers, convert orders in POS, and track post-level engagement & revenue.',
  },
]

const moduleLinks: Array<{ label: string; caption: string; to: string; icon: Component }> = [
  { label: 'Dashboard', caption: 'Overview & store KPIs', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Products', caption: 'Catalog, barcodes & options', to: '/dashboard/product', icon: Package },
  { label: 'Categories', caption: 'Product groups & images', to: '/dashboard/product/category', icon: FolderTree },
  { label: 'Stock In', caption: 'FEFO batches & expiry dates', to: '/dashboard/stock/in_stock', icon: Boxes },
  { label: 'POS / Sell', caption: 'Barcode scan & checkout', to: '/dashboard/sell', icon: ShoppingCart },
  { label: 'Order History', caption: 'Receipts & cancellations', to: '/dashboard/sell/history', icon: History },
  { label: 'Telegram Post', caption: 'Photos, videos & preview', to: '/dashboard/post/telegram', icon: Send },
  { label: 'Facebook Post', caption: 'Page posts & engagement sync', to: '/dashboard/post/facebook', icon: MessageSquare },
  { label: 'Facebook Live', caption: 'Real-time WebSocket comments', to: '/dashboard/post/facebook_live', icon: Radio },
  { label: 'Users', caption: 'Accounts & role access', to: '/dashboard/user', icon: Users },
  { label: 'Telegram Settings', caption: 'Bot tokens & channels', to: '/dashboard/settings/telegram', icon: Settings },
  { label: 'Facebook Settings', caption: 'Page tokens & App secret', to: '/dashboard/settings/facebook', icon: Globe },
]
</script>
