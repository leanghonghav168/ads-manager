import { DataSource } from 'typeorm';
import { getDatabaseOptions } from './database.config.js';
import { ImplementMultiPriceInventory1766640000000 } from './migrations/1766640000000-ImplementMultiPriceInventory.js';

if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional
  }
}

export const AppDataSource = new DataSource({
  ...getDatabaseOptions({
    synchronize: false,
  }),
  migrations: [ImplementMultiPriceInventory1766640000000],
});
