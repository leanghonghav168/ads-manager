import { io, type Socket } from 'socket.io-client'
import type { FacebookCommentItem, FacebookCommentReply } from './useFacebookPosts'

export interface FacebookLiveVideoItem {
  id: string
  title: string | null
  description: string | null
  status: string
  permalink_url: string | null
  live_views: number | null
  creation_time: string | null
}

export interface FacebookLiveCommentsSnapshot {
  live_video_id: string
  status: string | null
  live_views: number | null
  title: string | null
  permalink_url: string | null
  comments: FacebookCommentItem[]
  facebook_error: string | null
}

export interface FacebookPostCommentEvent {
  postId: number
  type: 'comment' | 'reply'
  parentCommentId?: string
  comment?: FacebookCommentItem
  reply?: FacebookCommentReply
}

export interface FacebookPostEngagementEvent {
  postId: number
  likes_count: number
  comments_count: number
  shares_count: number
}

export interface FacebookLiveCommentEvent extends FacebookCommentItem {
  targetObjectId: string
}

export interface FacebookLiveReplyEvent {
  parentCommentId: string
  reply: FacebookCommentReply
}

export interface FacebookLiveStatusEvent {
  liveVideoId: string
  mode: 'sse' | 'polling' | 'webhook' | 'ended' | 'error'
  live_views?: number | null
  status?: string | null
  message?: string
}

let clientSocket: Socket | null = null
let activeToken: string | null = null

export function useFacebookSocket() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const isConnected = useState<boolean>('fb_socket_connected', () => false)
  const socketError = useState<string>('fb_socket_error', () => '')

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  function connectSocket(): Socket | null {
    if (import.meta.server || !token.value) return null

    if (clientSocket && activeToken === token.value) {
      if (!clientSocket.connected) {
        clientSocket.connect()
      }
      return clientSocket
    }

    if (clientSocket) {
      clientSocket.disconnect()
      clientSocket = null
    }

    activeToken = token.value
    const socket = io(`${apiBaseUrl}/facebook`, {
      auth: { token: token.value },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
    })

    socket.on('connect', () => {
      isConnected.value = true
      socketError.value = ''
    })

    socket.on('disconnect', () => {
      isConnected.value = false
    })

    socket.on('connect_error', (err) => {
      const i18n = tryUseNuxtApp()?.$i18n as { t?: (key: string) => string } | undefined
      isConnected.value = false
      socketError.value =
        err?.message || i18n?.t?.('fbLive.errSocketConnection') || 'WebSocket connection failed.'
    })

    clientSocket = socket
    return socket
  }

  function disconnectSocket() {
    if (import.meta.server || !clientSocket) return
    clientSocket.disconnect()
    clientSocket = null
    activeToken = null
    isConnected.value = false
  }

  function watchPost(postId: number) {
    const socket = connectSocket()
    if (!socket) return
    socket.emit('watch_post', { postId })
  }

  function unwatchPost(postId: number) {
    if (import.meta.server || !clientSocket) return
    clientSocket.emit('unwatch_post', { postId })
  }

  function watchLive(liveVideoId: string, settingId?: number) {
    const socket = connectSocket()
    if (!socket) return
    socket.emit('watch_live', { liveVideoId, settingId })
  }

  function unwatchLive(liveVideoId: string, settingId?: number) {
    if (import.meta.server || !clientSocket) return
    clientSocket.emit('unwatch_live', { liveVideoId, settingId })
  }

  function onSocketEvent<T = unknown>(
    event: string,
    handler: (payload: T) => void,
  ): () => void {
    const socket = connectSocket()
    if (!socket) return () => {}
    const listener = (payload: T) => {
      handler(payload)
    }
    socket.on(event, listener)
    return () => {
      socket.off(event, listener)
    }
  }

  async function fetchWebhookConfig(): Promise<{
    webhook_path: string
    verify_token: string
  }> {
    return $fetch<{ webhook_path: string; verify_token: string }>(
      `${apiBaseUrl}/posts/facebook/live/webhook-config`,
      { headers: authHeaders() },
    )
  }

  async function fetchLiveVideos(settingId?: number): Promise<{
    setting_id: number
    page_id: string
    page_name: string | null
    live_videos: FacebookLiveVideoItem[]
  }> {
    const query = settingId ? `?setting_id=${settingId}` : ''
    return $fetch(`${apiBaseUrl}/posts/facebook/live/videos${query}`, {
      headers: authHeaders(),
    })
  }

  async function fetchLiveCommentsSnapshot(
    liveVideoId: string,
    settingId?: number,
  ): Promise<FacebookLiveCommentsSnapshot> {
    const query = settingId ? `?setting_id=${settingId}` : ''
    return $fetch(
      `${apiBaseUrl}/posts/facebook/live/${encodeURIComponent(liveVideoId)}/comments${query}`,
      { headers: authHeaders() },
    )
  }

  async function commentOnLiveVideo(
    liveVideoId: string,
    message: string,
    facebookSettingId?: number,
  ): Promise<{ comment: FacebookCommentReply }> {
    return $fetch(
      `${apiBaseUrl}/posts/facebook/live/${encodeURIComponent(liveVideoId)}/comment`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          message,
          ...(facebookSettingId ? { facebook_setting_id: facebookSettingId } : {}),
        },
      },
    )
  }

  async function replyToLiveComment(
    commentId: string,
    message: string,
    facebookSettingId?: number,
    liveVideoId?: string,
  ): Promise<{ comment: FacebookCommentReply }> {
    const query = liveVideoId ? `?live_video_id=${encodeURIComponent(liveVideoId)}` : ''
    return $fetch(
      `${apiBaseUrl}/posts/facebook/live/comments/${encodeURIComponent(commentId)}/reply${query}`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          message,
          ...(facebookSettingId ? { facebook_setting_id: facebookSettingId } : {}),
        },
      },
    )
  }

  async function hideLiveComment(
    commentId: string,
    isHidden: boolean,
    facebookSettingId?: number,
  ): Promise<{ ok: true; comment_id: string; is_hidden: boolean }> {
    return $fetch(
      `${apiBaseUrl}/posts/facebook/live/comments/${encodeURIComponent(commentId)}/hide`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: {
          is_hidden: isHidden,
          ...(facebookSettingId ? { facebook_setting_id: facebookSettingId } : {}),
        },
      },
    )
  }

  return {
    isConnected,
    socketError,
    connectSocket,
    disconnectSocket,
    watchPost,
    unwatchPost,
    watchLive,
    unwatchLive,
    onSocketEvent,
    fetchWebhookConfig,
    fetchLiveVideos,
    fetchLiveCommentsSnapshot,
    commentOnLiveVideo,
    replyToLiveComment,
    hideLiveComment,
  }
}
