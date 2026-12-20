export type UserRole = 'developer' | 'admin' | 'client'
export type UserPositionCode = 1 | 2 | 3

export interface AuthUser {
  id: number
  name: string
  username: string
  email: string
  image: string | null
  role: UserRole
  position: UserPositionCode
}

export interface LoginCredentials {
  username: string
  password: string
  rememberMe?: boolean
}

interface LoginResponse {
  access_token: string
  token_type: 'Bearer'
  expires_in: string
  user: AuthUser
}

export function useAuth() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')

  const token = useCookie<string | null>('auth_token', {
    default: () => null,
    sameSite: 'lax',
    path: '/',
  })
  const user = useState<AuthUser | null>('auth_user', () => null)
  const isAuthenticated = computed(() => Boolean(user.value && token.value))

  async function fetchUser(): Promise<AuthUser | null> {
    if (!token.value) {
      user.value = null
      return null
    }

    try {
      const res = await $fetch<{ user: AuthUser }>(`${apiBaseUrl}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token.value}`,
        },
      })
      user.value = res.user
      return res.user
    } catch {
      token.value = null
      user.value = null
      return null
    }
  }

  async function login(credentials: LoginCredentials): Promise<AuthUser> {
    const res = await $fetch<LoginResponse>(`${apiBaseUrl}/auth/login`, {
      method: 'POST',
      body: {
        username: credentials.username,
        password: credentials.password,
        rememberMe: Boolean(credentials.rememberMe),
      },
    })

    const maxAge = credentials.rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24
    const sessionCookie = useCookie<string | null>('auth_token', {
      maxAge,
      sameSite: 'lax',
      path: '/',
    })
    sessionCookie.value = res.access_token
    token.value = res.access_token
    user.value = res.user

    return res.user
  }

  async function logout(): Promise<void> {
    token.value = null
    user.value = null
    await navigateTo('/dashboard/login')
  }

  return {
    token,
    user,
    isAuthenticated,
    fetchUser,
    login,
    logout,
  }
}
