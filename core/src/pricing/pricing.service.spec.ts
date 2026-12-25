import type { Repository } from 'typeorm';
import type { Customer } from '../customer/customer.entity.js';
import type { ProductMaxOption } from '../product/product-max-option.entity.js';
import type { ProductPriceTier } from '../product/product-price-tier.entity.js';
import type { Product } from '../product/product.entity.js';
import type { ProductUnit } from '../unit/product-unit.entity.js';
import type { CustomerProductPrice } from './customer-product-price.entity.js';
import type { PriceAuditLog } from './price-audit-log.entity.js';
import type { PriceListItem } from './price-list-item.entity.js';
import type { PriceList } from './price-list.entity.js';
import { PricingService } from './pricing.service.js';

describe('PricingService', () => {
  const createDeps = () => {
    const priceListsStore: PriceList[] = [
      {
        id: 1,
        code: 'RETAIL',
        name: 'Retail',
        customer_group: 'retail',
        description: null,
        is_default: true,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 2,
        code: 'WHOLESALE',
        name: 'Wholesale',
        customer_group: 'wholesale',
        description: null,
        is_default: false,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 3,
        code: 'VIP',
        name: 'VIP',
        customer_group: 'vip',
        description: null,
        is_default: false,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];
    const priceListItemsStore: PriceListItem[] = [];
    const customerPricesStore: CustomerProductPrice[] = [];
    const auditLogsStore: PriceAuditLog[] = [];
    let itemSeq = 1;
    let custPriceSeq = 1;
    let auditSeq = 1;

    const sampleProduct: Product = {
      id: 1,
      name: 'Coca-Cola',
      image: 'img',
      price: 10,
      discount: 0,
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      unit_type: {
        id: 1,
        unit_name_id: 20,
        name: 'Case',
        item_unit_id: 10,
        item_name: 'Can',
        item: 24,
        active: true,
      },
      variants: [],
    };

    const maxOptionsStore: ProductMaxOption[] = [
      {
        id: 100,
        product_id: 1,
        sku: 'COKE-24',
        label: 'Default',
        combination_key: 'default',
        selected_options: [],
        stock: 100,
        calculated_price: 0.5,
        total_price: 0.5,
        is_custom_price: false,
        product: sampleProduct,
        price_tiers: [],
      },
    ];

    const customersStore: Customer[] = [
      {
        id: 50,
        name: 'VIP Store A',
        phone: null,
        tier: 'normal',
        price_list_id: 2, // WHOLESALE
        allow_negative_stock: false,
        note: null,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    const productUnitsStore: ProductUnit[] = [
      {
        id: 1,
        product_id: 1,
        unit_id: 10,
        unit: { id: 10, name: 'Can', active: true },
        conversion_to_base: 1,
        is_base_unit: true,
        is_default_purchase: false,
        is_default_sell: true,
        barcode: null,
        is_active: true,
        created_at: new Date(),
      },
      {
        id: 2,
        product_id: 1,
        unit_id: 20,
        unit: { id: 20, name: 'Case', active: true },
        conversion_to_base: 24,
        is_base_unit: false,
        is_default_purchase: true,
        is_default_sell: false,
        barcode: null,
        is_active: true,
        created_at: new Date(),
      },
    ];

    const priceListRepo = {
      find: vi.fn(async () => priceListsStore.map((r) => ({ ...r }))),
      findOne: vi.fn(async (opts?: { where?: { id?: number; code?: string } }) => {
        const found = priceListsStore.find(
          (pl) =>
            (opts?.where?.id === undefined || pl.id === opts.where.id) &&
            (opts?.where?.code === undefined || pl.code === opts.where.code),
        );
        return found ? { ...found } : null;
      }),
    };

    const priceListItemRepo = {
      find: vi.fn(async (opts?: { where?: { price_list_id?: number; is_active?: boolean } }) =>
        priceListItemsStore
          .filter(
            (r) =>
              (opts?.where?.price_list_id === undefined ||
                r.price_list_id === opts.where.price_list_id) &&
              (opts?.where?.is_active === undefined || r.is_active === opts.where.is_active),
          )
          .map((r) => ({ ...r })),
      ),
      create: vi.fn((d: Partial<PriceListItem>) => d as PriceListItem),
      save: vi.fn(async (entity: PriceListItem) => {
        if (entity.id) {
          const idx = priceListItemsStore.findIndex((r) => r.id === entity.id);
          if (idx !== -1) priceListItemsStore[idx] = { ...entity };
          return entity;
        }
        const saved = { ...entity, id: itemSeq++, created_at: new Date() };
        priceListItemsStore.push(saved);
        entity.id = saved.id;
        return saved;
      }),
    };

    const customerPriceRepo = {
      find: vi.fn(async (opts?: { where?: { customer_id?: number; is_active?: boolean } }) =>
        customerPricesStore
          .filter(
            (r) =>
              (opts?.where?.customer_id === undefined ||
                r.customer_id === opts.where.customer_id) &&
              (opts?.where?.is_active === undefined || r.is_active === opts.where.is_active),
          )
          .map((r) => ({ ...r })),
      ),
      create: vi.fn((d: Partial<CustomerProductPrice>) => d as CustomerProductPrice),
      save: vi.fn(async (entity: CustomerProductPrice) => {
        if (entity.id) {
          const idx = customerPricesStore.findIndex((r) => r.id === entity.id);
          if (idx !== -1) customerPricesStore[idx] = { ...entity };
          return entity;
        }
        const saved = { ...entity, id: custPriceSeq++, created_at: new Date() };
        customerPricesStore.push(saved);
        entity.id = saved.id;
        return saved;
      }),
    };

    const auditRepo = {
      find: vi.fn(async () => [...auditLogsStore]),
      create: vi.fn((d: Partial<PriceAuditLog>) => d as PriceAuditLog),
      save: vi.fn(async (entity: PriceAuditLog) => {
        const saved = { ...entity, id: auditSeq++, created_at: new Date() };
        auditLogsStore.push(saved);
        return saved;
      }),
    };

    const maxOptionRepo = {
      find: vi.fn(async () => maxOptionsStore),
      findOne: vi.fn(async () => maxOptionsStore[0]!),
    };

    const customerRepo = {
      findOne: vi.fn(async (opts?: { where?: { id?: number } }) =>
        customersStore.find((c) => c.id === opts?.where?.id) ?? null,
      ),
    };

    const productUnitRepo = {
      find: vi.fn(async () => productUnitsStore),
    };

    const legacyTierRepo = { find: vi.fn(async () => []) };

    const service = new PricingService(
      priceListRepo as unknown as Repository<PriceList>,
      priceListItemRepo as unknown as Repository<PriceListItem>,
      customerPriceRepo as unknown as Repository<CustomerProductPrice>,
      auditRepo as unknown as Repository<PriceAuditLog>,
      maxOptionRepo as unknown as Repository<ProductMaxOption>,
      customerRepo as unknown as Repository<Customer>,
      productUnitRepo as unknown as Repository<ProductUnit>,
      legacyTierRepo as unknown as Repository<ProductPriceTier>,
    );

    return { service, priceListItemsStore, customerPricesStore, auditLogsStore };
  };

  it('resolves prices with priority Customer Price -> Price List -> Product Default and preserves historical versions', async () => {
    const { service, priceListItemsStore, auditLogsStore } = createDeps();

    // Priority 3: Product default ($0.50 / Can, $12 / Case)
    const defaultPrices = await service.resolveEffectivePrices({
      optionIds: [100],
      date: '2026-12-25',
    });
    expect(defaultPrices.find((p) => p.unit_id === 10)).toMatchObject({
      selling_price: 0.5,
      price_source: 'product_default',
    });
    expect(defaultPrices.find((p) => p.unit_id === 20)).toMatchObject({
      selling_price: 12,
      price_source: 'product_default',
    });

    // Priority 2: Assign WHOLESALE Case price ($9.00) -> then update to $9.25 (old row archived, audit logged)
    await service.upsertPriceListItem(
      2,
      {
        product_max_option_id: 100,
        unit_id: 20,
        selling_price: 9.0,
        effective_from: '2026-12-01',
      },
      1,
    );
    await service.upsertPriceListItem(
      2,
      {
        product_max_option_id: 100,
        unit_id: 20,
        selling_price: 9.25,
        effective_from: '2026-12-20',
      },
      1,
    );
    expect(priceListItemsStore).toHaveLength(2);
    expect(priceListItemsStore[0]!.is_active).toBe(false);
    expect(priceListItemsStore[0]!.selling_price).toBe(9.0);
    expect(priceListItemsStore[1]!.is_active).toBe(true);
    expect(priceListItemsStore[1]!.selling_price).toBe(9.25);

    const listResolved = await service.resolveEffectivePrices({
      optionIds: [100],
      customerId: 50,
      date: '2026-12-25',
    });
    expect(listResolved.find((p) => p.unit_id === 20)).toMatchObject({
      selling_price: 9.25,
      price_source: 'price_list',
    });

    // Priority 1: Customer-specific Case price ($8.50) overrides WHOLESALE Price List ($9.25)
    await service.upsertCustomerProductPrice(
      {
        customer_id: 50,
        product_max_option_id: 100,
        unit_id: 20,
        selling_price: 8.5,
        effective_from: '2026-12-24',
        note: 'Contract special',
      },
      1,
    );
    const custResolved = await service.resolveEffectivePrices({
      optionIds: [100],
      customerId: 50,
      date: '2026-12-25',
    });
    expect(custResolved.find((p) => p.unit_id === 20)).toMatchObject({
      selling_price: 8.5,
      price_source: 'customer_price',
    });
    // Base unit (Can) still falls back to product default $0.50
    expect(custResolved.find((p) => p.unit_id === 10)).toMatchObject({
      selling_price: 0.5,
      price_source: 'product_default',
    });
    expect(auditLogsStore).toHaveLength(3);
  });
});
