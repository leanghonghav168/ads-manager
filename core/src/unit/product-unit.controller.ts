import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type ProductUnitResponse,
  ProductUnitService,
} from './product-unit.service.js';
import {
  type UpsertProductUnitsDto,
  upsertProductUnitsSchema,
} from './unit.dto.js';

@Controller('product-units')
@UseGuards(JwtAuthGuard)
export class ProductUnitController {
  constructor(private readonly productUnitService: ProductUnitService) {}

  @Get(':productId')
  async findByProduct(
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<{ units: ProductUnitResponse[] }> {
    const units = await this.productUnitService.findByProduct(productId);
    return { units };
  }

  @Put(':productId')
  async upsertForProduct(
    @Param('productId', ParseIntPipe) productId: number,
    @Body({ schema: upsertProductUnitsSchema }) body: UpsertProductUnitsDto,
  ): Promise<{ units: ProductUnitResponse[] }> {
    const units = await this.productUnitService.syncProductUnits(productId, body);
    return { units };
  }
}
