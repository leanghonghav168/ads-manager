import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../category/category.entity.js';
import { ProductOption } from '../option/option.entity.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import { UnitName } from '../unit/unit-name.entity.js';
import { UnitType } from '../unit/unit-type.entity.js';
import { InventoryCostLayer } from './inventory-cost-layer.entity.js';
import { ProductMaxOptionController } from './product-max-option.controller.js';
import { ProductMaxOption } from './product-max-option.entity.js';
import { ProductPriceTier } from './product-price-tier.entity.js';
import { ProductMaxOptionService } from './product-max-option.service.js';
import { ProductController } from './product.controller.js';
import { ProductVariant } from './product-variant.entity.js';
import { Product } from './product.entity.js';
import { ProductService } from './product.service.js';
import { PurchaseItem } from './purchase-item.entity.js';
import { StockBatch } from './stock-batch.entity.js';
import { StockMovement } from './stock-movement.entity.js';
import { TrashStock } from './trash-stock.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      ProductVariant,
      ProductMaxOption,
      ProductPriceTier,
      StockBatch,
      PurchaseItem,
      InventoryCostLayer,
      StockMovement,
      TrashStock,
      Category,
      UnitType,
      ProductUnit,
      UnitName,
      ProductOption,
    ]),
  ],
  controllers: [ProductController, ProductMaxOptionController],
  providers: [ProductService, ProductMaxOptionService],
  exports: [ProductService, ProductMaxOptionService],
})
export class ProductModule {}
