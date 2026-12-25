import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../product/product.entity.js';
import { ProductUnitController } from './product-unit.controller.js';
import { ProductUnit } from './product-unit.entity.js';
import { ProductUnitService } from './product-unit.service.js';
import { UnitNameController } from './unit-name.controller.js';
import { UnitName } from './unit-name.entity.js';
import { UnitNameService } from './unit-name.service.js';
import { UnitSeedService } from './unit.seed.js';
import { UnitTypeController } from './unit-type.controller.js';
import { UnitType } from './unit-type.entity.js';
import { UnitTypeService } from './unit-type.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UnitName, UnitType, ProductUnit, Product])],
  controllers: [UnitNameController, UnitTypeController, ProductUnitController],
  providers: [UnitNameService, UnitTypeService, ProductUnitService, UnitSeedService],
  exports: [UnitNameService, UnitTypeService, ProductUnitService],
})
export class UnitModule {}
