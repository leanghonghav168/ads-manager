import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OptionController } from './option.controller.js';
import { ProductOptionItem } from './option-item.entity.js';
import { ProductOption } from './option.entity.js';
import { OptionService } from './option.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOption, ProductOptionItem])],
  controllers: [OptionController],
  providers: [OptionService],
  exports: [OptionService],
})
export class OptionModule {}
