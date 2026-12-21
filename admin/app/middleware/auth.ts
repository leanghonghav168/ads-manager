export default defineNuxtRouteMiddleware(async (to) => {
  const { user, fetchUser } = useAuth()

  if (!user.value) {
    await fetchUser()
  }

  if (!user.value) {
    return navigateTo({
      path: '/dashboard/login',
      query: to.fullPath !== '/dashboard' ? { redirect: to.fullPath } : undefined,
    })
  }
})
