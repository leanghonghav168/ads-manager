import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitNameController } from './unit-name.controller.js';
import { UnitName } from './unit-name.entity.js';
import { UnitNameService } from './unit-name.service.js';
import { UnitSeedService } from './unit.seed.js';
import { UnitTypeController } from './unit-type.controller.js';
import { UnitType } from './unit-type.entity.js';
import { UnitTypeService } from './unit-type.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UnitName, UnitType])],
  controllers: [UnitNameController, UnitTypeController],
  providers: [UnitNameService, UnitTypeService, UnitSeedService],
  exports: [UnitNameService, UnitTypeService],
})
export class UnitModule {}
