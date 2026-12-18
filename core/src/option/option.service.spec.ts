import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { ProductOptionItem } from './option-item.entity.js';
import type { ProductOption } from './option.entity.js';
import { OptionService } from './option.service.js';

describe('OptionService', () => {
  const createQbMock = () => ({
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn().mockResolvedValue(null),
  });

  it('creates an option with variants and rejects duplicate option or variant names', async () => {
    const qb = createQbMock();
    const stored: ProductOption = {
      id: 1,
      name: 'Size',
      product_items: [
        { id: 10, name: 'Small', option_id: 1 },
        { id: 11, name: 'Medium', option_id: 1 },
      ],
    };

    const optionRepo = {
      createQueryBuilder: vi.fn(() => qb),
      create: vi.fn((data: Partial<ProductOption>) => data as ProductOption),
      save: vi.fn(async (entity: ProductOption) => Object.assign(entity, { id: 1 })),
      findOne: vi.fn().mockResolvedValue(stored),
    } as unknown as Repository<ProductOption>;

    const itemRepo = {
      create: vi.fn((data: Partial<ProductOptionItem>) => data as ProductOptionItem),
    } as unknown as Repository<ProductOptionItem>;

    const service = new OptionService(optionRepo, itemRepo);
    const created = await service.create({
      name: 'Size',
      product_items: [{ name: 'Small' }, { name: 'Medium' }],
    });

    expect(created).toEqual(stored);

    await expect(
      service.create({
        name: 'Color',
        product_items: [{ name: 'Red' }, { name: 'red' }],
      }),
    ).rejects.toThrow(BadRequestException);

    qb.getOne.mockResolvedValue({ id: 1, name: 'Size' });
    await expect(
      service.create({ name: 'size', product_items: [] }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates option name and replaces variant items, and deletes option', async () => {
    const qb = createQbMock();
    const existing: ProductOption = {
      id: 1,
      name: 'Size',
      product_items: [{ id: 10, name: 'Small', option_id: 1 }],
    };
    const updatedOption: ProductOption = {
      id: 1,
      name: 'Sizes',
      product_items: [
        { id: 12, name: 'Medium', option_id: 1 },
        { id: 13, name: 'Large', option_id: 1 },
      ],
    };

    const findOne = vi
      .fn()
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(updatedOption)
      .mockResolvedValueOnce(updatedOption)
      .mockResolvedValueOnce(null);

    const deleteItems = vi.fn().mockResolvedValue({ affected: 1 });
    const removeOption = vi.fn(async (entity: ProductOption) => entity);

    const optionRepo = {
      createQueryBuilder: vi.fn(() => qb),
      findOne,
      save: vi.fn(async (entity: ProductOption) => entity),
      remove: removeOption,
    } as unknown as Repository<ProductOption>;

    const itemRepo = {
      create: vi.fn((data: Partial<ProductOptionItem>) => data as ProductOptionItem),
      delete: deleteItems,
      save: vi.fn(async (items: ProductOptionItem[]) => items),
    } as unknown as Repository<ProductOptionItem>;

    const service = new OptionService(optionRepo, itemRepo);
    const updated = await service.update(1, {
      name: 'Sizes',
      product_items: [{ name: 'Medium' }, { name: 'Large' }],
    });

    expect(deleteItems).toHaveBeenCalledWith({ option_id: 1 });
    expect(updated).toEqual(updatedOption);

    await expect(service.remove(1)).resolves.toEqual({ success: true });
    expect(removeOption).toHaveBeenCalledOnce();

    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });
});
