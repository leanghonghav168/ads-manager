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
  type CreateCategoryDto,
  createCategorySchema,
  type UpdateCategoryDto,
  updateCategorySchema,
} from './category.dto.js';
import type { Category } from './category.entity.js';
import { CategoryService } from './category.service.js';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Get()
  async findAll(): Promise<{ categories: Category[] }> {
    const categories = await this.categoryService.findAll();
    return { categories };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ category: Category }> {
    const category = await this.categoryService.findById(id);
    if (!category) {
      throw new NotFoundException(`Category #${id} not found.`);
    }
    return { category };
  }

  @Post()
  async create(
    @Body({ schema: createCategorySchema }) body: CreateCategoryDto,
  ): Promise<{ category: Category }> {
    const category = await this.categoryService.create(body);
    return { category };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryDto,
  ): Promise<{ category: Category }> {
    const category = await this.categoryService.update(id, body);
    return { category };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.categoryService.remove(id);
  }
}
