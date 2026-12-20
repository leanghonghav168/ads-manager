import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  createProductMaxOptionSchema,
  stockInSchema,
} from './product-max-option.dto.js';
import type { ProductMaxOption } from './product-max-option.entity.js';
import { ProductMaxOptionService } from './product-max-option.service.js';
import type { Product } from './product.entity.js';
import type { StockBatch } from './stock-batch.entity.js';
import { getTodayDateString } from './stock-expiry.util.js';

describe('ProductMaxOptionService', () => {
  const sampleProduct: Product = {
    id: 1,
    name: 'Wireless Headphones',
    image: 'data:image/png;base64,abc=',
    price: 100,
    discount: 10, // effective base price = 90
    on_sell: true,
    category_id: 1,
    unittype_id: 1,
    variants: [
      {
        id: 11,
        product_id: 1,
        option_id: 1,
        option_name: 'Color',
        option_item_id: 101,
        name: 'Matte Black',
        image: null,
        price: 15,
      },
      {
        id: 12,
        product_id: 1,
        option_id: 1,
        option_name: 'Color',
        option_item_id: 102,
        name: 'Silver Frost',
        image: null,
        price: 20,
      },
      {
        id: 21,
        product_id: 1,
        option_id: 2,
        option_name: 'Edition',
        option_item_id: 201,
        name: 'Standard',
        image: null,
        price: 0,
      },
      {
        id: 22,
        product_id: 1,
        option_id: 2,
        option_name: 'Edition',
        option_item_id: 202,
        name: 'Pro',
        image: null,
        price: 35,
      },
    ],
  };

  const createDeps = () => {
    const store: ProductMaxOption[] = [];
    const batchStore: StockBatch[] = [];
    let seq = 1;
    let batchSeq = 1;

    const attachRelations = (row: ProductMaxOption): ProductMaxOption =>
      Object.assign({}, row, {
        product: sampleProduct,
        batches: batchStore
          .filter((b) => b.product_max_option_id === row.id)
          .map((b) => Object.assign({}, b)),
      });

    const maxOptionRepo = {
      find: vi.fn(async (options?: { where?: { product_id?: number } }) => {
        const filterPid = options?.where?.product_id;
        return store
          .filter((row) => filterPid === undefined || row.product_id === filterPid)
          .map((row) => attachRelations(row));
      }),
      findOne: vi.fn(
        async (options?: {
          where?: { id?: number; product_id?: number; combination_key?: string };
        }) => {
          const w = options?.where ?? {};
          const found = store.find((row) => {
            if (w.id !== undefined && row.id !== w.id) return false;
            if (w.product_id !== undefined && row.product_id !== w.product_id) return false;
            if (w.combination_key !== undefined && row.combination_key !== w.combination_key) {
              return false;
            }
            return true;
          });
          return found ? attachRelations(found) : null;
        },
      ),
      create: vi.fn((data: Partial<ProductMaxOption>) => data as ProductMaxOption),
      save: vi.fn(async (entityOrList: ProductMaxOption | ProductMaxOption[]) => {
        const items = Array.isArray(entityOrList) ? entityOrList : [entityOrList];
        for (const item of items) {
          if (item.id) {
            const idx = store.findIndex((row) => row.id === item.id);
            if (idx !== -1) {
              store[idx] = Object.assign({}, item);
              continue;
            }
          }
          const next = Object.assign({}, item, { id: seq++ });
          store.push(next);
          item.id = next.id;
        }
        return entityOrList;
      }),
      remove: vi.fn(async (entityOrList: ProductMaxOption | ProductMaxOption[]) => {
        const items = Array.isArray(entityOrList) ? entityOrList : [entityOrList];
        for (const entity of items) {
          const idx = store.findIndex((row) => row.id === entity.id);
          if (idx !== -1) store.splice(idx, 1);
        }
        return entityOrList;
      }),
      delete: vi.fn(async (criteria: { product_id?: number }) => {
        for (let i = store.length - 1; i >= 0; i -= 1) {
          const row = store[i];
          if (row && (criteria.product_id === undefined || row.product_id === criteria.product_id)) {
            store.splice(i, 1);
          }
        }
        return { affected: 1 };
      }),
    };

    const batchRepo = {
      findOne: vi.fn(async (options?: { where?: { id?: number } }) => {
        const id = options?.where?.id;
        const found = batchStore.find((b) => b.id === id);
        return found ? Object.assign({}, found) : null;
      }),
      create: vi.fn((data: Partial<StockBatch>) => data as StockBatch),
      save: vi.fn(async (entityOrList: StockBatch | StockBatch[]) => {
        const items = Array.isArray(entityOrList) ? entityOrList : [entityOrList];
        for (const item of items) {
          if (item.id) {
            const idx = batchStore.findIndex((b) => b.id === item.id);
            if (idx !== -1) {
              batchStore[idx] = Object.assign({}, item);
              continue;
            }
          }
          const next = Object.assign({}, item, {
            id: batchSeq++,
            created_at: new Date('2026-12-20T00:00:00.000Z'),
          });
          batchStore.push(next);
          item.id = next.id;
        }
        return entityOrList;
      }),
    };

    const productRepo = {
      findOne: vi.fn().mockResolvedValue(sampleProduct),
    };

    const service = new ProductMaxOptionService(
      maxOptionRepo as unknown as Repository<ProductMaxOption>,
      productRepo as unknown as Repository<Product>,
      batchRepo as unknown as Repository<StockBatch>,
    );

    return { service, maxOptionRepo, productRepo, batchRepo, store, batchStore };
  };

  it('validates that at least one option variant is selected in createProductMaxOptionSchema', () => {
    expect(
      createProductMaxOptionSchema.safeParse({
        product_id: 1,
        stock: 10,
      }).success,
    ).toBe(false);

    expect(
      createProductMaxOptionSchema.safeParse({
        product_id: 1,
        variant_ids: [11, 22],
        stock: 10,
      }).success,
    ).toBe(true);
  });

  it('creates a combined max option with auto-calculated total_price and supports manual override', async () => {
    const { service } = createDeps();

    // Base effective = 90, Matte Black = 15, Pro = 35 => 140
    const created = await service.create({
      product_id: 1,
      sku: 'WH-BLK-PRO',
      variant_ids: [11, 22],
      stock: 25,
    });

    expect(created).toMatchObject({
      product_id: 1,
      sku: 'WH-BLK-PRO',
      label: 'Color: Matte Black / Edition: Pro',
      combination_key: 'color:matte black|edition:pro',
      stock: 25,
      calculated_price: 140,
      total_price: 140,
      is_custom_price: false,
    });

    const overridden = await service.update(created.id, {
      stock: 30,
      total_price: 155.5,
    });
    expect(overridden).toMatchObject({
      stock: 30,
      calculated_price: 140,
      total_price: 155.5,
      is_custom_price: true,
    });

    const resetAuto = await service.update(created.id, {
      use_auto_price: true,
    });
    expect(resetAuto).toMatchObject({
      calculated_price: 140,
      total_price: 140,
      is_custom_price: false,
    });
  });

  it('rejects duplicate option groups in one combination and duplicate product combinations', async () => {
    const { service } = createDeps();

    await expect(
      service.create({
        product_id: 1,
        variant_ids: [11, 12], // two colors
        stock: 5,
      }),
    ).rejects.toThrow(BadRequestException);

    await service.create({
      product_id: 1,
      variant_ids: [11, 21],
      stock: 12,
    });

    await expect(
      service.create({
        product_id: 1,
        variant_ids: [21, 11], // same combination in different order
        stock: 8,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('generates cartesian combinations and preserves existing combinations with custom prices', async () => {
    const { service } = createDeps();

    await service.create({
      product_id: 1,
      variant_ids: [11, 21],
      stock: 99,
      total_price: 111,
    });

    const generated = await service.generateForProduct({
      product_id: 1,
      default_stock: 10,
    });

    expect(generated.created_count).toBe(3);
    expect(generated.skipped_count).toBe(1);
    expect(generated.max_options).toHaveLength(4);

    const preserved = generated.max_options.find(
      (item) => item.combination_key === 'color:matte black|edition:standard',
    );
    expect(preserved).toMatchObject({
      stock: 99,
      total_price: 111,
      is_custom_price: true,
    });

    const silverPro = generated.max_options.find(
      (item) => item.combination_key === 'color:silver frost|edition:pro',
    );
    expect(silverPro).toMatchObject({
      stock: 10,
      calculated_price: 145, // 90 + 20 + 35
      total_price: 145,
      is_custom_price: false,
    });
  });

  it('recalculates auto-priced combinations when product prices change without overwriting custom prices', async () => {
    const { service } = createDeps();

    const autoRow = await service.create({
      product_id: 1,
      variant_ids: [11, 21],
      stock: 15,
    });
    const customRow = await service.create({
      product_id: 1,
      variant_ids: [12, 22],
      stock: 8,
      total_price: 199,
    });

    const repricedProduct: Product = Object.assign({}, sampleProduct, {
      price: 200,
      discount: 0,
    });

    await service.recalculateForProduct(repricedProduct);

    const updatedAuto = await service.findById(autoRow.id);
    const updatedCustom = await service.findById(customRow.id);

    expect(updatedAuto).toMatchObject({
      calculated_price: 215, // 200 + 15 + 0
      total_price: 215,
      is_custom_price: false,
    });
    expect(updatedCustom).toMatchObject({
      calculated_price: 255, // 200 + 20 + 35
      total_price: 199,
      is_custom_price: true,
    });
  });

  it('syncForProduct removes stale partial combinations when a new option group is added', async () => {
    const { service, productRepo } = createDeps();

    // Initially product only has Color option
    const initialProduct: Product = {
      id: 1,
      name: 'Wireless Headphones',
      image: 'data:image/png;base64,abc=',
      price: 100,
      discount: 10,
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      variants: sampleProduct.variants.filter((v) => v.option_name === 'Color'),
    };
    productRepo.findOne.mockResolvedValueOnce(initialProduct);

    await service.generateForProduct({ product_id: 1, default_stock: 5 });
    expect(await service.findAll(1)).toHaveLength(2);

    // Update product to also include Edition option (2 x 2 = 4 max combinations)
    await service.syncForProduct(sampleProduct);

    const synced = await service.findAll(1);
    expect(synced).toHaveLength(4);
    expect(synced.map((row) => row.combination_key)).toEqual([
      'color:matte black|edition:standard',
      'color:matte black|edition:pro',
      'color:silver frost|edition:standard',
      'color:silver frost|edition:pro',
    ]);
  });

  it('creates and syncs one default ProductMaxOption row when a product has no options or variants', async () => {
    const { service, productRepo } = createDeps();

    const simpleProduct: Product = {
      id: 1,
      name: 'Basic Water Bottle',
      image: 'data:image/png;base64,abc=',
      price: 25,
      discount: 20, // effective = 20
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      variants: [],
    };
    productRepo.findOne.mockResolvedValue(simpleProduct);

    const generated = await service.generateForProduct({
      product_id: 1,
      default_stock: 0,
    });

    expect(generated.created_count).toBe(1);
    expect(generated.max_options).toHaveLength(1);
    expect(generated.max_options[0]).toMatchObject({
      product_id: 1,
      label: 'Default',
      combination_key: 'default',
      selected_options: [],
      stock: 0,
      calculated_price: 20,
      total_price: 20,
      is_custom_price: false,
    });

    // Adding stock to the default entry works normally
    const updated = await service.update(generated.max_options[0]!.id, { stock: 15 });
    expect(updated.stock).toBe(15);

    // Syncing when options are later added replaces 'default' with the full option combinations
    await service.syncForProduct(sampleProduct);
    const afterAddingOptions = await service.findAll(1);
    expect(afterAddingOptions).toHaveLength(4);
    expect(afterAddingOptions.some((row) => row.combination_key === 'default')).toBe(false);

    // Syncing back to no options recreates one 'default' row
    await service.syncForProduct(simpleProduct);
    const afterRemovingOptions = await service.findAll(1);
    expect(afterRemovingOptions).toHaveLength(1);
    expect(afterRemovingOptions[0]).toMatchObject({
      label: 'Default',
      combination_key: 'default',
      total_price: 20,
      stock: 0,
    });
  });

  it('validates stockInSchema and tracks batches with expiry status and write-off', async () => {
    const { service } = createDeps();

    const invalidDates = stockInSchema.safeParse({
      items: [
        {
          product_max_option_id: 1,
          qty: 5,
          stock_in_date: '2026-12-20',
          expired_date: '2026-12-10',
        },
      ],
    });
    expect(invalidDates.success).toBe(false);

    const created = await service.create({
      product_id: 1,
      variant_ids: [11, 21],
      stock: 0,
    });

    const today = getTodayDateString();
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 2);
    const expiredDateStr = getTodayDateString(yesterdayDate);

    const olderInDate = new Date();
    olderInDate.setDate(olderInDate.getDate() - 10);
    const olderInStr = getTodayDateString(olderInDate);

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 20);
    const futureDateStr = getTodayDateString(futureDate);

    // Add an expired batch and a fresh batch
    const result = await service.stockIn({
      items: [
        {
          product_max_option_id: created.id,
          qty: 5,
          stock_in_date: olderInStr,
          expired_date: expiredDateStr,
          note: 'Old batch',
        },
        {
          product_max_option_id: created.id,
          qty: 12,
          stock_in_date: today,
          expired_date: futureDateStr,
          note: 'Fresh batch',
        },
      ],
    });

    expect(result.updated_count).toBe(2);
    const opt = result.max_options[0]!;
    expect(opt.stock).toBe(17);
    expect(opt.expired_stock).toBe(5);
    expect(opt.sellable_stock).toBe(12);
    expect(opt.stock_in_date).toBe(today);
    expect(opt.expired_date).toBe(expiredDateStr);
    expect(opt.next_expired_date).toBe(futureDateStr);
    expect(opt.expiry_status).toBe('expired');
    expect(opt.batches).toHaveLength(2);

    // Write off the expired batch
    const expiredBatch = opt.batches.find((b) => b.expiry_status === 'expired')!;
    const afterWriteOff = await service.writeOffBatch(expiredBatch.id);
    expect(afterWriteOff.stock).toBe(12);
    expect(afterWriteOff.expired_stock).toBe(0);
    expect(afterWriteOff.sellable_stock).toBe(12);
    expect(afterWriteOff.expired_date).toBe(futureDateStr);
    expect(afterWriteOff.expiry_status).toBe('fresh');

    // Update the fresh batch qty, expired_date, and note
    const freshBatch = afterWriteOff.batches.find((b) => b.qty_remaining > 0)!;
    const soonDate = new Date();
    soonDate.setDate(soonDate.getDate() + 3);
    const soonDateStr = getTodayDateString(soonDate);

    await expect(
      service.updateBatch(freshBatch.id, {
        stock_in_date: today,
        expired_date: expiredDateStr,
      }),
    ).rejects.toThrow(BadRequestException);

    const updated = await service.updateBatch(freshBatch.id, {
      qty_remaining: 18,
      expired_date: soonDateStr,
      note: 'Updated count',
    });
    expect(updated.stock).toBe(18);
    expect(updated.expired_date).toBe(soonDateStr);
    expect(updated.expiry_status).toBe('expiring_soon');
    expect(updated.batches.find((b) => b.id === freshBatch.id)).toMatchObject({
      qty_in: 18,
      qty_remaining: 18,
      expired_date: soonDateStr,
      note: 'Updated count',
    });
  });
});
