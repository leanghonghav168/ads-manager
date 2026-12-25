import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customer/customer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductPriceTier } from '../product/product-price-tier.entity.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import { UnitName } from '../unit/unit-name.entity.js';
import { CustomerProductPrice } from './customer-product-price.entity.js';
import { PriceAuditLog } from './price-audit-log.entity.js';
import { PriceListItem } from './price-list-item.entity.js';
import { PriceList } from './price-list.entity.js';
import { PricingController } from './pricing.controller.js';
import { PricingService } from './pricing.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PriceList,
      PriceListItem,
      CustomerProductPrice,
      PriceAuditLog,
      ProductMaxOption,
      ProductPriceTier,
      Customer,
      ProductUnit,
      UnitName,
    ]),
  ],
  controllers: [PricingController],
  providers: [PricingService],
  exports: [PricingService],
})
export class PricingModule {}
