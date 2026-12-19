export type FacebookPostStatus = 'sent' | 'failed'

export interface FacebookPostRecord {
  id: number
  facebook_setting_id: number | null
  product_id: number | null
  product_ids: number[]
  product_names: string[]
  product_name: string
  page_id: string
  page_name: string | null
  message: string
  image_count: number
  link: string | null
  status: FacebookPostStatus
  facebook_post_id: string | null
  error_message: string | null
  sent_at: string | null
  created_at: string
}

export interface SendFacebookPostPayload {
  product_id?: number
  product_ids?: number[]
  facebook_setting_id?: number
  message: string
  images?: string[]
  link?: string | null
}

export function useFacebookPosts() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const posts = useState<FacebookPostRecord[]>('facebook_posts_history', () => [])
  const isLoading = useState<boolean>('facebook_posts_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchFacebookPosts(): Promise<FacebookPostRecord[]> {
    if (!token.value) return posts.value
    isLoading.value = true
    try {
      const res = await $fetch<{ posts: FacebookPostRecord[] }>(`${apiBaseUrl}/posts/facebook`, {
        headers: authHeaders(),
      })
      posts.value = res.posts
      return res.posts
    } finally {
      isLoading.value = false
    }
  }

  async function publishToFacebook(payload: SendFacebookPostPayload): Promise<FacebookPostRecord> {
    const res = await $fetch<{ post: FacebookPostRecord }>(`${apiBaseUrl}/posts/facebook`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    await fetchFacebookPosts()
    return res.post
  }

  async function retryFacebookPost(id: number): Promise<FacebookPostRecord> {
    const res = await $fetch<{ post: FacebookPostRecord }>(
      `${apiBaseUrl}/posts/facebook/${id}/retry`,
      {
        method: 'POST',
        headers: authHeaders(),
      },
    )
    await fetchFacebookPosts()
    return res.post
  }

  async function deleteFacebookPost(id: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/posts/facebook/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    posts.value = posts.value.filter((item) => item.id !== id)
  }

  return {
    posts,
    isLoading,
    fetchFacebookPosts,
    publishToFacebook,
    retryFacebookPost,
    deleteFacebookPost,
  }
}
