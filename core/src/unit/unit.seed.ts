import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { UnitName } from './unit-name.entity.js';
import { UnitType } from './unit-type.entity.js';

export interface SeedUnitsResult {
  unitNamesSeeded: number;
  unitTypesSeeded: number;
}

export async function seedDefaultUnits(
  unitNameRepository: Repository<UnitName>,
  unitTypeRepository: Repository<UnitType>,
  logger?: Logger,
): Promise<SeedUnitsResult> {
  let unitNamesSeeded = 0;
  let unitTypesSeeded = 0;

  const existingNameCount = await unitNameRepository.count();
  if (existingNameCount === 0) {
    const defaultNames = ['box', 'bottle', 'can', 'pack', 'piece'];
    const createdNames = await unitNameRepository.save(
      defaultNames.map((name) => unitNameRepository.create({ name, active: true })),
    );
    unitNamesSeeded = createdNames.length;
    logger?.log(`Seeded ${unitNamesSeeded} default unit names.`);
  }

  const existingTypeCount = await unitTypeRepository.count();
  if (existingTypeCount === 0) {
    const allNames = await unitNameRepository.find();
    const byName = new Map(allNames.map((u) => [u.name.toLowerCase(), u]));
    const box = byName.get('box');
    const bottle = byName.get('bottle');
    const can = byName.get('can');

    if (box && bottle && can) {
      const createdTypes = await unitTypeRepository.save([
        unitTypeRepository.create({
          unit_name_id: box.id,
          name: box.name,
          item_unit_id: bottle.id,
          item_name: bottle.name,
          item: 12,
          active: true,
        }),
        unitTypeRepository.create({
          unit_name_id: box.id,
          name: box.name,
          item_unit_id: can.id,
          item_name: can.name,
          item: 24,
          active: true,
        }),
      ]);
      unitTypesSeeded = createdTypes.length;
      logger?.log(`Seeded ${unitTypesSeeded} default unit types.`);
    }
  }

  return { unitNamesSeeded, unitTypesSeeded };
}

@Injectable()
export class UnitSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UnitSeedService.name);

  constructor(
    @InjectRepository(UnitName)
    private readonly unitNameRepository: Repository<UnitName>,
    @InjectRepository(UnitType)
    private readonly unitTypeRepository: Repository<UnitType>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'test' || process.env.SKIP_SEED === 'true') {
      return;
    }

    await seedDefaultUnits(this.unitNameRepository, this.unitTypeRepository, this.logger);
  }
}
