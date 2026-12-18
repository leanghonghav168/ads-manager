export type OrderPaymentMethod = 'Cash' | 'Card' | 'QR / Bank'

export interface OrderItemDTO {
  id: number
  order_id: number
  product_id: number | null
  product_max_option_id: number | null
  product_name: string
  product_image: string
  option_label: string
  sku: string | null
  unit_price: number
  unit_name: string | null
  item_unit_name: string | null
  items_per_unit: number
  unit_qty: number
  item_qty: number
  qty: number
  line_total: number
}

export interface OrderDTO {
  id: number
  order_number: string
  customer_name: string
  payment_method: string
  status: string
  subtotal: number
  discount: number
  total: number
  note: string | null
  created_by_id: number | null
  created_at: string
  items: OrderItemDTO[]
}

export interface CreateOrderPayload {
  customer_name?: string
  payment_method: OrderPaymentMethod
  discount: number
  note?: string | null
  items: Array<{
    product_max_option_id: number
    unit_qty?: number
    item_qty?: number
    qty?: number
  }>
}

export function useOrders() {
  const config = useRuntimeConfig()
  const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
  const { token } = useAuth()

  const orders = useState<OrderDTO[]>('sell_orders', () => [])
  const isLoading = useState<boolean>('sell_orders_loading', () => false)

  function authHeaders() {
    return {
      Authorization: `Bearer ${token.value ?? ''}`,
    }
  }

  async function fetchOrders(): Promise<OrderDTO[]> {
    if (!token.value) return orders.value
    isLoading.value = true
    try {
      const res = await $fetch<{ orders: OrderDTO[] }>(`${apiBaseUrl}/orders`, {
        headers: authHeaders(),
      })
      orders.value = res.orders
      return res.orders
    } finally {
      isLoading.value = false
    }
  }

  async function createOrder(payload: CreateOrderPayload): Promise<OrderDTO> {
    const res = await $fetch<{ order: OrderDTO }>(`${apiBaseUrl}/orders`, {
      method: 'POST',
      headers: authHeaders(),
      body: payload,
    })
    orders.value.unshift(res.order)
    return res.order
  }

  async function cancelOrder(id: number): Promise<OrderDTO> {
    const res = await $fetch<{ order: OrderDTO }>(`${apiBaseUrl}/orders/${id}/cancel`, {
      method: 'PATCH',
      headers: authHeaders(),
    })
    const index = orders.value.findIndex((order) => order.id === id)
    if (index !== -1) {
      orders.value[index] = res.order
    }
    return res.order
  }

  return {
    orders,
    isLoading,
    fetchOrders,
    createOrder,
    cancelOrder,
  }
}
