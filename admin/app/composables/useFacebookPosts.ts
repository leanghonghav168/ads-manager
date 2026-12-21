export type FacebookPostStatus = 'sent' | 'failed'

export interface FacebookPostSellStats {
  orders_count: number
  units_sold: number
  revenue: number
}

export interface FacebookCommentReply {
  id: string
  message: string
  author_name: string
  author_id: string | null
  created_time: string | null
  like_count: number
}

export interface FacebookCommentItem extends FacebookCommentReply {
  comment_count: number
  replies: FacebookCommentReply[]
}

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
  likes_count: number
  comments_count: number
  shares_count: number
  engagement_synced_at: string | null
  sell_stats: FacebookPostSellStats
  error_message: string | null
  sent_at: string | null
  created_at: string
}

export interface FacebookPostDetailRecord extends FacebookPostRecord {
  images: string[]
}

export interface FacebookPostEngagementResult {
  post: FacebookPostRecord
  likes_count: number
  comments_count: number
  shares_count: number
  sell_stats: FacebookPostSellStats
  comments: FacebookCommentItem[]
  facebook_error: string | null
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

  function replacePostInState(updated: FacebookPostRecord) {
    const idx = posts.value.findIndex((item) => item.id === updated.id)
    if (idx !== -1) {
      posts.value.splice(idx, 1, updated)
    }
  }

  async function fetchFacebookPostDetail(id: number): Promise<FacebookPostDetailRecord> {
    const res = await $fetch<{ post: FacebookPostDetailRecord }>(
      `${apiBaseUrl}/posts/facebook/${id}`,
      {
        headers: authHeaders(),
      },
    )
    replacePostInState(res.post)
    return res.post
  }

  async function fetchFacebookPostEngagement(
    id: number,
  ): Promise<FacebookPostEngagementResult> {
    const res = await $fetch<FacebookPostEngagementResult>(
      `${apiBaseUrl}/posts/facebook/${id}/engagement`,
      {
        headers: authHeaders(),
      },
    )
    replacePostInState(res.post)
    return res
  }

  async function commentOnFacebookPost(
    postId: number,
    message: string,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostRecord }> {
    const res = await $fetch<{ comment: FacebookCommentReply; post: FacebookPostRecord }>(
      `${apiBaseUrl}/posts/facebook/${postId}/comments`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: { message },
      },
    )
    replacePostInState(res.post)
    return res
  }

  async function replyToFacebookComment(
    postId: number,
    commentId: string,
    message: string,
  ): Promise<{ comment: FacebookCommentReply; post: FacebookPostRecord }> {
    const res = await $fetch<{ comment: FacebookCommentReply; post: FacebookPostRecord }>(
      `${apiBaseUrl}/posts/facebook/${postId}/comments/${encodeURIComponent(commentId)}/reply`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: { message },
      },
    )
    replacePostInState(res.post)
    return res
  }

  async function syncFacebookPagePosts(facebookSettingId?: number): Promise<{
    synced: number
    imported: number
    posts: FacebookPostRecord[]
  }> {
    const res = await $fetch<{ synced: number; imported: number; posts: FacebookPostRecord[] }>(
      `${apiBaseUrl}/posts/facebook/sync-page`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: facebookSettingId ? { facebook_setting_id: facebookSettingId } : {},
      },
    )
    posts.value = res.posts
    return res
  }

  return {
    posts,
    isLoading,
    fetchFacebookPosts,
    fetchFacebookPostDetail,
    publishToFacebook,
    retryFacebookPost,
    deleteFacebookPost,
    fetchFacebookPostEngagement,
    commentOnFacebookPost,
    replyToFacebookComment,
    syncFacebookPagePosts,
  }
}
