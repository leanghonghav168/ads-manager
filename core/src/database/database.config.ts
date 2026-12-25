import type { DataSourceOptions } from 'typeorm';
import { Category } from '../category/category.entity.js';
import { Customer } from '../customer/customer.entity.js';
import { ProductOptionItem } from '../option/option-item.entity.js';
import { ProductOption } from '../option/option.entity.js';
import { CustomerProductPrice } from '../pricing/customer-product-price.entity.js';
import { PriceAuditLog } from '../pricing/price-audit-log.entity.js';
import { PriceListItem } from '../pricing/price-list-item.entity.js';
import { PriceList } from '../pricing/price-list.entity.js';
import { InventoryCostLayer } from '../product/inventory-cost-layer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductPriceTier } from '../product/product-price-tier.entity.js';
import { ProductVariant } from '../product/product-variant.entity.js';
import { Product } from '../product/product.entity.js';
import { PurchaseItem } from '../product/purchase-item.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import { StockMovement } from '../product/stock-movement.entity.js';
import { TrashStock } from '../product/trash-stock.entity.js';
import { OrderItem } from '../order/order-item.entity.js';
import { Order } from '../order/order.entity.js';
import { TelegramChatConversation } from '../telegram/telegram-chat-conversation.entity.js';
import { TelegramChatMessage } from '../telegram/telegram-chat-message.entity.js';
import { TelegramPersonalAccount } from '../telegram/telegram-personal-account.entity.js';
import { TelegramPost } from '../telegram/telegram-post.entity.js';
import { TelegramSetting } from '../telegram/telegram-setting.entity.js';
import { FacebookPost } from '../facebook/facebook-post.entity.js';
import { FacebookSetting } from '../facebook/facebook-setting.entity.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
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
      Customer,
      PriceList,
      PriceListItem,
      CustomerProductPrice,
      PriceAuditLog,
      Category,
      Product,
      ProductVariant,
      ProductMaxOption,
      ProductPriceTier,
      StockBatch,
      PurchaseItem,
      InventoryCostLayer,
      StockMovement,
      TrashStock,
      ProductOption,
      ProductOptionItem,
      UnitName,
      UnitType,
      ProductUnit,
      Order,
      OrderItem,
      TelegramSetting,
      TelegramPost,
      TelegramPersonalAccount,
      TelegramChatConversation,
      TelegramChatMessage,
      FacebookSetting,
      FacebookPost,
    ],
    synchronize: process.env.DB_SYNCHRONIZE !== 'false',
    ...overrides,
  } as DataSourceOptions;
}
