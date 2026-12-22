<template>
  <main class="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50 px-4 py-8 text-slate-900">
    <section
      class="w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-8 shadow-lg shadow-slate-900/5"
      aria-labelledby="login-heading"
    >
      <div class="mb-4 flex justify-end">
        <LanguageSwitcher />
      </div>

      <header class="mb-6 text-center">
        <img
          src="/favicon.svg"
          alt="Ads Manager logo"
          class="mx-auto mb-3.5 h-12 w-12"
        />
        <h1 id="login-heading" class="text-2xl font-bold tracking-tight text-slate-900">
          {{ $t('login.heading') }}
        </h1>
        <p class="mt-1.5 text-sm text-slate-500">
          {{ $t('login.subheading') }}
        </p>
      </header>

      <div
        v-if="formError"
        class="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-relaxed text-red-700"
        role="alert"
      >
        {{ formError }}
      </div>

      <form class="flex flex-col gap-4" novalidate @submit.prevent="handleSubmit">
        <div class="flex flex-col gap-1.5">
          <label for="username" class="text-sm font-semibold text-slate-700">
            {{ $t('login.username') }}
          </label>
          <input
            id="username"
            v-model.trim="form.username"
            type="text"
            name="username"
            autocomplete="username"
            :placeholder="$t('login.usernamePlaceholder')"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-3 disabled:cursor-not-allowed disabled:bg-slate-50"
            :class="
              fieldErrors.username
                ? 'border-red-600 focus:border-red-600 focus:ring-red-600/15'
                : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
            "
            :aria-invalid="Boolean(fieldErrors.username)"
            :aria-describedby="fieldErrors.username ? 'username-error' : undefined"
            :disabled="isSubmitting"
            @input="clearFieldError('username')"
          >
          <p v-if="fieldErrors.username" id="username-error" class="text-xs text-red-600">
            {{ fieldErrors.username }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="text-sm font-semibold text-slate-700">
            {{ $t('login.password') }}
          </label>
          <div class="relative flex items-center">
            <input
              id="password"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              name="password"
              autocomplete="current-password"
              :placeholder="$t('login.passwordPlaceholder')"
              class="w-full rounded-lg border bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-3 disabled:cursor-not-allowed disabled:bg-slate-50"
              :class="
                fieldErrors.password
                  ? 'border-red-600 focus:border-red-600 focus:ring-red-600/15'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
              "
              :aria-invalid="Boolean(fieldErrors.password)"
              :aria-describedby="fieldErrors.password ? 'password-error' : undefined"
              :disabled="isSubmitting"
              @input="clearFieldError('password')"
            >
            <button
              type="button"
              class="absolute right-2 inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600/25 disabled:cursor-not-allowed disabled:opacity-50"
              :aria-label="showPassword ? $t('login.hidePassword') : $t('login.showPassword')"
              :aria-pressed="showPassword"
              :disabled="isSubmitting"
              @click="showPassword = !showPassword"
            >
              <svg
                v-if="showPassword"
                class="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-6.94" />
                <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.78 21.78 0 0 1-3.17 4.49" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
              <svg
                v-else
                class="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
          <p v-if="fieldErrors.password" id="password-error" class="text-xs text-red-600">
            {{ fieldErrors.password }}
          </p>
        </div>

        <div class="flex items-center justify-between pt-0.5">
          <label class="inline-flex cursor-pointer select-none items-center gap-2 text-sm text-slate-600">
            <input
              v-model="form.rememberMe"
              type="checkbox"
              class="h-4 w-4 cursor-pointer rounded border-slate-300 accent-indigo-600"
              :disabled="isSubmitting"
            >
            <span>{{ $t('login.rememberMe') }}</span>
          </label>
        </div>

        <button
          type="submit"
          class="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25 disabled:cursor-not-allowed disabled:opacity-70"
          :disabled="isSubmitting"
        >
          <span
            v-if="isSubmitting"
            class="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white"
            aria-hidden="true"
          />
          <span>{{ isSubmitting ? $t('login.signingIn') : $t('login.signInBtn') }}</span>
        </button>
      </form>
    </section>
  </main>
</template>

<script setup lang="ts">
definePageMeta({
  layout: false,
})

const { t } = useI18n()

useHead({
  title: computed(() => t('login.pageTitle')),
})

const route = useRoute()
const { token, user, fetchUser, login } = useAuth()

onMounted(async () => {
  if (token.value) {
    const profile = user.value ?? (await fetchUser())
    if (profile) {
      await navigateTo(getSafeRedirectPath(), { replace: true })
    }
  }
})

const form = reactive({
  username: '',
  password: '',
  rememberMe: false,
})

const fieldErrors = reactive<{
  username: string
  password: string
}>({
  username: '',
  password: '',
})

const formError = ref('')
const showPassword = ref(false)
const isSubmitting = ref(false)

function clearFieldError(field: 'username' | 'password') {
  fieldErrors[field] = ''
  formError.value = ''
}

function validateForm(): boolean {
  let isValid = true
  fieldErrors.username = ''
  fieldErrors.password = ''

  if (!form.username) {
    fieldErrors.username = t('login.usernameRequired')
    isValid = false
  }

  if (!form.password) {
    fieldErrors.password = t('login.passwordRequired')
    isValid = false
  }

  return isValid
}

function getSafeRedirectPath(): string {
  const redirect = route.query.redirect
  if (
    typeof redirect === 'string' &&
    redirect.startsWith('/dashboard') &&
    !redirect.startsWith('//')
  ) {
    return redirect
  }
  return '/dashboard'
}

async function handleSubmit() {
  formError.value = ''

  if (!validateForm()) {
    return
  }

  isSubmitting.value = true
  try {
    await login({
      username: form.username,
      password: form.password,
      rememberMe: form.rememberMe,
    })

    await navigateTo(getSafeRedirectPath(), { replace: true })
  } catch (err: unknown) {
    const fetchErr = err as {
      data?: { statusMessage?: string; message?: string | string[] }
      statusMessage?: string
    }
    const apiMessage = Array.isArray(fetchErr?.data?.message)
      ? fetchErr.data.message[0]
      : fetchErr?.data?.message
    formError.value =
      apiMessage ||
      fetchErr?.data?.statusMessage ||
      fetchErr?.statusMessage ||
      t('login.errorFallback')
  } finally {
    isSubmitting.value = false
  }
}
</script>
