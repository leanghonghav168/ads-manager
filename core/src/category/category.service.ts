import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CreateCategoryDto, UpdateCategoryDto } from './category.dto.js';
import { Category } from './category.entity.js';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categoryRepository.find({ order: { id: 'ASC' } });
  }

  async findById(id: number): Promise<Category | null> {
    return this.categoryRepository.findOne({ where: { id } });
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const name = dto.name.trim();
    await this.ensureUniqueName(name);

    const entity = this.categoryRepository.create({
      name,
      image: dto.image.trim(),
    });
    return this.categoryRepository.save(entity);
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
    const existing = await this.categoryRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Category #${id} not found.`);
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    if (dto.name !== undefined) {
      await this.ensureUniqueName(nextName, id);
    }

    existing.name = nextName;
    if (dto.image !== undefined) {
      existing.image = dto.image ? dto.image.trim() : null;
    }

    return this.categoryRepository.save(existing);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.categoryRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Category #${id} not found.`);
    }

    await this.categoryRepository.remove(existing);
    return { success: true };
  }

  private async ensureUniqueName(name: string, excludeId?: number): Promise<void> {
    const qb = this.categoryRepository
      .createQueryBuilder('category')
      .where('LOWER(category.name) = LOWER(:name)', { name });

    if (excludeId !== undefined) {
      qb.andWhere('category.id != :excludeId', { excludeId });
    }

    const duplicate = await qb.getOne();
    if (duplicate) {
      throw new ConflictException(`Category "${duplicate.name}" already exists.`);
    }
  }
}
