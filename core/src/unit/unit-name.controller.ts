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
  type CreateUnitNameDto,
  createUnitNameSchema,
  type UpdateUnitNameDto,
  updateUnitNameSchema,
} from './unit.dto.js';
import type { UnitName } from './unit-name.entity.js';
import { UnitNameService } from './unit-name.service.js';

@Controller('unit-names')
@UseGuards(JwtAuthGuard)
export class UnitNameController {
  constructor(private readonly unitNameService: UnitNameService) {}

  @Get()
  async findAll(): Promise<{ unit_names: UnitName[] }> {
    const unitNames = await this.unitNameService.findAll();
    return { unit_names: unitNames };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ unit_name: UnitName }> {
    const unitName = await this.unitNameService.findById(id);
    if (!unitName) {
      throw new NotFoundException(`Unit name #${id} not found.`);
    }
    return { unit_name: unitName };
  }

  @Post()
  async create(
    @Body({ schema: createUnitNameSchema }) body: CreateUnitNameDto,
  ): Promise<{ unit_name: UnitName }> {
    const unitName = await this.unitNameService.create(body);
    return { unit_name: unitName };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateUnitNameSchema }) body: UpdateUnitNameDto,
  ): Promise<{ unit_name: UnitName }> {
    const unitName = await this.unitNameService.update(id, body);
    return { unit_name: unitName };
  }

  @Patch(':id/toggle')
  async toggleActive(@Param('id', ParseIntPipe) id: number): Promise<{ unit_name: UnitName }> {
    const unitName = await this.unitNameService.toggleActive(id);
    return { unit_name: unitName };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.unitNameService.remove(id);
  }
}
