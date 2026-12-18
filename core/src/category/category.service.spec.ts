import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { createCategorySchema } from './category.dto.js';
import type { Category } from './category.entity.js';
import { CategoryService } from './category.service.js';

describe('CategoryService', () => {
  const createQbMock = () => ({
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn().mockResolvedValue(null),
  });

  it('validates that category image must be Base64', () => {
    expect(
      createCategorySchema.safeParse({
        name: 'Electronics',
        image: 'data:image/png;base64,iVBORw0KGgo=',
      }).success,
    ).toBe(true);

    expect(
      createCategorySchema.safeParse({
        name: 'Electronics',
        image: 'https://example.com/image.jpg',
      }).success,
    ).toBe(false);
  });

  it('creates a category with base64 image and rejects duplicate names', async () => {
    const qb = createQbMock();
    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      create: vi.fn((data: Partial<Category>) => data as Category),
      save: vi.fn(async (entity: Category) => Object.assign(entity, { id: 4 })),
    } as unknown as Repository<Category>;

    const service = new CategoryService(repo);
    const created = await service.create({
      name: 'Accessories',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    });

    expect(created).toEqual({
      id: 4,
      name: 'Accessories',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    });

    qb.getOne.mockResolvedValue({ id: 4, name: 'Accessories', image: null });
    await expect(
      service.create({ name: 'accessories', image: 'data:image/png;base64,xyz=' }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates and deletes categories and throws NotFoundException when missing', async () => {
    const qb = createQbMock();
    const findOne = vi.fn().mockResolvedValue({
      id: 1,
      name: 'Electronics',
      image: 'data:image/png;base64,old=',
    });
    const remove = vi.fn(async (entity: Category) => entity);

    const repo = {
      createQueryBuilder: vi.fn(() => qb),
      findOne,
      save: vi.fn(async (entity: Category) => entity),
      remove,
    } as unknown as Repository<Category>;

    const service = new CategoryService(repo);
    const updated = await service.update(1, {
      name: 'Gadgets',
      image: 'data:image/webp;base64,xyz=',
    });

    expect(updated).toEqual({
      id: 1,
      name: 'Gadgets',
      image: 'data:image/webp;base64,xyz=',
    });

    await expect(service.remove(1)).resolves.toEqual({ success: true });
    expect(remove).toHaveBeenCalledOnce();

    findOne.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });
});
