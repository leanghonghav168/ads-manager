import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Category } from '../category/category.entity.js';
import type { ProductOption } from '../option/option.entity.js';
import type { UnitType } from '../unit/unit-type.entity.js';
import type { ProductVariant } from './product-variant.entity.js';
import { createProductSchema } from './product.dto.js';
import type { Product } from './product.entity.js';
import { ProductService } from './product.service.js';

describe('ProductService', () => {
  const createDeps = () => {
    const productRepo = {
      find: vi.fn().mockResolvedValue([]),
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((data: Partial<Product>) => data as Product),
      save: vi.fn(async (entity: Product) => Object.assign(entity, { id: entity.id ?? 1 })),
      remove: vi.fn(async (entity: Product) => entity),
    };

    const variantRepo = {
      create: vi.fn((data: Partial<ProductVariant>) => data as ProductVariant),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      save: vi.fn(async (items: ProductVariant[]) => items),
    };

    const categoryRepo = {
      findOne: vi.fn().mockResolvedValue({ id: 1, name: 'Electronics', image: null }),
    };

    const unitTypeRepo = {
      findOne: vi.fn().mockResolvedValue({ id: 1, name: 'box', item: 12, active: true }),
    };

    const optionRepo = {
      find: vi.fn().mockResolvedValue([
        {
          id: 10,
          name: 'Color',
          product_items: [
            { id: 101, name: 'Matte Black', option_id: 10 },
            { id: 102, name: 'Silver Frost', option_id: 10 },
          ],
        },
      ]),
    };

    const maxOptionService = {
      generateForProduct: vi.fn().mockResolvedValue({
        created_count: 1,
        skipped_count: 0,
        max_options: [],
      }),
      recalculateForProduct: vi.fn().mockResolvedValue(undefined),
      syncForProduct: vi.fn().mockResolvedValue(undefined),
    };

    const service = new ProductService(
      productRepo as unknown as Repository<Product>,
      variantRepo as unknown as Repository<ProductVariant>,
      categoryRepo as unknown as Repository<Category>,
      unitTypeRepo as unknown as Repository<UnitType>,
      optionRepo as unknown as Repository<ProductOption>,
      maxOptionService as unknown as never,
    );

    return {
      service,
      productRepo,
      variantRepo,
      categoryRepo,
      unitTypeRepo,
      maxOptionService,
    };
  };

  it('validates Base64 image requirement in createProductSchema', () => {
    expect(
      createProductSchema.safeParse({
        name: 'Headphones',
        image: 'data:image/png;base64,iVBORw0KGgo=',
        price: 199,
      }).success,
    ).toBe(true);

    expect(
      createProductSchema.safeParse({
        name: 'Headphones',
        image: 'https://example.com/headphones.jpg',
        price: 199,
      }).success,
    ).toBe(false);
  });

  it('creates a product with grouped variants linked to master option templates', async () => {
    const { service, productRepo, maxOptionService } = createDeps();

    const storedProduct: Product = {
      id: 1,
      name: 'Headphones',
      image: 'data:image/png;base64,abc=',
      price: 199,
      discount: 10,
      on_sell: true,
      category_id: 1,
      category: { id: 1, name: 'Electronics', image: null },
      unittype_id: 1,
      variants: [
        {
          id: 1001,
          product_id: 1,
          option_id: 10,
          option_name: 'Color',
          option_item_id: 101,
          name: 'Matte Black',
          image: null,
          price: 199,
        },
      ],
    };

    productRepo.findOne.mockResolvedValue(storedProduct);

    const created = await service.create({
      name: 'Headphones',
      image: 'data:image/png;base64,abc=',
      price: 199,
      discount: 10,
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      option: [
        {
          name: 'Color',
          product_items: [{ name: 'Matte Black', price: 199, image: null }],
        },
      ],
    });

    expect(created).toEqual({
      id: 1,
      name: 'Headphones',
      barcode: null,
      image: 'data:image/png;base64,abc=',
      price: 199,
      discount: 10,
      on_sell: true,
      category_id: 1,
      category_name: 'Electronics',
      unittype_id: 1,
      option: [
        {
          id: 10,
          name: 'Color',
          product_items: [
            {
              id: 1001,
              name: 'Matte Black',
              image: '',
              option_id: 10,
              option_item_id: 101,
              price: 199,
            },
          ],
        },
      ],
      max_options: [],
    });
    expect(maxOptionService.generateForProduct).toHaveBeenCalledWith({
      product_id: 1,
      default_stock: 0,
    });
  });

  it('rejects unknown category_id and duplicate option groups or variants', async () => {
    const { service, categoryRepo } = createDeps();

    await expect(
      service.create({
        name: 'Test',
        image: 'data:image/png;base64,abc=',
        price: 50,
        discount: 0,
        on_sell: true,
        option: [
          { name: 'Color', product_items: [] },
          { name: 'color', product_items: [] },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    categoryRepo.findOne.mockResolvedValue(null);
    await expect(
      service.create({
        name: 'Test',
        image: 'data:image/png;base64,abc=',
        price: 50,
        discount: 0,
        on_sell: true,
        category_id: 999,
        option: [],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('toggles on_sell and deletes products', async () => {
    const { service, productRepo } = createDeps();
    const product: Product = {
      id: 1,
      name: 'Lamp',
      image: 'data:image/png;base64,abc=',
      price: 80,
      discount: 0,
      on_sell: false,
      category_id: 1,
      category: { id: 1, name: 'Electronics', image: null },
      unittype_id: null,
      variants: [],
    };

    productRepo.findOne.mockResolvedValue(product);
    const toggled = await service.toggleOnSell(1);
    expect(toggled.on_sell).toBe(true);

    await expect(service.remove(1)).resolves.toEqual({ success: true });
    expect(productRepo.remove).toHaveBeenCalledOnce();
  });

  it('syncs max_options when product options are updated', async () => {
    const { service, productRepo, variantRepo, maxOptionService } = createDeps();

    const parsedCreate = createProductSchema.safeParse({
      name: 'Keyboard',
      image: 'data:image/png;base64,abc=',
      price: 120,
      option: [
        {
          name: 'Color',
          product_items: [{ name: 'Matte Black', price: 125 }],
        },
      ],
    });
    expect(parsedCreate.success).toBe(true);

    const existingBeforeUpdate: Product = {
      id: 2,
      name: 'Keyboard',
      image: 'data:image/png;base64,abc=',
      price: 120,
      discount: 0,
      on_sell: true,
      category_id: 1,
      category: { id: 1, name: 'Electronics', image: null },
      unittype_id: 1,
      variants: [
        {
          id: 2001,
          product_id: 2,
          option_id: 10,
          option_name: 'Color',
          option_item_id: 101,
          name: 'Matte Black',
          image: null,
          price: 125,
        },
      ],
    };
    productRepo.findOne
      .mockResolvedValueOnce(existingBeforeUpdate)
      .mockResolvedValueOnce(existingBeforeUpdate)
      .mockResolvedValueOnce(existingBeforeUpdate);

    await service.update(2, {
      option: [
        {
          name: 'Color',
          product_items: [
            { name: 'Matte Black', price: 130 },
            { name: 'Silver Frost', price: 135 },
          ],
        },
      ],
    });

    expect(variantRepo.save).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'Matte Black', price: 130 }),
      expect.objectContaining({ name: 'Silver Frost', price: 135 }),
    ]);
    expect(maxOptionService.syncForProduct).toHaveBeenCalledWith(existingBeforeUpdate);
  });

  it('auto-creates default ProductMaxOption when creating a product without options', async () => {
    const { service, productRepo, maxOptionService } = createDeps();

    const simpleStored: Product = {
      id: 1,
      name: 'Plain Cap',
      image: 'data:image/png;base64,abc=',
      price: 15,
      discount: 0,
      on_sell: true,
      category_id: 1,
      category: { id: 1, name: 'Electronics', image: null },
      unittype_id: 1,
      variants: [],
      max_options: [],
    };
    productRepo.findOne.mockResolvedValue(simpleStored);

    await service.create({
      name: 'Plain Cap',
      image: 'data:image/png;base64,abc=',
      price: 15,
      discount: 0,
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      option: [],
    });

    expect(maxOptionService.generateForProduct).toHaveBeenCalledWith({
      product_id: 1,
      default_stock: 0,
    });
  });

  it('stores barcode and rejects duplicate barcodes on create or update', async () => {
    const { service, productRepo } = createDeps();

    const stored: Product = {
      id: 5,
      name: 'Coca Cola',
      barcode: '8901234567890',
      image: 'data:image/png;base64,abc=',
      price: 15,
      discount: 0,
      on_sell: true,
      category_id: 1,
      category: { id: 1, name: 'Drink', image: null },
      unittype_id: 1,
      variants: [],
      max_options: [],
    };

    // No conflict on create, then return stored on reload
    productRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored);

    const created = await service.create({
      name: 'Coca Cola',
      barcode: '8901234567890',
      image: 'data:image/png;base64,abc=',
      price: 15,
      discount: 0,
      on_sell: true,
      category_id: 1,
      unittype_id: 1,
      option: [],
    });

    expect(created.barcode).toBe('8901234567890');

    // Duplicate barcode on another product rejects
    productRepo.findOne.mockResolvedValueOnce(stored);
    await expect(
      service.create({
        name: 'Pepsi',
        barcode: '8901234567890',
        image: 'data:image/png;base64,abc=',
        price: 12,
        discount: 0,
        on_sell: true,
        category_id: 1,
        unittype_id: 1,
        option: [],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
