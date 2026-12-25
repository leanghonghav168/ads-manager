import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import { Product } from '../product/product.entity.js';
import { ProductUnit } from './product-unit.entity.js';
import { UnitName } from './unit-name.entity.js';
import type { UpsertProductUnitsDto } from './unit.dto.js';

export interface ProductUnitResponse {
  id: number | null;
  product_id: number;
  unit_id: number | null;
  unit_name: string;
  conversion_to_base: number;
  is_base_unit: boolean;
  is_default_purchase: boolean;
  is_default_sell: boolean;
  barcode: string | null;
  is_active: boolean;
  is_legacy_derived: boolean;
}

@Injectable()
export class ProductUnitService {
  constructor(
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(UnitName)
    private readonly unitNameRepository: Repository<UnitName>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  async findByProduct(productId: number): Promise<ProductUnitResponse[]> {
    const product = await this.productRepository.findOne({
      where: { id: productId },
      relations: { unit_type: true },
    });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found.`);
    }

    const configured = await this.productUnitRepository.find({
      where: { product_id: productId },
      relations: { unit: true },
      order: { conversion_to_base: 'ASC', id: 'ASC' },
    });

    if (configured.length > 0) {
      return configured.map((row) => ({
        id: row.id,
        product_id: row.product_id,
        unit_id: row.unit_id,
        unit_name: row.unit?.name ?? `Unit #${row.unit_id}`,
        conversion_to_base: Math.max(1, Number(row.conversion_to_base) || 1),
        is_base_unit: Boolean(row.is_base_unit),
        is_default_purchase: Boolean(row.is_default_purchase),
        is_default_sell: Boolean(row.is_default_sell),
        barcode: row.barcode ?? null,
        is_active: Boolean(row.is_active),
        is_legacy_derived: false,
      }));
    }

    // Legacy fallback derived from product.unit_type
    const ut = product.unit_type;
    if (!ut) {
      return [
        {
          id: null,
          product_id: productId,
          unit_id: null,
          unit_name: 'Piece',
          conversion_to_base: 1,
          is_base_unit: true,
          is_default_purchase: true,
          is_default_sell: true,
          barcode: null,
          is_active: true,
          is_legacy_derived: true,
        },
      ];
    }

    const itemsPerUnit = Math.max(1, Math.floor(Number(ut.item) || 1));
    if (itemsPerUnit <= 1) {
      return [
        {
          id: null,
          product_id: productId,
          unit_id: ut.unit_name_id ?? ut.item_unit_id ?? null,
          unit_name: ut.item_name || ut.name || 'Piece',
          conversion_to_base: 1,
          is_base_unit: true,
          is_default_purchase: true,
          is_default_sell: true,
          barcode: null,
          is_active: true,
          is_legacy_derived: true,
        },
      ];
    }

    return [
      {
        id: null,
        product_id: productId,
        unit_id: ut.item_unit_id ?? null,
        unit_name: ut.item_name || 'Piece',
        conversion_to_base: 1,
        is_base_unit: true,
        is_default_purchase: false,
        is_default_sell: true,
        barcode: null,
        is_active: true,
        is_legacy_derived: true,
      },
      {
        id: null,
        product_id: productId,
        unit_id: ut.unit_name_id ?? null,
        unit_name: ut.name,
        conversion_to_base: itemsPerUnit,
        is_base_unit: false,
        is_default_purchase: true,
        is_default_sell: false,
        barcode: null,
        is_active: true,
        is_legacy_derived: true,
      },
    ];
  }

  async syncProductUnits(
    productId: number,
    dto: UpsertProductUnitsDto,
  ): Promise<ProductUnitResponse[]> {
    const product = await this.productRepository.findOne({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found.`);
    }

    const unitIds = [...new Set(dto.units.map((u) => u.unit_id))];
    if (unitIds.length !== dto.units.length) {
      throw new BadRequestException('Duplicate unit_id entries are not allowed for the same product.');
    }

    const activeUnits = dto.units.filter((u) => u.is_active !== false);
    if (activeUnits.length === 0) {
      throw new BadRequestException('At least one active unit is required.');
    }

    const baseUnits = activeUnits.filter((u) => u.is_base_unit);
    if (baseUnits.length !== 1) {
      throw new BadRequestException('Exactly one active base unit (conversion = 1) must be selected.');
    }
    if (baseUnits[0]!.conversion_to_base !== 1) {
      throw new BadRequestException('The base unit must have conversion_to_base = 1.');
    }

    const masterUnits = await this.unitNameRepository.find({
      where: { id: In(unitIds) },
    });
    if (masterUnits.length !== unitIds.length) {
      throw new BadRequestException('One or more selected units do not exist.');
    }

    const saveWork = async (repo: Repository<ProductUnit>) => {
      await repo.delete({ product_id: productId });
      const entities = dto.units.map((entry) =>
        repo.create({
          product_id: productId,
          unit_id: entry.unit_id,
          conversion_to_base: Math.max(1, Math.floor(entry.conversion_to_base)),
          is_base_unit: Boolean(entry.is_base_unit),
          is_default_purchase: Boolean(entry.is_default_purchase),
          is_default_sell: Boolean(entry.is_default_sell),
          barcode: entry.barcode ?? null,
          is_active: entry.is_active !== false,
        }),
      );
      await repo.save(entities);
    };

    if (this.dataSource) {
      await this.dataSource.transaction((manager) =>
        saveWork(manager.getRepository(ProductUnit)),
      );
    } else {
      await saveWork(this.productUnitRepository);
    }

    return this.findByProduct(productId);
  }

  async resolveUnitConversion(
    productId: number,
    unitId: number | null | undefined,
    fallbackItemsPerUnit = 1,
  ): Promise<{ conversion_to_base: number; unit_name: string | null }> {
    if (!unitId) {
      return {
        conversion_to_base: Math.max(1, Math.floor(Number(fallbackItemsPerUnit) || 1)),
        unit_name: null,
      };
    }

    const configured = await this.productUnitRepository.find({
      where: { product_id: productId },
      relations: { unit: true },
    });

    if (configured.length > 0) {
      const matched = configured.find((u) => u.unit_id === unitId);
      if (!matched) {
        throw new BadRequestException(
          `Unit #${unitId} is not configured for product #${productId}.`,
        );
      }
      if (!matched.is_active) {
        throw new BadRequestException(
          `Unit "${matched.unit?.name ?? unitId}" is inactive for product #${productId}.`,
        );
      }
      return {
        conversion_to_base: Math.max(1, Math.floor(Number(matched.conversion_to_base) || 1)),
        unit_name: matched.unit?.name ?? null,
      };
    }

    const units = await this.findByProduct(productId);
    const derived = units.find((u) => u.unit_id === unitId);
    if (derived) {
      return {
        conversion_to_base: derived.conversion_to_base,
        unit_name: derived.unit_name,
      };
    }

    const masterUnit = await this.unitNameRepository.findOne({ where: { id: unitId } });
    if (!masterUnit) {
      throw new BadRequestException(`Unit #${unitId} does not exist.`);
    }

    return {
      conversion_to_base: Math.max(1, Math.floor(Number(fallbackItemsPerUnit) || 1)),
      unit_name: masterUnit.name,
    };
  }
}
