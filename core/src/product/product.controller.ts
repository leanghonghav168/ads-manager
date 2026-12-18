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
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type CreateProductDto,
  createProductSchema,
  type UpdateProductDto,
  updateProductSchema,
} from './product.dto.js';
import { type ProductResponse, ProductService } from './product.service.js';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  async findAll(): Promise<{ products: ProductResponse[] }> {
    const products = await this.productService.findAll();
    return { products };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ product: ProductResponse }> {
    const product = await this.productService.findById(id);
    if (!product) {
      throw new NotFoundException(`Product #${id} not found.`);
    }
    return { product };
  }

  @Post()
  async create(
    @Body({ schema: createProductSchema }) body: CreateProductDto,
  ): Promise<{ product: ProductResponse }> {
    const product = await this.productService.create(body);
    return { product };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateProductSchema }) body: UpdateProductDto,
  ): Promise<{ product: ProductResponse }> {
    const product = await this.productService.update(id, body);
    return { product };
  }

  @Patch(':id/toggle-sell')
  async toggleOnSell(@Param('id', ParseIntPipe) id: number): Promise<{ product: ProductResponse }> {
    const product = await this.productService.toggleOnSell(id);
    return { product };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.productService.remove(id);
  }
}
