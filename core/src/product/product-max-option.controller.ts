import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type CreateProductMaxOptionDto,
  createProductMaxOptionSchema,
  type GenerateProductMaxOptionsDto,
  generateProductMaxOptionsSchema,
  type StockInDto,
  stockInSchema,
  type UpdateProductMaxOptionDto,
  updateProductMaxOptionSchema,
  type UpdateStockBatchDto,
  updateStockBatchSchema,
} from './product-max-option.dto.js';
import {
  type ProductMaxOptionResponse,
  ProductMaxOptionService,
} from './product-max-option.service.js';

@Controller('product-max-options')
@UseGuards(JwtAuthGuard)
export class ProductMaxOptionController {
  constructor(private readonly maxOptionService: ProductMaxOptionService) {}

  @Get()
  async findAll(
    @Query('product_id') productIdParam?: string,
  ): Promise<{ max_options: ProductMaxOptionResponse[] }> {
    const productId =
      productIdParam !== undefined && productIdParam !== ''
        ? Number.parseInt(productIdParam, 10)
        : undefined;
    const validProductId =
      productId !== undefined && Number.isInteger(productId) && productId > 0
        ? productId
        : undefined;
    const max_options = await this.maxOptionService.findAll(validProductId);
    return { max_options };
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ max_option: ProductMaxOptionResponse }> {
    const max_option = await this.maxOptionService.findById(id);
    if (!max_option) {
      throw new NotFoundException(`Product max option #${id} not found.`);
    }
    return { max_option };
  }

  @Post()
  async create(
    @Body({ schema: createProductMaxOptionSchema }) body: CreateProductMaxOptionDto,
  ): Promise<{ max_option: ProductMaxOptionResponse }> {
    const max_option = await this.maxOptionService.create(body);
    return { max_option };
  }

  @Post('generate')
  async generateForProduct(
    @Body({ schema: generateProductMaxOptionsSchema }) body: GenerateProductMaxOptionsDto,
  ): Promise<{
    created_count: number;
    skipped_count: number;
    max_options: ProductMaxOptionResponse[];
  }> {
    return this.maxOptionService.generateForProduct(body);
  }

  @Post('stock-in')
  async stockIn(
    @Body({ schema: stockInSchema }) body: StockInDto,
  ): Promise<{
    updated_count: number;
    max_options: ProductMaxOptionResponse[];
  }> {
    return this.maxOptionService.stockIn(body);
  }

  @Post('batches/:batchId/write-off')
  async writeOffBatch(
    @Param('batchId', ParseIntPipe) batchId: number,
  ): Promise<{ max_option: ProductMaxOptionResponse }> {
    const max_option = await this.maxOptionService.writeOffBatch(batchId);
    return { max_option };
  }

  @Patch('batches/:batchId')
  async updateBatch(
    @Param('batchId', ParseIntPipe) batchId: number,
    @Body({ schema: updateStockBatchSchema }) body: UpdateStockBatchDto,
  ): Promise<{ max_option: ProductMaxOptionResponse }> {
    const max_option = await this.maxOptionService.updateBatch(batchId, body);
    return { max_option };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateProductMaxOptionSchema }) body: UpdateProductMaxOptionDto,
  ): Promise<{ max_option: ProductMaxOptionResponse }> {
    const max_option = await this.maxOptionService.update(id, body);
    return { max_option };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.maxOptionService.remove(id);
  }
}
