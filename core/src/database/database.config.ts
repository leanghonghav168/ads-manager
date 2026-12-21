import type { DataSourceOptions } from 'typeorm';
import { Category } from '../category/category.entity.js';
import { ProductOptionItem } from '../option/option-item.entity.js';
import { ProductOption } from '../option/option.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductVariant } from '../product/product-variant.entity.js';
import { Product } from '../product/product.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import { OrderItem } from '../order/order-item.entity.js';
import { Order } from '../order/order.entity.js';
import { TelegramPost } from '../telegram/telegram-post.entity.js';
import { TelegramSetting } from '../telegram/telegram-setting.entity.js';
import { FacebookPost } from '../facebook/facebook-post.entity.js';
import { FacebookSetting } from '../facebook/facebook-setting.entity.js';
import { UnitName } from '../unit/unit-name.entity.js';
import { UnitType } from '../unit/unit-type.entity.js';
import { User } from '../user/user.entity.js';

export function getDatabaseOptions(overrides: Partial<DataSourceOptions> = {}): DataSourceOptions {
  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'ads',
    entities: [
      User,
      Category,
      Product,
      ProductVariant,
      ProductMaxOption,
      StockBatch,
      ProductOption,
      ProductOptionItem,
      UnitName,
      UnitType,
      Order,
      OrderItem,
      TelegramSetting,
      TelegramPost,
      FacebookSetting,
      FacebookPost,
    ],
    synchronize: process.env.DB_SYNCHRONIZE !== 'false',
    ...overrides,
  } as DataSourceOptions;
}
