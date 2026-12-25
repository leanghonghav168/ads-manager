import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customer/customer.entity.js';
import { CustomerProductPrice } from '../pricing/customer-product-price.entity.js';
import { PriceAuditLog } from '../pricing/price-audit-log.entity.js';
import { PriceListItem } from '../pricing/price-list-item.entity.js';
import { PriceList } from '../pricing/price-list.entity.js';
import { InventoryCostLayer } from '../product/inventory-cost-layer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductPriceTier } from '../product/product-price-tier.entity.js';
import { Product } from '../product/product.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import { StockMovement } from '../product/stock-movement.entity.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import { OrderController } from './order.controller.js';
import { OrderItem } from './order-item.entity.js';
import { Order } from './order.entity.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Customer,
      PriceList,
      PriceListItem,
      CustomerProductPrice,
      PriceAuditLog,
      Product,
      ProductMaxOption,
      ProductPriceTier,
      StockBatch,
      InventoryCostLayer,
      StockMovement,
      ProductUnit,
    ]),
  ],
  controllers: [OrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
