import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Order } from '../order/order.entity.js';
import { createCustomerSchema } from './customer.dto.js';
import type { Customer } from './customer.entity.js';
import { CustomerService } from './customer.service.js';

describe('CustomerService', () => {
  const createDeps = () => {
    const store: Customer[] = [];
    const orders: Order[] = [];
    let seq = 1;

    const customerRepo = {
      find: vi.fn(async () => [...store].sort((a, b) => b.id - a.id)),
      findOne: vi.fn(async (opts?: { where?: { id?: number } }) => {
        return store.find((c) => c.id === opts?.where?.id) ?? null;
      }),
      create: vi.fn((data: Partial<Customer>) => Object.assign({}, data) as Customer),
      save: vi.fn(async (entity: Customer) => {
        if (entity.id) {
          const idx = store.findIndex((c) => c.id === entity.id);
          if (idx !== -1) {
            store[idx] = Object.assign({}, entity, { updated_at: new Date() });
            return store[idx]!;
          }
        }
        const saved = Object.assign({}, entity, {
          id: seq++,
          created_at: new Date('2026-12-23T00:00:00.000Z'),
          updated_at: new Date('2026-12-23T00:00:00.000Z'),
        });
        store.push(saved);
        return saved;
      }),
      remove: vi.fn(async (entity: Customer) => {
        const idx = store.findIndex((c) => c.id === entity.id);
        if (idx !== -1) store.splice(idx, 1);
        return entity;
      }),
    };

    const orderRepo = {
      find: vi.fn(async (opts?: { where?: { customer_id?: number; status?: string } }) =>
        orders.filter((o) => {
          if (opts?.where?.status && o.status !== opts.where.status) return false;
          if (opts?.where?.customer_id !== undefined && o.customer_id !== opts.where.customer_id) {
            return false;
          }
          return true;
        }),
      ),
    };

    const service = new CustomerService(
      customerRepo as unknown as Repository<Customer>,
      orderRepo as unknown as Repository<Order>,
    );

    return { service, store, orders };
  };

  it('validates customer tiers and creates/updates/toggles/deletes customers with order totals', async () => {
    expect(createCustomerSchema.safeParse({ name: '' }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ name: 'VIP Shop', tier: 'invalid' }).success).toBe(
      false,
    );

    const { service, orders } = createDeps();

    const specialCust = await service.create({
      name: 'Sokha Mart',
      phone: '012345678',
      tier: 'special',
      note: 'Wholesale buyer',
      is_active: true,
    });

    expect(specialCust).toMatchObject({
      id: 1,
      name: 'Sokha Mart',
      phone: '012345678',
      tier: 'special',
      is_active: true,
      orders_count: 0,
      total_spent: 0,
    });

    orders.push({
      id: 100,
      order_number: 'ORD-00100',
      customer_id: specialCust.id,
      customer_name: 'Sokha Mart',
      customer_tier: 'special',
      payment_method: 'Cash',
      status: 'completed',
      subtotal: 95,
      discount: 0,
      total: 95,
      note: null,
      created_by_id: 1,
      created_at: new Date(),
      items: [],
    });

    const list = await service.findAll();
    expect(list[0]).toMatchObject({
      orders_count: 1,
      total_spent: 95,
    });

    const toggled = await service.toggleActive(specialCust.id);
    expect(toggled.is_active).toBe(false);

    const updated = await service.update(specialCust.id, { tier: 'normal', name: 'Sokha Co.' });
    expect(updated).toMatchObject({ tier: 'normal', name: 'Sokha Co.' });

    await service.remove(specialCust.id);
    await expect(service.update(specialCust.id, { name: 'Missing' })).rejects.toThrow(
      NotFoundException,
    );
  });
});
