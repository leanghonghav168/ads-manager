export interface AuthUser {
  id: string
  name: string
  username: string
  role: string
}

export interface LoginCredentials {
  username: string
  password: string
  rememberMe?: boolean
}

export function useAuth() {
  const user = useState<AuthUser | null>('auth_user', () => null)
  const isAuthenticated = computed(() => Boolean(user.value))

  async function fetchUser() {
    try {
      const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
      const res = await $fetch<{ user: AuthUser | null }>('/api/auth/me', {
        headers,
      })
      user.value = res.user
      return res.user
    } catch {
      user.value = null
      return null
    }
  }

  async function login(credentials: LoginCredentials) {
    const res = await $fetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: credentials,
    })
    user.value = res.user
    return res.user
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      await navigateTo('/login')
    }
  }

  return {
    user,
    isAuthenticated,
    fetchUser,
    login,
    logout,
  }
}
