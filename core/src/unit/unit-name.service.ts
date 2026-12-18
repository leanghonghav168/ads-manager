import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CreateUnitNameDto, UpdateUnitNameDto } from './unit.dto.js';
import { UnitName } from './unit-name.entity.js';
import { UnitType } from './unit-type.entity.js';

@Injectable()
export class UnitNameService {
  constructor(
    @InjectRepository(UnitName)
    private readonly unitNameRepository: Repository<UnitName>,
    @InjectRepository(UnitType)
    private readonly unitTypeRepository: Repository<UnitType>,
  ) {}

  async findAll(): Promise<UnitName[]> {
    return this.unitNameRepository.find({ order: { id: 'ASC' } });
  }

  async findById(id: number): Promise<UnitName | null> {
    return this.unitNameRepository.findOne({ where: { id } });
  }

  async create(dto: CreateUnitNameDto): Promise<UnitName> {
    const name = dto.name.trim();
    await this.ensureUniqueName(name);

    const entity = this.unitNameRepository.create({
      name,
      active: dto.active,
    });
    return this.unitNameRepository.save(entity);
  }

  async update(id: number, dto: UpdateUnitNameDto): Promise<UnitName> {
    const existing = await this.unitNameRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit name #${id} not found.`);
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    if (dto.name !== undefined) {
      await this.ensureUniqueName(nextName, id);
    }

    const nameChanged = nextName !== existing.name;
    existing.name = nextName;
    if (dto.active !== undefined) {
      existing.active = dto.active;
    }

    const saved = await this.unitNameRepository.save(existing);

    if (nameChanged) {
      await this.syncUnitTypeLabels(id, nextName);
    }

    return saved;
  }

  async toggleActive(id: number): Promise<UnitName> {
    const existing = await this.unitNameRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit name #${id} not found.`);
    }

    existing.active = !existing.active;
    return this.unitNameRepository.save(existing);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.unitNameRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Unit name #${id} not found.`);
    }

    // Preserve existing unit_type text labels while detaching FK references.
    await this.unitTypeRepository
      .createQueryBuilder()
      .update(UnitType)
      .set({ unit_name_id: null })
      .where('unit_name_id = :id', { id })
      .execute();

    await this.unitTypeRepository
      .createQueryBuilder()
      .update(UnitType)
      .set({ item_unit_id: null })
      .where('item_unit_id = :id', { id })
      .execute();

    await this.unitNameRepository.remove(existing);
    return { success: true };
  }

  private async syncUnitTypeLabels(unitNameId: number, nextName: string): Promise<void> {
    await this.unitTypeRepository
      .createQueryBuilder()
      .update(UnitType)
      .set({ name: nextName })
      .where('unit_name_id = :unitNameId', { unitNameId })
      .execute();

    await this.unitTypeRepository
      .createQueryBuilder()
      .update(UnitType)
      .set({ item_name: nextName })
      .where('item_unit_id = :unitNameId', { unitNameId })
      .execute();
  }

  private async ensureUniqueName(name: string, excludeId?: number): Promise<void> {
    const qb = this.unitNameRepository
      .createQueryBuilder('unit_name')
      .where('LOWER(unit_name.name) = LOWER(:name)', { name });

    if (excludeId !== undefined) {
      qb.andWhere('unit_name.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`"${duplicate.name}" already exists.`);
    }
  }
}
