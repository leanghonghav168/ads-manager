import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { Product } from '../product/product.entity.js';
import { createOrderSchema } from './order.dto.js';
import { Order } from './order.entity.js';
import { OrderService } from './order.service.js';

describe('OrderService', () => {
  const createDeps = () => {
    const productStore: Product[] = [
      {
        id: 1,
        name: 'Sniker Shoe',
        image: 'data:image/png;base64,abc=',
        price: 18,
        discount: 0,
        on_sell: true,
        category_id: 1,
        unittype_id: 1,
        unit_type: {
          id: 1,
          unit_name_id: 1,
          name: 'box',
          item_unit_id: 2,
          item_name: 'piece',
          item: 12,
          active: true,
        },
        variants: [],
      },
      {
        id: 2,
        name: 'Hidden Product',
        image: 'data:image/png;base64,xyz=',
        price: 30,
        discount: 0,
        on_sell: false,
        category_id: 1,
        unittype_id: 1,
        variants: [],
      },
    ];

    const maxOptionStore: ProductMaxOption[] = [
      {
        id: 10,
        product_id: 1,
        sku: 'SNK-40-GRN',
        label: 'Size: 40 / Color: Green',
        combination_key: 'color:green|size:40',
        selected_options: [],
        stock: 36,
        calculated_price: 20,
        total_price: 20,
        is_custom_price: false,
      },
      {
        id: 11,
        product_id: 2,
        sku: 'HID-DEF',
        label: 'Default',
        combination_key: 'default',
        selected_options: [],
        stock: 5,
        calculated_price: 30,
        total_price: 30,
        is_custom_price: false,
      },
    ];

    const orderStore: Order[] = [];
    let orderSeq = 1;
    let itemSeq = 1;

    const manager = {
      find: vi.fn(async (entityClass: unknown) => {
        if (entityClass === ProductMaxOption) {
          return maxOptionStore.map((row) => Object.assign({}, row));
        }
        if (entityClass === Product) {
          return productStore.map((row) => Object.assign({}, row));
        }
        return [];
      }),
      findOne: vi.fn(async (entityClass: unknown, options?: { where?: { id?: number } }) => {
        if (entityClass === Order) {
          const found = orderStore.find((o) => o.id === options?.where?.id);
          return found ? Object.assign({}, found) : null;
        }
        return null;
      }),
      create: vi.fn((_entityClass: unknown, data: Record<string, unknown>) =>
        Object.assign({}, data),
      ),
      save: vi.fn(async (entityClass: unknown, payload: unknown) => {
        if (entityClass === ProductMaxOption) {
          const list = Array.isArray(payload) ? payload : [payload];
          for (const item of list as ProductMaxOption[]) {
            const idx = maxOptionStore.findIndex((row) => row.id === item.id);
            if (idx !== -1) {
              maxOptionStore[idx] = Object.assign({}, item);
            }
          }
          return payload;
        }

        if (entityClass === Order) {
          const order = payload as Order;
          if (!order.id) {
            order.id = orderSeq++;
            order.created_at = new Date('2026-12-18T10:00:00.000Z');
            order.items = (order.items ?? []).map((item) =>
              Object.assign({}, item, { id: itemSeq++, order_id: order.id }),
            );
            orderStore.push(Object.assign({}, order));
          } else {
            const idx = orderStore.findIndex((o) => o.id === order.id);
            if (idx !== -1) {
              orderStore[idx] = Object.assign({}, order);
            }
          }
          return order;
        }
        return payload;
      }),
    };

    const orderRepo = {
      find: vi.fn(async () =>
        [...orderStore].sort((a, b) => b.id - a.id).map((o) => Object.assign({}, o)),
      ),
      findOne: vi.fn(async (options?: { where?: { id?: number } }) => {
        const found = orderStore.find((o) => o.id === options?.where?.id);
        return found ? Object.assign({}, found) : null;
      }),
    };

    const dataSource = {
      transaction: vi.fn(async (callback: (tx: typeof manager) => Promise<unknown>) =>
        callback(manager),
      ),
    };

    const service = new OrderService(
      orderRepo as unknown as Repository<Order>,
      dataSource as unknown as DataSource,
    );

    return { service, maxOptionStore, orderStore };
  };

  it('validates items and payment_method in createOrderSchema', () => {
    expect(createOrderSchema.safeParse({ items: [] }).success).toBe(false);

    const parsed = createOrderSchema.safeParse({
      customer_name: '  ',
      payment_method: 'QR / Bank',
      discount: 2,
      items: [{ product_max_option_id: 10, qty: 2 }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.customer_name).toBe('Walk-in Customer');
      expect(parsed.data.payment_method).toBe('QR / Bank');
    }
    const parsedUnit = createOrderSchema.safeParse({
      customer_name: 'Unit Buyer',
      payment_method: 'Cash',
      items: [{ product_max_option_id: 10, unit_qty: 1, item_qty: 2 }],
    });
    expect(parsedUnit.success).toBe(true);
  });

  it('creates an order, deducts stock, and converts unit_qty + item_qty into base items', async () => {
    const { service, maxOptionStore } = createDeps();

    // 1 box (12 pieces) + 2 pieces = 14 items * $20 = $280
    const unitOrder = await service.create(
      {
        customer_name: 'Alice',
        payment_method: 'Card',
        discount: 10,
        note: 'Box + loose item order',
        items: [{ product_max_option_id: 10, unit_qty: 1, item_qty: 2 }],
      },
      7,
    );

    expect(unitOrder).toMatchObject({
      id: 1,
      order_number: 'ORD-00001',
      customer_name: 'Alice',
      payment_method: 'Card',
      status: 'completed',
      subtotal: 280,
      discount: 10,
      total: 270,
      note: 'Box + loose item order',
      created_by_id: 7,
    });
    expect(unitOrder.items).toHaveLength(1);
    expect(unitOrder.items[0]).toMatchObject({
      product_id: 1,
      product_max_option_id: 10,
      unit_name: 'box',
      item_unit_name: 'piece',
      items_per_unit: 12,
      unit_qty: 1,
      item_qty: 2,
      qty: 14,
      unit_price: 20,
      line_total: 280,
    });
    expect(maxOptionStore[0]?.stock).toBe(22);
  });

  it('rejects insufficient stock, off-sell products, and unknown options', async () => {
    const { service } = createDeps();

    await expect(
      service.create({
        customer_name: 'Walk-in Customer',
        payment_method: 'Cash',
        discount: 0,
        note: null,
        items: [{ product_max_option_id: 10, unit_qty: 0, item_qty: 0, qty: 99 }],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({
        customer_name: 'Walk-in Customer',
        payment_method: 'Cash',
        discount: 0,
        note: null,
        items: [{ product_max_option_id: 11, unit_qty: 0, item_qty: 0, qty: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({
        customer_name: 'Walk-in Customer',
        payment_method: 'Cash',
        discount: 0,
        note: null,
        items: [{ product_max_option_id: 999, unit_qty: 0, item_qty: 0, qty: 1 }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('cancels a completed order and restores ProductMaxOption stock', async () => {
    const { service, maxOptionStore } = createDeps();

    const created = await service.create({
      customer_name: 'Bob',
      payment_method: 'Cash',
      discount: 0,
      note: null,
      items: [{ product_max_option_id: 10, unit_qty: 0, item_qty: 0, qty: 4 }],
    });
    expect(maxOptionStore[0]?.stock).toBe(32);

    const cancelled = await service.cancel(created.id);
    expect(cancelled.status).toBe('cancelled');
    expect(maxOptionStore[0]?.stock).toBe(36);

    await expect(service.cancel(created.id)).rejects.toThrow(BadRequestException);
  });
});
