import { io, type Socket } from 'socket.io-client'

export type TelegramChatSourceType =
  | 'private'
  | 'business'
  | 'personal'
  | 'group'
  | 'supergroup'
export type TelegramChatMediaType =
  | 'photo'
  | 'video'
  | 'document'
  | 'sticker'
  | 'voice'
  | 'audio'

export interface TelegramPersonalAccountItem {
  id: number
  label: string
  phone_number_masked: string
  telegram_user_id: string | null
  username: string | null
  display_name: string | null
  is_active: boolean
  is_connected: boolean
  created_at: string
}

export interface TelegramChatConversationItem {
  id: number
  telegram_setting_id: number | null
  personal_account_id: number | null
  chat_id: string
  chat_type: TelegramChatSourceType
  customer_name: string
  customer_username: string | null
  is_business_chat: boolean
  is_personal_account: boolean
  business_connection_id: string | null
  snippet: string
  unread_count: number
  updated_time: string
}

export interface TelegramChatMessageItem {
  id: number
  conversation_id: number
  telegram_message_id: number | null
  message: string
  sender_id: string | null
  sender_name: string
  is_from_bot: boolean
  media_type: TelegramChatMediaType | null
  has_media: boolean
  media_file_name: string | null
  created_time: string
}

export interface TelegramChatMessageEvent {
  setting_id: number | null
  personal_account_id: number | null
  conversation_id: number
  chat_id: string
  conversation: TelegramChatConversationItem
  message: TelegramChatMessageItem
}

export interface TelegramChatConversationsEvent {
  setting_id: number | null
  personal_account_id: number | null
  conversations: TelegramChatConversationItem[]
}

let clientSocket: Socket | null = null
let activeToken: string | null = null

export function useTelegramChat() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const isConnected = useState<boolean>('tg_socket_connected', () => false)
  const socketError = useState<string>('tg_socket_error', () => '')
  const personalAccounts = useState<TelegramPersonalAccountItem[]>(
    'tg_personal_accounts',
    () => [],
  )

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
    const socket = io(`${apiBaseUrl}/telegram`, {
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

  function watchChat(opts?: {
    settingId?: number
    personalAccountId?: number
    conversationId?: number
  }) {
    const socket = connectSocket()
    if (!socket) return
    socket.emit('watch_chat', {
      settingId: opts?.settingId,
      personalAccountId: opts?.personalAccountId,
      conversationId: opts?.conversationId,
    })
  }

  function unwatchChat(opts?: {
    settingId?: number
    personalAccountId?: number
    conversationId?: number
  }) {
    if (import.meta.server || !clientSocket) return
    clientSocket.emit('unwatch_chat', {
      settingId: opts?.settingId,
      personalAccountId: opts?.personalAccountId,
      conversationId: opts?.conversationId,
    })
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

  async function fetchPersonalAccounts(): Promise<TelegramPersonalAccountItem[]> {
    if (!token.value) return personalAccounts.value
    const res = await $fetch<{ accounts: TelegramPersonalAccountItem[] }>(
      `${apiBaseUrl}/posts/telegram/chat/personal/accounts`,
      { headers: authHeaders() },
    )
    personalAccounts.value = res.accounts
    return res.accounts
  }

  async function sendPersonalLoginCode(payload: {
    api_id: number
    api_hash: string
    phone_number: string
    label?: string
  }): Promise<{
    auth_id: string
    phone_number: string
    is_code_via_app: boolean
  }> {
    return $fetch(`${apiBaseUrl}/posts/telegram/chat/personal/send-code`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
  }

  async function verifyPersonalLoginCode(payload: {
    auth_id: string
    phone_code?: string
    password?: string
  }): Promise<{
    requires_password: boolean
    password_hint: string | null
    account: TelegramPersonalAccountItem | null
  }> {
    const res = await $fetch<{
      requires_password: boolean
      password_hint: string | null
      account: TelegramPersonalAccountItem | null
    }>(`${apiBaseUrl}/posts/telegram/chat/personal/verify-code`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    if (res.account) {
      await fetchPersonalAccounts()
    }
    return res
  }

  async function removePersonalAccount(accountId: number): Promise<void> {
    await $fetch(`${apiBaseUrl}/posts/telegram/chat/personal/accounts/${accountId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    personalAccounts.value = personalAccounts.value.filter((a) => a.id !== accountId)
  }

  async function fetchChatConversations(opts?: {
    settingId?: number
    personalAccountId?: number
  }): Promise<{
    setting_id: number | null
    personal_account_id: number | null
    bot_username: string | null
    channel_title: string | null
    conversations: TelegramChatConversationItem[]
    telegram_error: string | null
  }> {
    const params = new URLSearchParams()
    if (opts?.personalAccountId) {
      params.set('personal_account_id', String(opts.personalAccountId))
    } else if (opts?.settingId) {
      params.set('setting_id', String(opts.settingId))
    }
    const qs = params.toString() ? `?${params.toString()}` : ''
    return $fetch(`${apiBaseUrl}/posts/telegram/chat/conversations${qs}`, {
      headers: authHeaders(),
    })
  }

  async function fetchChatMessages(
    conversationId: number,
    settingId?: number,
  ): Promise<{
    conversation_id: number
    setting_id: number | null
    personal_account_id: number | null
    chat_id: string
    chat_type: TelegramChatSourceType
    customer_name: string
    customer_username: string | null
    is_business_chat: boolean
    is_personal_account: boolean
    messages: TelegramChatMessageItem[]
    telegram_error: string | null
  }> {
    const query = settingId ? `?setting_id=${settingId}` : ''
    return $fetch(
      `${apiBaseUrl}/posts/telegram/chat/conversations/${conversationId}/messages${query}`,
      { headers: authHeaders() },
    )
  }

  async function fetchMessageMedia(messageId: number): Promise<{
    data_url: string
    mime_type: string
    file_name: string | null
  }> {
    return $fetch(`${apiBaseUrl}/posts/telegram/chat/messages/${messageId}/media`, {
      headers: authHeaders(),
    })
  }

  async function sendChatMessage(
    conversationId: number,
    message: string,
    opts?: {
      telegramSettingId?: number
      personalAccountId?: number
    },
  ): Promise<{ message: TelegramChatMessageItem }> {
    return $fetch(`${apiBaseUrl}/posts/telegram/chat/conversations/${conversationId}/send`, {
      method: 'POST',
      headers: authHeaders(),
      body: {
        message,
        ...(opts?.telegramSettingId ? { telegram_setting_id: opts.telegramSettingId } : {}),
        ...(opts?.personalAccountId ? { personal_account_id: opts.personalAccountId } : {}),
      },
    })
  }

  return {
    isConnected,
    socketError,
    personalAccounts,
    connectSocket,
    disconnectSocket,
    watchChat,
    unwatchChat,
    onSocketEvent,
    fetchPersonalAccounts,
    sendPersonalLoginCode,
    verifyPersonalLoginCode,
    removePersonalAccount,
    fetchChatConversations,
    fetchChatMessages,
    fetchMessageMedia,
    sendChatMessage,
  }
}
