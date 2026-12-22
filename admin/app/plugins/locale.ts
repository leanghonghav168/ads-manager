import type { Ref } from 'vue'

export default defineNuxtPlugin(async (nuxtApp) => {
  const savedLocale = useCookie<'km' | 'en'>('ads_manager_locale', {
    default: () => 'km',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  const i18n = nuxtApp.$i18n as {
    locale: Ref<string>
    setLocale: (code: 'km' | 'en') => Promise<void>
  }

  const target = savedLocale.value === 'en' ? 'en' : 'km'
  if (i18n.locale.value !== target) {
    await i18n.setLocale(target)
  }
})
