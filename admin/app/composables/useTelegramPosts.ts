import type { TelegramParseMode } from './useTelegramSettings'

export type TelegramPostStatus = 'sent' | 'failed'

export interface TelegramPostRecord {
  id: number
  telegram_setting_id: number | null
  product_id: number | null
  product_ids: number[]
  product_names: string[]
  product_name: string
  channel_id: string
  channel_title: string | null
  caption: string
  parse_mode: TelegramParseMode
  image_count: number
  button_text: string | null
  button_url: string | null
  status: TelegramPostStatus
  telegram_message_id: number | null
  error_message: string | null
  sent_at: string | null
  created_at: string
}

export interface TelegramPostDetailRecord extends TelegramPostRecord {
  images: string[]
}

export interface SendTelegramPostPayload {
  product_id?: number
  product_ids?: number[]
  telegram_setting_id?: number
  caption: string
  parse_mode?: TelegramParseMode
  images?: string[]
  button_text?: string | null
  button_url?: string | null
}

export function useTelegramPosts() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const posts = useState<TelegramPostRecord[]>('telegram_posts_history', () => [])
  const isLoading = useState<boolean>('telegram_posts_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchTelegramPosts(): Promise<TelegramPostRecord[]> {
    if (!token.value) return posts.value
    isLoading.value = true
    try {
      const res = await $fetch<{ posts: TelegramPostRecord[] }>(`${apiBaseUrl}/posts/telegram`, {
        headers: authHeaders(),
      })
      posts.value = res.posts
      return res.posts
    } finally {
      isLoading.value = false
    }
  }

  async function publishToTelegram(payload: SendTelegramPostPayload): Promise<TelegramPostRecord> {
    const res = await $fetch<{ post: TelegramPostRecord }>(`${apiBaseUrl}/posts/telegram`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    await fetchTelegramPosts()
    return res.post
  }

  async function retryTelegramPost(id: number): Promise<TelegramPostRecord> {
    const res = await $fetch<{ post: TelegramPostRecord }>(
      `${apiBaseUrl}/posts/telegram/${id}/retry`,
      {
        method: 'POST',
        headers: authHeaders(),
      },
    )
    await fetchTelegramPosts()
    return res.post
  }

  async function deleteTelegramPost(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/posts/telegram/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    posts.value = posts.value.filter((item) => item.id !== id)
  }

  async function fetchTelegramPostDetail(id: number): Promise<TelegramPostDetailRecord> {
    const res = await $fetch<{ post: TelegramPostDetailRecord }>(
      `${apiBaseUrl}/posts/telegram/${id}`,
      {
        headers: authHeaders(),
      },
    )
    return res.post
  }

  return {
    posts,
    isLoading,
    fetchTelegramPosts,
    fetchTelegramPostDetail,
    publishToTelegram,
    retryTelegramPost,
    deleteTelegramPost,
  }
}
