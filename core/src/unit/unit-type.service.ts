import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CreateUnitTypeDto, UpdateUnitTypeDto } from './unit.dto.js';
import { UnitName } from './unit-name.entity.js';
import { UnitType } from './unit-type.entity.js';

@Injectable()
export class UnitTypeService {
  constructor(
    @InjectRepository(UnitType)
    private readonly unitTypeRepository: Repository<UnitType>,
    @InjectRepository(UnitName)
    private readonly unitNameRepository: Repository<UnitName>,
  ) {}

  async findAll(): Promise<UnitType[]> {
    return this.unitTypeRepository.find({ order: { id: 'ASC' } });
  }

  async findById(id: number): Promise<UnitType | null> {
    return this.unitTypeRepository.findOne({ where: { id } });
  }

  async create(dto: CreateUnitTypeDto): Promise<UnitType> {
    const resolved = await this.resolveAndValidateFields({
      unit_name_id: dto.unit_name_id ?? null,
      name: dto.name ?? '',
      item_unit_id: dto.item_unit_id ?? null,
      item_name: dto.item_name ?? null,
      item: dto.item,
    });

    await this.ensureUniqueCombination(resolved.name, resolved.item_name, resolved.item);

    const entity = this.unitTypeRepository.create({
      ...resolved,
      active: dto.active,
    });
    return this.unitTypeRepository.save(entity);
  }

  async update(id: number, dto: UpdateUnitTypeDto): Promise<UnitType> {
    const existing = await this.unitTypeRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit type #${id} not found.`);
    }

    const nextUnitNameId =
      dto.unit_name_id !== undefined ? dto.unit_name_id : existing.unit_name_id;
    const nextRawName =
      dto.name !== undefined ? dto.name : dto.unit_name_id === null ? '' : existing.name;

    const nextItemUnitId =
      dto.item_unit_id !== undefined ? dto.item_unit_id : existing.item_unit_id;
    const nextRawItemName =
      dto.item_name !== undefined
        ? dto.item_name
        : dto.item_unit_id === null
          ? null
          : existing.item_name;

    const nextItemCount = dto.item !== undefined ? dto.item : existing.item;

    const resolved = await this.resolveAndValidateFields({
      unit_name_id: nextUnitNameId,
      name: nextRawName,
      item_unit_id: nextItemUnitId,
      item_name: nextRawItemName,
      item: nextItemCount,
    });

    await this.ensureUniqueCombination(resolved.name, resolved.item_name, resolved.item, id);

    existing.unit_name_id = resolved.unit_name_id;
    existing.name = resolved.name;
    existing.item_unit_id = resolved.item_unit_id;
    existing.item_name = resolved.item_name;
    existing.item = resolved.item;
    if (dto.active !== undefined) {
      existing.active = dto.active;
    }

    return this.unitTypeRepository.save(existing);
  }

  async toggleActive(id: number): Promise<UnitType> {
    const existing = await this.unitTypeRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit type #${id} not found.`);
    }

    existing.active = !existing.active;
    return this.unitTypeRepository.save(existing);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.unitTypeRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit type #${id} not found.`);
    }

    await this.unitTypeRepository.remove(existing);
    return { success: true };
  }

  private async resolveAndValidateFields(input: {
    unit_name_id: number | null;
    name: string;
    item_unit_id: number | null;
    item_name: string | null;
    item: number;
  }): Promise<{
    unit_name_id: number | null;
    name: string;
    item_unit_id: number | null;
    item_name: string | null;
    item: number;
  }> {
    const itemCount = Math.floor(Number(input.item));
    if (!Number.isFinite(itemCount) || itemCount < 1) {
      throw new BadRequestException('Items per unit must be at least 1.');
    }

    let resolvedUnitNameId: number | null = input.unit_name_id;
    let containerName = input.name.trim();

    if (resolvedUnitNameId !== null) {
      const unitName = await this.unitNameRepository.findOne({
        where: { id: resolvedUnitNameId },
      });
      if (!unitName) {
        throw new NotFoundException(`Unit name #${resolvedUnitNameId} not found.`);
      }
      containerName = unitName.name;
    }

    if (!containerName) {
      throw new BadRequestException('Please select a unit name.');
    }

    let resolvedItemUnitId: number | null = input.item_unit_id;
    let itemName = input.item_name?.trim() || null;

    if (resolvedItemUnitId !== null) {
      const itemUnit = await this.unitNameRepository.findOne({
        where: { id: resolvedItemUnitId },
      });
      if (!itemUnit) {
        throw new NotFoundException(`Item unit name #${resolvedItemUnitId} not found.`);
      }
      itemName = itemUnit.name;
    }

    if (itemCount > 1 && !itemName) {
      throw new BadRequestException(
        'Please select an item unit name when items per unit is greater than 1.',
      );
    }

    if (itemCount > 1 && itemName && containerName.toLowerCase() === itemName.toLowerCase()) {
      throw new BadRequestException('Unit name and item unit name must be different.');
    }

    return {
      unit_name_id: resolvedUnitNameId,
      name: containerName,
      item_unit_id: resolvedItemUnitId,
      item_name: itemName,
      item: itemCount,
    };
  }

  private async ensureUniqueCombination(
    name: string,
    itemName: string | null,
    item: number,
    excludeId?: number,
  ): Promise<void> {
    const qb = this.unitTypeRepository
      .createQueryBuilder('unit_type')
      .where('LOWER(unit_type.name) = LOWER(:name)', { name })
      .andWhere("LOWER(COALESCE(unit_type.item_name, '')) = LOWER(:itemName)", {
        itemName: itemName ?? '',
      })
      .andWhere('unit_type.item = :item', { item });

    if (excludeId !== undefined) {
      qb.andWhere('unit_type.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`1 ${name} = ${item} ${itemName || 'items'} already exists.`);
    }
  }
}
