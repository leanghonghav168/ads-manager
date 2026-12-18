import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CreateOptionDto, OptionItemInputDto, UpdateOptionDto } from './option.dto.js';
import { ProductOptionItem } from './option-item.entity.js';
import { ProductOption } from './option.entity.js';

@Injectable()
export class OptionService {
  constructor(
    @InjectRepository(ProductOption)
    private readonly optionRepository: Repository<ProductOption>,
    @InjectRepository(ProductOptionItem)
    private readonly optionItemRepository: Repository<ProductOptionItem>,
  ) {}

  async findAll(): Promise<ProductOption[]> {
    const options = await this.optionRepository.find({
      relations: { product_items: true },
      order: { id: 'ASC' },
    });
    return options.map((opt) => this.sortItems(opt));
  }

  async findById(id: number): Promise<ProductOption | null> {
    const option = await this.optionRepository.findOne({
      where: { id },
      relations: { product_items: true },
    });
    return option ? this.sortItems(option) : null;
  }

  async create(dto: CreateOptionDto): Promise<ProductOption> {
    const name = dto.name.trim();
    await this.ensureUniqueName(name);
    const items = this.normalizeVariantInputs(dto.product_items);

    const option = this.optionRepository.create({
      name,
      product_items: items.map((item) =>
        this.optionItemRepository.create({
          name: item.name,
        }),
      ),
    });

    const saved = await this.optionRepository.save(option);
    return (await this.findById(saved.id)) ?? this.sortItems(saved);
  }

  async update(id: number, dto: UpdateOptionDto): Promise<ProductOption> {
    const existing = await this.optionRepository.findOne({
      where: { id },
      relations: { product_items: true },
    });
    if (!existing) {
      throw new NotFoundException(`Option #${id} not found.`);
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    if (dto.name !== undefined) {
      await this.ensureUniqueName(nextName, id);
    }

    existing.name = nextName;
    await this.optionRepository.save(existing);

    if (dto.product_items !== undefined) {
      const normalizedItems = this.normalizeVariantInputs(dto.product_items);
      await this.optionItemRepository.delete({ option_id: id });

      if (normalizedItems.length > 0) {
        await this.optionItemRepository.save(
          normalizedItems.map((item) =>
            this.optionItemRepository.create({
              name: item.name,
              option_id: id,
            }),
          ),
        );
      }
    }

    return (await this.findById(id)) ?? existing;
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.optionRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Option #${id} not found.`);
    }

    await this.optionRepository.remove(existing);
    return { success: true };
  }

  private normalizeVariantInputs(items: OptionItemInputDto[]): Array<{ name: string }> {
    const seen = new Set<string>();
    const result: Array<{ name: string }> = [];

    for (const item of items) {
      const name = item.name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) {
        throw new BadRequestException(`Duplicate variant "${name}" in option.`);
      }
      seen.add(key);
      result.push({ name });
    }

    return result;
  }

  private sortItems(option: ProductOption): ProductOption {
    option.product_items = [...(option.product_items ?? [])].sort((a, b) => a.id - b.id);
    return option;
  }

  private async ensureUniqueName(name: string, excludeId?: number): Promise<void> {
    const qb = this.optionRepository
      .createQueryBuilder('option')
      .where('LOWER(option.name) = LOWER(:name)', { name });

    if (excludeId !== undefined) {
      qb.andWhere('option.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`Option "${duplicate.name}" already exists.`);
    }
  }
}
