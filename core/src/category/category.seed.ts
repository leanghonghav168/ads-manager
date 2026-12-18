import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Category } from './category.entity.js';

export interface SeedCategoriesResult {
  seededCount: number;
}

function makeCategorySvgBase64(label: string, bgColor: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="${bgColor}"/><text x="48" y="56" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#ffffff">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export async function seedDefaultCategories(
  categoryRepository: Repository<Category>,
  logger?: Logger,
): Promise<SeedCategoriesResult> {
  const existingCount = await categoryRepository.count();
  if (existingCount > 0) {
    return { seededCount: 0 };
  }

  const defaults = [
    {
      name: 'Electronics',
      image: makeCategorySvgBase64('EL', '#4f46e5'),
    },
    {
      name: 'Fashion',
      image: makeCategorySvgBase64('FA', '#0ea5e9'),
    },
    {
      name: 'Home & Living',
      image: makeCategorySvgBase64('HL', '#10b981'),
    },
  ];

  const saved = await categoryRepository.save(
    defaults.map((item) => categoryRepository.create(item)),
  );
  logger?.log(`Seeded ${saved.length} default categories.`);
  return { seededCount: saved.length };
}

@Injectable()
export class CategorySeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CategorySeedService.name);

  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) { }

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'test' || process.env.SKIP_SEED === 'true') {
      return;
    }

    await seedDefaultCategories(this.categoryRepository, this.logger);
  }
}
