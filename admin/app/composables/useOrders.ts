import type { CustomerTier } from './useCustomers'
import type { PriceSource } from './usePricing'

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
  box_price: number
  item_price: number
  price_tier: CustomerTier
  price_list_id: number | null
  unit_id: number | null
  price_source: PriceSource
  list_unit_price: number
  override_reason: string | null
  price_authorized_by_id: number | null
  is_negative_stock_authorized: boolean
  unit_name: string | null
  item_unit_name: string | null
  items_per_unit: number
  unit_qty: number
  item_qty: number
  qty: number
  line_total: number
  allocated_discount: number
  cost_per_item: number
  cost_total: number
  profit: number
  is_below_cost: boolean
}

export interface OrderDTO {
  id: number
  order_number: string
  customer_id: number | null
  customer_name: string
  customer_tier: CustomerTier
  price_list_id: number | null
  authorized_by_id: number | null
  payment_method: string
  status: string
  subtotal: number
  discount: number
  total: number
  total_cost: number
  profit: number
  has_below_cost: boolean
  note: string | null
  created_by_id: number | null
  created_at: string
  items: OrderItemDTO[]
}

export interface CreateOrderPayload {
  customer_id?: number | null
  customer_name?: string
  customer_tier?: CustomerTier
  price_list_id?: number | null
  payment_method: OrderPaymentMethod
  discount: number
  allow_below_cost?: boolean
  allow_negative_stock?: boolean
  note?: string | null
  items: Array<{
    product_max_option_id: number
    unit_id?: number | null
    unit_qty?: number
    item_qty?: number
    qty?: number
    manual_unit_price?: number | null
    override_reason?: string | null
  }>
}

export interface ProfitReportDTO {
  summary: {
    orders_count: number
    units_sold: number
    gross_revenue: number
    discounts: number
    net_revenue: number
    total_cost: number
    gross_profit: number
    margin_percent: number
    markup_percent: number
    below_cost_orders_count: number
  }
  inventory: {
    total_sellable_items: number
    total_expired_items: number
    total_stock_value: number
    potential_walk_in_revenue: number
    active_batches_count: number
  }
  by_day: Array<{
    date: string
    orders_count: number
    revenue: number
    cost: number
    profit: number
  }>
  by_product: Array<{
    product_id: number | null
    product_name: string
    option_label: string
    units_sold: number
    revenue: number
    cost: number
    profit: number
    margin_percent: number
  }>
  by_tier: Array<{
    tier: CustomerTier
    orders_count: number
    revenue: number
    cost: number
    profit: number
    margin_percent: number
  }>
  by_customer: Array<{
    customer_id: number | null
    customer_name: string
    customer_tier: CustomerTier
    orders_count: number
    units_sold: number
    revenue: number
    cost: number
    profit: number
    margin_percent: number
  }>
  low_margin_alerts: Array<{
    max_option_id: number
    product_id: number
    product_name: string
    option_label: string
    customer_tier: CustomerTier
    box_price: number
    item_price: number
    fifo_cost_per_unit: number
    fifo_cost_per_item: number
    margin_percent: number
    is_below_cost: boolean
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

  async function fetchProfitReport(days = '30'): Promise<ProfitReportDTO> {
    return $fetch<ProfitReportDTO>(
      `${apiBaseUrl}/orders/reports/profit?days=${encodeURIComponent(days)}`,
      {
        headers: authHeaders(),
      },
    )
  }

  return {
    orders,
    isLoading,
    fetchOrders,
    createOrder,
    cancelOrder,
    fetchProfitReport,
  }
}
