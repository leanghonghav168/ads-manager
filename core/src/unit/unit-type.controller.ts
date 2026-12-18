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
  type CreateUnitTypeDto,
  createUnitTypeSchema,
  type UpdateUnitTypeDto,
  updateUnitTypeSchema,
} from './unit.dto.js';
import type { UnitType } from './unit-type.entity.js';
import { UnitTypeService } from './unit-type.service.js';

@Controller('unit-types')
@UseGuards(JwtAuthGuard)
export class UnitTypeController {
  constructor(private readonly unitTypeService: UnitTypeService) {}

  @Get()
  async findAll(): Promise<{ unit_types: UnitType[] }> {
    const unitTypes = await this.unitTypeService.findAll();
    return { unit_types: unitTypes };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ unit_type: UnitType }> {
    const unitType = await this.unitTypeService.findById(id);
    if (!unitType) {
      throw new NotFoundException(`Unit type #${id} not found.`);
    }
    return { unit_type: unitType };
  }

  @Post()
  async create(
    @Body({ schema: createUnitTypeSchema }) body: CreateUnitTypeDto,
  ): Promise<{ unit_type: UnitType }> {
    const unitType = await this.unitTypeService.create(body);
    return { unit_type: unitType };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateUnitTypeSchema }) body: UpdateUnitTypeDto,
  ): Promise<{ unit_type: UnitType }> {
    const unitType = await this.unitTypeService.update(id, body);
    return { unit_type: unitType };
  }

  @Patch(':id/toggle')
  async toggleActive(@Param('id', ParseIntPipe) id: number): Promise<{ unit_type: UnitType }> {
    const unitType = await this.unitTypeService.toggleActive(id);
    return { unit_type: unitType };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.unitTypeService.remove(id);
  }
}
