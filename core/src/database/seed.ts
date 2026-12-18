import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UnitName } from '../unit/unit-name.entity.js';
import { UnitType } from '../unit/unit-type.entity.js';
import { seedDefaultUnits } from '../unit/unit.seed.js';
import { User } from '../user/user.entity.js';
import { seedSingleUser } from '../user/user.seed.js';
import { getDatabaseOptions } from './database.config.js';

const logger = new Logger('DatabaseSeed');

try {
  process.loadEnvFile();
} catch {
  // Ignore missing .env file; fall back to process.env defaults.
}

async function runSeed(): Promise<void> {
  const dataSource = new DataSource(getDatabaseOptions());
  await dataSource.initialize();

  try {
    const userRepository = dataSource.getRepository(User);
    const result = await seedSingleUser(userRepository, logger);
    if (result.seeded && result.user) {
      logger.log(`Seed complete: user #${result.user.id} (${result.user.username}) created.`);
    } else {
      logger.log(`Seed skipped: ${result.reason ?? 'already seeded'}.`);
    }

    const unitNameRepository = dataSource.getRepository(UnitName);
    const unitTypeRepository = dataSource.getRepository(UnitType);
    await seedDefaultUnits(unitNameRepository, unitTypeRepository, logger);
  } finally {
    await dataSource.destroy();
  }
}

runSeed().catch((err: unknown) => {
  logger.error('Failed to seed database', err instanceof Error ? err.stack : String(err));
  process.exitCode = 1;
});
