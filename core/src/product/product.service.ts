import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Category } from '../category/category.entity.js';
import { ProductOption } from '../option/option.entity.js';
import { UnitType } from '../unit/unit-type.entity.js';
import {
  ProductMaxOptionService,
} from './product-max-option.service.js';
import type { ProductMaxOptionSelection } from './product-max-option.entity.js';
import { ProductVariant } from './product-variant.entity.js';
import type {
  CreateProductDto,
  ProductOptionGroupInputDto,
  UpdateProductDto,
} from './product.dto.js';
import { Product } from './product.entity.js';

export interface ProductOptionItemResponse {
  id: number;
  name: string;
  image: string;
  option_id: number;
  option_item_id: number | null;
  price: number;
}

export interface ProductOptionResponse {
  id: number;
  name: string;
  product_items: ProductOptionItemResponse[];
}

export interface ProductMaxOptionSummary {
  id: number;
  product_id: number;
  sku: string | null;
  label: string;
  combination_key: string;
  selected_options: ProductMaxOptionSelection[];
  stock: number;
  calculated_price: number;
  total_price: number;
  is_custom_price: boolean;
}

export interface ProductResponse {
  id: number;
  name: string;
  barcode: string | null;
  image: string;
  price: number;
  discount: number;
  on_sell: boolean;
  category_id: number | null;
  category_name: string;
  unittype_id: number | null;
  option: ProductOptionResponse[];
  max_options: ProductMaxOptionSummary[];
}

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(UnitType)
    private readonly unitTypeRepository: Repository<UnitType>,
    @InjectRepository(ProductOption)
    private readonly optionRepository: Repository<ProductOption>,
    @Optional()
    private readonly maxOptionService?: ProductMaxOptionService,
  ) {}

  async findAll(): Promise<ProductResponse[]> {
    const products = await this.productRepository.find({
      relations: { category: true, unit_type: true, variants: true, max_options: true },
      order: { id: 'DESC' },
    });
    return products.map((product) => this.toResponse(product));
  }

  async findById(id: number): Promise<ProductResponse | null> {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: { category: true, unit_type: true, variants: true, max_options: true },
    });
    return product ? this.toResponse(product) : null;
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    await this.validateRelations(dto.category_id ?? null, dto.unittype_id ?? null);
    const barcode = dto.barcode?.trim() || null;
    await this.validateUniqueBarcode(barcode);
    const variants = await this.buildVariantEntities(dto.option);

    const entity = this.productRepository.create({
      name: dto.name.trim(),
      barcode,
      image: dto.image.trim(),
      price: Number(dto.price),
      discount: Number(dto.discount),
      on_sell: dto.on_sell,
      category_id: dto.category_id ?? null,
      unittype_id: dto.unittype_id ?? null,
      variants,
    });

    const saved = await this.productRepository.save(entity);
    await this.maxOptionService?.generateForProduct({
      product_id: saved.id,
      default_stock: 0,
    });
    return (await this.findById(saved.id)) ?? this.toResponse(saved);
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    const existing = await this.productRepository.findOne({
      where: { id },
      relations: { category: true, unit_type: true, variants: true },
    });
    if (!existing) {
      throw new NotFoundException(`Product #${id} not found.`);
    }

    const nextCategoryId =
      dto.category_id !== undefined ? dto.category_id : existing.category_id;
    const nextUnitTypeId =
      dto.unittype_id !== undefined ? dto.unittype_id : existing.unittype_id;

    await this.validateRelations(nextCategoryId, nextUnitTypeId);

    if (dto.name !== undefined) {
      existing.name = dto.name.trim();
    }
    if (dto.barcode !== undefined) {
      const nextBarcode = dto.barcode?.trim() || null;
      await this.validateUniqueBarcode(nextBarcode, id);
      existing.barcode = nextBarcode;
    }
    if (dto.image !== undefined) {
      existing.image = dto.image.trim();
    }
    if (dto.price !== undefined) {
      existing.price = Number(dto.price);
    }
    if (dto.discount !== undefined) {
      existing.discount = Number(dto.discount);
    }
    if (dto.on_sell !== undefined) {
      existing.on_sell = dto.on_sell;
    }
    existing.category_id = nextCategoryId;
    existing.unittype_id = nextUnitTypeId;

    await this.productRepository.save(existing);

    if (dto.option !== undefined) {
      const nextVariants = await this.buildVariantEntities(dto.option, id);
      await this.variantRepository.delete({ product_id: id });
      if (nextVariants.length > 0) {
        await this.variantRepository.save(nextVariants);
      }
    }

    const updated = await this.productRepository.findOne({
      where: { id },
      relations: { category: true, unit_type: true, variants: true },
    });
    if (updated) {
      if (dto.option !== undefined) {
        await this.maxOptionService?.syncForProduct(updated);
      } else {
        await this.maxOptionService?.recalculateForProduct(updated);
      }
      return (await this.findById(id)) ?? this.toResponse(updated);
    }

    return this.toResponse(existing);
  }

  async toggleOnSell(id: number): Promise<ProductResponse> {
    const existing = await this.productRepository.findOne({
      where: { id },
      relations: { category: true, unit_type: true, variants: true, max_options: true },
    });
    if (!existing) {
      throw new NotFoundException(`Product #${id} not found.`);
    }

    existing.on_sell = !existing.on_sell;
    await this.productRepository.save(existing);
    const updated = await this.productRepository.findOne({
      where: { id },
      relations: { category: true, unit_type: true, variants: true },
    });
    if (updated) {
      await this.maxOptionService?.recalculateForProduct(updated);
      return this.toResponse(updated);
    }

    return this.toResponse(existing);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.productRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Product #${id} not found.`);
    }

    await this.productRepository.remove(existing);
    return { success: true };
  }

  private async validateUniqueBarcode(
    barcode: string | null,
    excludeProductId?: number,
  ): Promise<void> {
    if (!barcode) return;
    const conflict = await this.productRepository.findOne({ where: { barcode } });
    if (conflict && conflict.id !== excludeProductId) {
      throw new BadRequestException(
        `Barcode "${barcode}" is already assigned to product "${conflict.name}".`,
      );
    }
  }

  private async validateRelations(
    categoryId: number | null,
    unitTypeId: number | null,
  ): Promise<void> {
    if (categoryId !== null) {
      const category = await this.categoryRepository.findOne({ where: { id: categoryId } });
      if (!category) {
        throw new NotFoundException(`Category #${categoryId} not found.`);
      }
    }

    if (unitTypeId !== null) {
      const unitType = await this.unitTypeRepository.findOne({ where: { id: unitTypeId } });
      if (!unitType) {
        throw new NotFoundException(`Unit type #${unitTypeId} not found.`);
      }
    }
  }

  private async buildVariantEntities(
    optionGroups: ProductOptionGroupInputDto[],
    productId?: number,
  ): Promise<ProductVariant[]> {
    if (optionGroups.length === 0) {
      return [];
    }

    const masterOptions = await this.optionRepository.find({
      relations: { product_items: true },
    });
    const masterByName = new Map(
      masterOptions.map((opt) => [opt.name.trim().toLowerCase(), opt]),
    );

    const seenGroups = new Set<string>();
    const variants: ProductVariant[] = [];

    for (const group of optionGroups) {
      const optionName = group.name.trim();
      const groupKey = optionName.toLowerCase();
      if (seenGroups.has(groupKey)) {
        throw new BadRequestException(`Duplicate option group "${optionName}" in product.`);
      }
      seenGroups.add(groupKey);

      const masterOpt = masterByName.get(groupKey);
      const itemByName = new Map(
        (masterOpt?.product_items ?? []).map((item) => [item.name.trim().toLowerCase(), item]),
      );

      const seenItems = new Set<string>();
      for (const item of group.product_items) {
        const itemName = item.name.trim();
        const itemKey = itemName.toLowerCase();
        if (seenItems.has(itemKey)) {
          throw new BadRequestException(
            `Duplicate variant "${itemName}" in option "${optionName}".`,
          );
        }
        seenItems.add(itemKey);

        const masterItem = itemByName.get(itemKey);
        const resolvedOptionName = masterOpt?.name ?? optionName;
        const resolvedItemName = masterItem?.name ?? itemName;

        const variant = this.variantRepository.create({
          ...(productId !== undefined ? { product_id: productId } : {}),
          option_id: masterOpt?.id ?? null,
          option_name: resolvedOptionName,
          option_item_id: masterItem?.id ?? null,
          name: resolvedItemName,
          image: item.image ?? null,
          price: Number(item.price),
        });

        variants.push(variant);
      }
    }

    return variants;
  }

  toResponse(product: Product): ProductResponse {
    const sortedVariants = [...(product.variants ?? [])].sort((a, b) => a.id - b.id);
    const groupMap = new Map<string, ProductOptionResponse>();
    let fallbackGroupId = -1;

    for (const variant of sortedVariants) {
      const key =
        variant.option_id !== null
          ? `id:${variant.option_id}`
          : `name:${variant.option_name.toLowerCase()}`;

      let group = groupMap.get(key);
      if (!group) {
        const groupId = variant.option_id ?? fallbackGroupId--;
        group = {
          id: groupId,
          name: variant.option_name,
          product_items: [],
        };
        groupMap.set(key, group);
      }

      group.product_items.push({
        id: variant.id,
        name: variant.name,
        image: variant.image ?? '',
        option_id: group.id,
        option_item_id: variant.option_item_id,
        price: Number(variant.price),
      });
    }

    const maxOptions: ProductMaxOptionSummary[] = [...(product.max_options ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((row) => ({
        id: row.id,
        product_id: row.product_id,
        sku: row.sku ?? null,
        label: row.label,
        combination_key: row.combination_key,
        selected_options: row.selected_options ?? [],
        stock: Number(row.stock) || 0,
        calculated_price: Number(row.calculated_price) || 0,
        total_price: Number(row.total_price) || 0,
        is_custom_price: Boolean(row.is_custom_price),
      }));

    return {
      id: product.id,
      name: product.name,
      barcode: product.barcode ?? null,
      image: product.image,
      price: Number(product.price),
      discount: Number(product.discount),
      on_sell: Boolean(product.on_sell),
      category_id: product.category_id,
      category_name: product.category?.name ?? 'Uncategorized',
      unittype_id: product.unittype_id,
      option: Array.from(groupMap.values()),
      max_options: maxOptions,
    };
  }
}
