<template>
  <div
    class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
    role="group"
    :aria-label="$t('common.languageSwitcher')"
  >
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition"
      :class="
        locale === 'km'
          ? 'bg-indigo-600 text-white shadow-xs'
          : 'text-slate-600 hover:text-slate-900'
      "
      @click="switchLanguage('km')"
    >
      <span>ខ្មែរ</span>
    </button>
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition"
      :class="
        locale === 'en'
          ? 'bg-indigo-600 text-white shadow-xs'
          : 'text-slate-600 hover:text-slate-900'
      "
      @click="switchLanguage('en')"
    >
      <span>EN</span>
    </button>
  </div>
</template>

<script setup lang="ts">
const { locale, setLocale } = useI18n()
const savedLocale = useCookie<'km' | 'en'>('ads_manager_locale', {
  default: () => 'km',
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax',
})

async function switchLanguage(code: 'km' | 'en') {
  if (locale.value === code) return
  savedLocale.value = code
  await setLocale(code)
}
</script>
