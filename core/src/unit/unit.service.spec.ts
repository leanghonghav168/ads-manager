import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { UnitName } from './unit-name.entity.js';
import { UnitNameService } from './unit-name.service.js';
import type { UnitType } from './unit-type.entity.js';
import { UnitTypeService } from './unit-type.service.js';
import { seedDefaultUnits } from './unit.seed.js';

describe('UnitNameService & UnitTypeService', () => {
  const createQueryBuilderMock = () => {
    const qb = {
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
      execute: vi.fn().mockResolvedValue({ affected: 1 }),
    };
    return qb;
  };

  it('rejects duplicate unit names case-insensitively', async () => {
    const qb = createQueryBuilderMock();
    qb.getOne.mockResolvedValue({ id: 1, name: 'box', active: true });

    const unitNameRepo = {
      createQueryBuilder: vi.fn(() => qb),
    } as unknown as Repository<UnitName>;
    const unitTypeRepo = {} as unknown as Repository<UnitType>;

    const service = new UnitNameService(unitNameRepo, unitTypeRepo);
    await expect(service.create({ name: 'BOX', active: true })).rejects.toThrow(ConflictException);
  });

  it('syncs unit_type labels when renaming a unit_name and detaches FKs on delete', async () => {
    const nameQb = createQueryBuilderMock();
    const typeQb = createQueryBuilderMock();

    const unitNameRepo = {
      findOne: vi.fn().mockResolvedValue({ id: 1, name: 'box', active: true }),
      save: vi.fn(async (entity: UnitName) => entity),
      remove: vi.fn(async (entity: UnitName) => entity),
      createQueryBuilder: vi.fn(() => nameQb),
    } as unknown as Repository<UnitName>;

    const unitTypeRepo = {
      createQueryBuilder: vi.fn(() => typeQb),
    } as unknown as Repository<UnitType>;

    const service = new UnitNameService(unitNameRepo, unitTypeRepo);

    const updated = await service.update(1, { name: 'carton' });
    expect(updated.name).toBe('carton');
    expect(typeQb.set).toHaveBeenCalledWith({ name: 'carton' });
    expect(typeQb.set).toHaveBeenCalledWith({ item_name: 'carton' });

    await service.remove(1);
    expect(typeQb.set).toHaveBeenCalledWith({ unit_name_id: null });
    expect(typeQb.set).toHaveBeenCalledWith({ item_unit_id: null });
  });

  it('validates unit_type rules: item > 1 requires different item unit name', async () => {
    const typeQb = createQueryBuilderMock();
    const unitTypeRepo = {
      createQueryBuilder: vi.fn(() => typeQb),
    } as unknown as Repository<UnitType>;

    const unitNameRepo = {
      findOne: vi.fn(async ({ where }: { where: { id: number } }) => {
        if (where.id === 1) return { id: 1, name: 'box', active: true };
        return null;
      }),
    } as unknown as Repository<UnitName>;

    const service = new UnitTypeService(unitTypeRepo, unitNameRepo);

    await expect(
      service.create({
        unit_name_id: 1,
        item_unit_id: null,
        item: 12,
        active: true,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({
        unit_name_id: 1,
        item_unit_id: 1,
        item: 12,
        active: true,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a unit_type by resolving unit_name_id and item_unit_id', async () => {
    const typeQb = createQueryBuilderMock();
    const unitTypeRepo = {
      createQueryBuilder: vi.fn(() => typeQb),
      create: vi.fn((data: Partial<UnitType>) => data as UnitType),
      save: vi.fn(async (entity: UnitType) => Object.assign(entity, { id: 1 })),
    } as unknown as Repository<UnitType>;

    const unitNameRepo = {
      findOne: vi.fn(async ({ where }: { where: { id: number } }) => {
        if (where.id === 1) return { id: 1, name: 'box', active: true };
        if (where.id === 2) return { id: 2, name: 'bottle', active: true };
        return null;
      }),
    } as unknown as Repository<UnitName>;

    const service = new UnitTypeService(unitTypeRepo, unitNameRepo);
    const created = await service.create({
      unit_name_id: 1,
      item_unit_id: 2,
      item: 12,
      active: true,
    });

    expect(created).toEqual({
      id: 1,
      unit_name_id: 1,
      name: 'box',
      item_unit_id: 2,
      item_name: 'bottle',
      item: 12,
      active: true,
    });
  });

  it('seeds default unit names and unit types only when empty', async () => {
    const unitNameRepo = {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((data: Partial<UnitName>) => data as UnitName),
      save: vi.fn(async (items: UnitName[]) =>
        items.map((item, idx) => Object.assign(item, { id: idx + 1 })),
      ),
      find: vi.fn().mockResolvedValue([
        { id: 1, name: 'box', active: true },
        { id: 2, name: 'bottle', active: true },
        { id: 3, name: 'can', active: true },
      ]),
    } as unknown as Repository<UnitName>;

    const unitTypeRepo = {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((data: Partial<UnitType>) => data as UnitType),
      save: vi.fn(async (items: UnitType[]) =>
        items.map((item, idx) => Object.assign(item, { id: idx + 1 })),
      ),
    } as unknown as Repository<UnitType>;

    const result = await seedDefaultUnits(unitNameRepo, unitTypeRepo);
    expect(result).toEqual({ unitNamesSeeded: 5, unitTypesSeeded: 2 });
  });
});
