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
  type CreateOptionDto,
  createOptionSchema,
  type UpdateOptionDto,
  updateOptionSchema,
} from './option.dto.js';
import type { ProductOption } from './option.entity.js';
import { OptionService } from './option.service.js';

@Controller('options')
@UseGuards(JwtAuthGuard)
export class OptionController {
  constructor(private readonly optionService: OptionService) {}

  @Get()
  async findAll(): Promise<{ options: ProductOption[] }> {
    const options = await this.optionService.findAll();
    return { options };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ option: ProductOption }> {
    const option = await this.optionService.findById(id);
    if (!option) {
      throw new NotFoundException(`Option #${id} not found.`);
    }
    return { option };
  }

  @Post()
  async create(
    @Body({ schema: createOptionSchema }) body: CreateOptionDto,
  ): Promise<{ option: ProductOption }> {
    const option = await this.optionService.create(body);
    return { option };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateOptionSchema }) body: UpdateOptionDto,
  ): Promise<{ option: ProductOption }> {
    const option = await this.optionService.update(id, body);
    return { option };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.optionService.remove(id);
  }
}
