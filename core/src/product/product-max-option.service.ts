import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import type {
  CreateProductMaxOptionDto,
  GenerateProductMaxOptionsDto,
  ProductMaxOptionSelectionInputDto,
  StockInDto,
  UpdateProductMaxOptionDto,
  UpdateStockBatchDto,
} from './product-max-option.dto.js';
import {
  ProductMaxOption,
  type ProductMaxOptionSelection,
} from './product-max-option.entity.js';
import type { ProductVariant } from './product-variant.entity.js';
import { Product } from './product.entity.js';
import { StockBatch } from './stock-batch.entity.js';
import {
  classifyExpiry,
  type ExpiryStatus,
  getTodayDateString,
  normalizeDateOnly,
  sortBatchesFefo,
} from './stock-expiry.util.js';

export interface StockBatchResponse {
  id: number;
  product_max_option_id: number;
  qty_in: number;
  qty_remaining: number;
  stock_in_date: string;
  expired_date: string | null;
  note: string | null;
  expiry_status: ExpiryStatus;
  days_until_expiry: number | null;
  created_at: string;
}

export interface ProductMaxOptionResponse {
  id: number;
  product_id: number;
  product_name: string;
  product_image: string;
  product_base_price: number;
  product_discount: number;
  sku: string | null;
  label: string;
  combination_key: string;
  selected_options: ProductMaxOptionSelection[];
  stock: number;
  sellable_stock: number;
  expired_stock: number;
  expiring_soon_stock: number;
  stock_in_date: string | null;
  expired_date: string | null;
  next_expired_date: string | null;
  expiry_status: ExpiryStatus;
  days_until_expiry: number | null;
  batches: StockBatchResponse[];
  calculated_price: number;
  total_price: number;
  is_custom_price: boolean;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeProductEffectiveBasePrice(product: Pick<Product, 'price' | 'discount'>): number {
  const basePrice = Number(product.price) || 0;
  const discount = Number(product.discount) || 0;
  if (discount <= 0) {
    return roundMoney(Math.max(0, basePrice));
  }
  return roundMoney(Math.max(0, basePrice * (1 - discount / 100)));
}

export const DEFAULT_COMBINATION_KEY = 'default';
export const DEFAULT_COMBINATION_LABEL = 'Default';

export function buildCombinationMetadata(selections: ProductMaxOptionSelection[]): {
  label: string;
  combination_key: string;
} {
  if (selections.length === 0) {
    return {
      label: DEFAULT_COMBINATION_LABEL,
      combination_key: DEFAULT_COMBINATION_KEY,
    };
  }

  const ordered = [...selections].sort((a, b) =>
    `${a.option_name.toLowerCase()}:${a.variant_name.toLowerCase()}`.localeCompare(
      `${b.option_name.toLowerCase()}:${b.variant_name.toLowerCase()}`,
    ),
  );

  const label = ordered.map((item) => `${item.option_name}: ${item.variant_name}`).join(' / ');
  const combination_key = ordered
    .map((item) => `${item.option_name.trim().toLowerCase()}:${item.variant_name.trim().toLowerCase()}`)
    .join('|');

  return { label, combination_key };
}

@Injectable()
export class ProductMaxOptionService {
  constructor(
    @InjectRepository(ProductMaxOption)
    private readonly maxOptionRepository: Repository<ProductMaxOption>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @Optional()
    @InjectRepository(StockBatch)
    private readonly stockBatchRepository?: Repository<StockBatch>,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  async findAll(productId?: number): Promise<ProductMaxOptionResponse[]> {
    const rows = await this.maxOptionRepository.find({
      where: productId !== undefined ? { product_id: productId } : {},
      relations: { product: true, batches: true },
      order: { product_id: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findById(id: number): Promise<ProductMaxOptionResponse | null> {
    const row = await this.maxOptionRepository.findOne({
      where: { id },
      relations: { product: true, batches: true },
    });
    return row ? this.toResponse(row) : null;
  }

  async create(dto: CreateProductMaxOptionDto): Promise<ProductMaxOptionResponse> {
    const product = await this.loadProductOrThrow(dto.product_id);
    const selectedOptions = this.resolveSelectionsFromProduct(
      product,
      dto.variant_ids,
      dto.selections,
    );
    const { label, combination_key } = buildCombinationMetadata(selectedOptions);

    const duplicate = await this.maxOptionRepository.findOne({
      where: { product_id: product.id, combination_key },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Combination "${label}" already exists for product "${product.name}".`,
      );
    }

    const calculatedPrice = this.calculateCombinationPrice(product, selectedOptions);
    const isCustomPrice = dto.total_price !== undefined && dto.use_auto_price !== true;
    const totalPrice = isCustomPrice ? roundMoney(Number(dto.total_price)) : calculatedPrice;

    const initialStock = Math.max(0, Math.floor(Number(dto.stock) || 0));
    const stockInDate = dto.stock_in_date ?? getTodayDateString();
    const expiredDate = dto.expired_date ?? null;
    if (expiredDate && expiredDate < stockInDate) {
      throw new BadRequestException('Expired date cannot be earlier than Stock In date.');
    }

    const entity = this.maxOptionRepository.create({
      product_id: product.id,
      sku: dto.sku ?? null,
      label,
      combination_key,
      selected_options: selectedOptions,
      stock: initialStock,
      calculated_price: calculatedPrice,
      total_price: totalPrice,
      is_custom_price: isCustomPrice,
    });

    const saved = await this.maxOptionRepository.save(entity);
    if (initialStock > 0 && this.stockBatchRepository) {
      const batch = this.stockBatchRepository.create({
        product_max_option_id: saved.id,
        qty_in: initialStock,
        qty_remaining: initialStock,
        stock_in_date: stockInDate,
        expired_date: expiredDate,
        note: 'Initial stock',
      });
      await this.stockBatchRepository.save(batch);
    }

    return (await this.findById(saved.id)) ?? this.toResponse(saved, product);
  }

  async stockIn(dto: StockInDto): Promise<{
    updated_count: number;
    max_options: ProductMaxOptionResponse[];
  }> {
    const today = getTodayDateString();
    const normalizedItems = dto.items.map((item) => {
      const stockInDate = normalizeDateOnly(item.stock_in_date) ?? today;
      const expiredDate = normalizeDateOnly(item.expired_date);
      if (expiredDate && expiredDate < stockInDate) {
        throw new BadRequestException('Expired date cannot be earlier than Stock In date.');
      }
      return {
        product_max_option_id: item.product_max_option_id,
        qty: Math.max(1, Math.floor(Number(item.qty) || 0)),
        stock_in_date: stockInDate,
        expired_date: expiredDate,
        note: item.note ?? null,
      };
    });

    const optionIds = [...new Set(normalizedItems.map((item) => item.product_max_option_id))];

    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
    ) => {
      const rows = await maxOptionRepo.find({
        where: { id: In(optionIds) },
        ...(this.dataSource ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      const byId = new Map(rows.map((row) => [row.id, row]));
      for (const id of optionIds) {
        if (!byId.has(id)) {
          throw new NotFoundException(`Product max option #${id} not found.`);
        }
      }

      const newBatches: StockBatch[] = [];
      for (const item of normalizedItems) {
        const target = byId.get(item.product_max_option_id)!;
        target.stock = Math.max(0, Number(target.stock) || 0) + item.qty;
        newBatches.push(
          batchRepo.create({
            product_max_option_id: target.id,
            qty_in: item.qty,
            qty_remaining: item.qty,
            stock_in_date: item.stock_in_date,
            expired_date: item.expired_date,
            note: item.note,
          }),
        );
      }

      await maxOptionRepo.save([...byId.values()]);
      await batchRepo.save(newBatches);
    };

    if (this.dataSource) {
      await this.dataSource.transaction(async (manager) => {
        await runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
        );
      });
    } else if (this.stockBatchRepository) {
      await runWork(this.maxOptionRepository, this.stockBatchRepository);
    } else {
      throw new BadRequestException('Stock batch repository is not configured.');
    }

    const updatedRows = await this.maxOptionRepository.find({
      where: { id: In(optionIds) },
      relations: { product: true, batches: true },
      order: { product_id: 'ASC', id: 'ASC' },
    });

    return {
      updated_count: normalizedItems.length,
      max_options: updatedRows.map((row) => this.toResponse(row)),
    };
  }

  async writeOffBatch(batchId: number): Promise<ProductMaxOptionResponse> {
    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
    ): Promise<number> => {
      const batch = await batchRepo.findOne({ where: { id: batchId } });
      if (!batch) {
        throw new NotFoundException(`Stock batch #${batchId} not found.`);
      }
      const remaining = Math.max(0, Number(batch.qty_remaining) || 0);
      if (remaining === 0) {
        throw new BadRequestException(`Stock batch #${batchId} has no remaining stock to write off.`);
      }

      const maxOption = await maxOptionRepo.findOne({
        where: { id: batch.product_max_option_id },
        ...(this.dataSource ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (!maxOption) {
        throw new NotFoundException(
          `Product max option #${batch.product_max_option_id} not found.`,
        );
      }

      maxOption.stock = Math.max(0, (Number(maxOption.stock) || 0) - remaining);
      batch.qty_remaining = 0;

      await batchRepo.save(batch);
      await maxOptionRepo.save(maxOption);
      return maxOption.id;
    };

    let maxOptionId: number;
    if (this.dataSource) {
      maxOptionId = await this.dataSource.transaction((manager) =>
        runWork(manager.getRepository(ProductMaxOption), manager.getRepository(StockBatch)),
      );
    } else if (this.stockBatchRepository) {
      maxOptionId = await runWork(this.maxOptionRepository, this.stockBatchRepository);
    } else {
      throw new BadRequestException('Stock batch repository is not configured.');
    }

    const refreshed = await this.findById(maxOptionId);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${maxOptionId} not found.`);
    }
    return refreshed;
  }

  async updateBatch(
    batchId: number,
    dto: UpdateStockBatchDto,
  ): Promise<ProductMaxOptionResponse> {
    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
    ): Promise<number> => {
      const batch = await batchRepo.findOne({ where: { id: batchId } });
      if (!batch) {
        throw new NotFoundException(`Stock batch #${batchId} not found.`);
      }

      const maxOption = await maxOptionRepo.findOne({
        where: { id: batch.product_max_option_id },
        ...(this.dataSource ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (!maxOption) {
        throw new NotFoundException(
          `Product max option #${batch.product_max_option_id} not found.`,
        );
      }

      const nextStockInDate =
        dto.stock_in_date !== undefined
          ? (normalizeDateOnly(dto.stock_in_date) ?? getTodayDateString())
          : (normalizeDateOnly(batch.stock_in_date) ?? getTodayDateString());
      const nextExpiredDate =
        dto.expired_date !== undefined
          ? normalizeDateOnly(dto.expired_date)
          : normalizeDateOnly(batch.expired_date);

      if (nextExpiredDate && nextExpiredDate < nextStockInDate) {
        throw new BadRequestException('Expired date cannot be earlier than Stock In date.');
      }

      if (dto.qty_remaining !== undefined) {
        const oldRemaining = Math.max(0, Number(batch.qty_remaining) || 0);
        const nextRemaining = Math.max(0, Math.floor(Number(dto.qty_remaining) || 0));
        const delta = nextRemaining - oldRemaining;
        maxOption.stock = Math.max(0, (Number(maxOption.stock) || 0) + delta);
        batch.qty_remaining = nextRemaining;
        if (nextRemaining > (Number(batch.qty_in) || 0)) {
          batch.qty_in = nextRemaining;
        }
      }

      batch.stock_in_date = nextStockInDate;
      batch.expired_date = nextExpiredDate;
      if (dto.note !== undefined) {
        batch.note = dto.note;
      }

      await batchRepo.save(batch);
      await maxOptionRepo.save(maxOption);
      return maxOption.id;
    };

    let maxOptionId: number;
    if (this.dataSource) {
      maxOptionId = await this.dataSource.transaction((manager) =>
        runWork(manager.getRepository(ProductMaxOption), manager.getRepository(StockBatch)),
      );
    } else if (this.stockBatchRepository) {
      maxOptionId = await runWork(this.maxOptionRepository, this.stockBatchRepository);
    } else {
      throw new BadRequestException('Stock batch repository is not configured.');
    }

    const refreshed = await this.findById(maxOptionId);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${maxOptionId} not found.`);
    }
    return refreshed;
  }

  async generateForProduct(
    dto: GenerateProductMaxOptionsDto,
  ): Promise<{
    created_count: number;
    skipped_count: number;
    max_options: ProductMaxOptionResponse[];
  }> {
    const product = await this.loadProductOrThrow(dto.product_id);
    const validByKey = this.buildValidCombinationMap(product);

    const existingRows = await this.maxOptionRepository.find({
      where: { product_id: product.id },
    });
    const existingKeys = new Set(existingRows.map((row) => row.combination_key));

    const toCreate: ProductMaxOption[] = [];
    let skippedCount = 0;

    for (const [combinationKey, valid] of validByKey.entries()) {
      if (existingKeys.has(combinationKey)) {
        skippedCount += 1;
        continue;
      }
      existingKeys.add(combinationKey);

      toCreate.push(
        this.maxOptionRepository.create({
          product_id: product.id,
          sku: null,
          label: valid.label,
          combination_key: combinationKey,
          selected_options: valid.selectedOptions,
          stock: Math.max(0, Math.floor(Number(dto.default_stock) || 0)),
          calculated_price: valid.calculatedPrice,
          total_price: valid.calculatedPrice,
          is_custom_price: false,
        }),
      );
    }

    if (toCreate.length > 0) {
      await this.maxOptionRepository.save(toCreate);
    }

    const maxOptions = await this.findAll(product.id);
    return {
      created_count: toCreate.length,
      skipped_count: skippedCount,
      max_options: maxOptions,
    };
  }

  async update(id: number, dto: UpdateProductMaxOptionDto): Promise<ProductMaxOptionResponse> {
    const existing = await this.maxOptionRepository.findOne({
      where: { id },
      relations: { product: { variants: true } },
    });
    if (!existing) {
      throw new NotFoundException(`Product max option #${id} not found.`);
    }

    const product =
      existing.product ?? (await this.loadProductOrThrow(existing.product_id));

    let nextSelections = existing.selected_options;
    if (dto.variant_ids !== undefined || dto.selections !== undefined) {
      nextSelections = this.resolveSelectionsFromProduct(
        product,
        dto.variant_ids,
        dto.selections,
      );
    } else {
      nextSelections = this.refreshSelectionsFromProduct(product, existing.selected_options);
    }

    const { label, combination_key } = buildCombinationMetadata(nextSelections);
    if (combination_key !== existing.combination_key) {
      const conflict = await this.maxOptionRepository.findOne({
        where: { product_id: product.id, combination_key },
      });
      if (conflict && conflict.id !== id) {
        throw new BadRequestException(
          `Combination "${label}" already exists for product "${product.name}".`,
        );
      }
    }

    const calculatedPrice = this.calculateCombinationPrice(product, nextSelections);

    if (dto.sku !== undefined) {
      existing.sku = dto.sku;
    }
    if (dto.stock !== undefined) {
      existing.stock = Math.max(0, Math.floor(Number(dto.stock)));
    }

    existing.selected_options = nextSelections;
    existing.label = label;
    existing.combination_key = combination_key;
    existing.calculated_price = calculatedPrice;

    if (dto.use_auto_price === true || dto.total_price === null) {
      existing.is_custom_price = false;
      existing.total_price = calculatedPrice;
    } else if (dto.total_price !== undefined) {
      existing.is_custom_price = true;
      existing.total_price = roundMoney(Number(dto.total_price));
    } else if (!existing.is_custom_price) {
      existing.total_price = calculatedPrice;
    }

    await this.maxOptionRepository.save(existing);
    return (await this.findById(id)) ?? this.toResponse(existing, product);
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.maxOptionRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Product max option #${id} not found.`);
    }
    await this.maxOptionRepository.remove(existing);
    return { success: true };
  }

  async recalculateForProduct(product: Product): Promise<void> {
    const rows = await this.maxOptionRepository.find({
      where: { product_id: product.id },
    });
    if (rows.length === 0) {
      return;
    }

    for (const row of rows) {
      const refreshedSelections = this.refreshSelectionsFromProduct(
        product,
        row.selected_options,
      );
      const { label, combination_key } = buildCombinationMetadata(refreshedSelections);
      const calculatedPrice = this.calculateCombinationPrice(product, refreshedSelections);
      row.selected_options = refreshedSelections;
      row.label = label;
      row.combination_key = combination_key;
      row.calculated_price = calculatedPrice;
      if (!row.is_custom_price) {
        row.total_price = calculatedPrice;
      }
    }

    await this.maxOptionRepository.save(rows);
  }

  async syncForProduct(product: Product): Promise<void> {
    const validByKey = this.buildValidCombinationMap(product);

    const existingRows = await this.maxOptionRepository.find({
      where: { product_id: product.id },
    });

    const staleRows: ProductMaxOption[] = [];
    const keptRows: ProductMaxOption[] = [];
    const keptKeys = new Set<string>();

    for (const row of existingRows) {
      const valid = validByKey.get(row.combination_key);
      if (!valid) {
        staleRows.push(row);
        continue;
      }
      keptKeys.add(row.combination_key);
      row.selected_options = valid.selectedOptions;
      row.label = valid.label;
      row.calculated_price = valid.calculatedPrice;
      if (!row.is_custom_price) {
        row.total_price = valid.calculatedPrice;
      }
      keptRows.push(row);
    }

    if (staleRows.length > 0) {
      await this.maxOptionRepository.remove(staleRows);
    }

    if (keptRows.length > 0) {
      await this.maxOptionRepository.save(keptRows);
    }

    const toCreate: ProductMaxOption[] = [];
    for (const [combinationKey, valid] of validByKey.entries()) {
      if (keptKeys.has(combinationKey)) {
        continue;
      }
      toCreate.push(
        this.maxOptionRepository.create({
          product_id: product.id,
          sku: null,
          label: valid.label,
          combination_key: combinationKey,
          selected_options: valid.selectedOptions,
          stock: 0,
          calculated_price: valid.calculatedPrice,
          total_price: valid.calculatedPrice,
          is_custom_price: false,
        }),
      );
    }

    if (toCreate.length > 0) {
      await this.maxOptionRepository.save(toCreate);
    }
  }

  private buildValidCombinationMap(
    product: Product,
  ): Map<
    string,
    {
      label: string;
      selectedOptions: ProductMaxOptionSelection[];
      calculatedPrice: number;
    }
  > {
    const groups = this.groupProductVariants(product.variants ?? []);
    const validByKey = new Map<
      string,
      {
        label: string;
        selectedOptions: ProductMaxOptionSelection[];
        calculatedPrice: number;
      }
    >();

    if (groups.length === 0) {
      const { label, combination_key } = buildCombinationMetadata([]);
      validByKey.set(combination_key, {
        label,
        selectedOptions: [],
        calculatedPrice: this.calculateCombinationPrice(product, []),
      });
      return validByKey;
    }

    const combinations = this.cartesianProduct(groups);
    for (const combo of combinations) {
      const selectedOptions = combo.map((variant) => this.variantToSelection(variant));
      const { label, combination_key } = buildCombinationMetadata(selectedOptions);
      const calculatedPrice = this.calculateCombinationPrice(product, selectedOptions);
      validByKey.set(combination_key, {
        label,
        selectedOptions,
        calculatedPrice,
      });
    }

    return validByKey;
  }

  private async loadProductOrThrow(productId: number): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id: productId },
      relations: { variants: true },
    });
    if (!product) {
      throw new NotFoundException(`Product #${productId} not found.`);
    }
    return product;
  }

  private resolveSelectionsFromProduct(
    product: Product,
    variantIds?: number[],
    selections?: ProductMaxOptionSelectionInputDto[],
  ): ProductMaxOptionSelection[] {
    const variants = product.variants ?? [];
    const byId = new Map(variants.map((variant) => [variant.id, variant]));
    const byKey = new Map(
      variants.map((variant) => [
        `${variant.option_name.trim().toLowerCase()}::${variant.name.trim().toLowerCase()}`,
        variant,
      ]),
    );

    const resolved: ProductMaxOptionSelection[] = [];
    const seenOptions = new Set<string>();

    if (variantIds && variantIds.length > 0) {
      for (const variantId of variantIds) {
        const variant = byId.get(variantId);
        if (!variant) {
          throw new BadRequestException(
            `Variant #${variantId} does not belong to product "${product.name}".`,
          );
        }
        const optKey = variant.option_name.trim().toLowerCase();
        if (seenOptions.has(optKey)) {
          throw new BadRequestException(
            `Cannot select multiple variants for option "${variant.option_name}".`,
          );
        }
        seenOptions.add(optKey);
        resolved.push(this.variantToSelection(variant));
      }
      return resolved;
    }

    if (selections && selections.length > 0) {
      for (const item of selections) {
        const matched =
          (item.variant_id !== undefined ? byId.get(item.variant_id) : undefined) ??
          byKey.get(
            `${item.option_name.trim().toLowerCase()}::${item.variant_name.trim().toLowerCase()}`,
          );
        if (!matched) {
          throw new BadRequestException(
            `Option "${item.option_name}: ${item.variant_name}" was not found on product "${product.name}".`,
          );
        }
        const optKey = matched.option_name.trim().toLowerCase();
        if (seenOptions.has(optKey)) {
          throw new BadRequestException(
            `Cannot select multiple variants for option "${matched.option_name}".`,
          );
        }
        seenOptions.add(optKey);
        resolved.push(this.variantToSelection(matched));
      }
      return resolved;
    }

    throw new BadRequestException('Select at least one option variant for this combination.');
  }

  private refreshSelectionsFromProduct(
    product: Product,
    existingSelections: ProductMaxOptionSelection[],
  ): ProductMaxOptionSelection[] {
    const variants = product.variants ?? [];
    const byId = new Map(variants.map((variant) => [variant.id, variant]));
    const byKey = new Map(
      variants.map((variant) => [
        `${variant.option_name.trim().toLowerCase()}::${variant.name.trim().toLowerCase()}`,
        variant,
      ]),
    );

    return existingSelections.map((sel) => {
      const matched =
        (sel.variant_id !== null ? byId.get(sel.variant_id) : undefined) ??
        byKey.get(
          `${sel.option_name.trim().toLowerCase()}::${sel.variant_name.trim().toLowerCase()}`,
        );
      if (!matched) {
        return sel;
      }
      return this.variantToSelection(matched);
    });
  }

  private variantToSelection(variant: ProductVariant): ProductMaxOptionSelection {
    return {
      variant_id: variant.id,
      option_id: variant.option_id,
      option_name: variant.option_name,
      variant_name: variant.name,
      price: roundMoney(Number(variant.price) || 0),
    };
  }

  private calculateCombinationPrice(
    product: Pick<Product, 'price' | 'discount'>,
    selections: ProductMaxOptionSelection[],
  ): number {
    const baseEffective = computeProductEffectiveBasePrice(product);
    const optionSum = selections.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    return roundMoney(baseEffective + optionSum);
  }

  private groupProductVariants(variants: ProductVariant[]): ProductVariant[][] {
    const groups = new Map<string, ProductVariant[]>();
    const sorted = [...variants].sort((a, b) => a.id - b.id);
    for (const variant of sorted) {
      const key =
        variant.option_id !== null
          ? `id:${variant.option_id}`
          : `name:${variant.option_name.trim().toLowerCase()}`;
      const list = groups.get(key) ?? [];
      list.push(variant);
      groups.set(key, list);
    }
    return [...groups.values()].filter((group) => group.length > 0);
  }

  private cartesianProduct(groups: ProductVariant[][]): ProductVariant[][] {
    return groups.reduce<ProductVariant[][]>(
      (acc, group) => acc.flatMap((prefix) => group.map((variant) => [...prefix, variant])),
      [[]],
    );
  }

  toResponse(row: ProductMaxOption, productOverride?: Product): ProductMaxOptionResponse {
    const product = productOverride ?? row.product;
    const today = getTodayDateString();
    const stock = Math.max(0, Number(row.stock) || 0);

    const mappedBatches: StockBatchResponse[] = (row.batches ?? []).map((batch) => {
      const stockInDate = normalizeDateOnly(batch.stock_in_date) ?? today;
      const expiredDate = normalizeDateOnly(batch.expired_date);
      const { status, days_until_expiry } = classifyExpiry(expiredDate, today);
      return {
        id: batch.id,
        product_max_option_id: batch.product_max_option_id,
        qty_in: Math.max(0, Number(batch.qty_in) || 0),
        qty_remaining: Math.max(0, Number(batch.qty_remaining) || 0),
        stock_in_date: stockInDate,
        expired_date: expiredDate,
        note: batch.note ?? null,
        expiry_status: status,
        days_until_expiry,
        created_at:
          batch.created_at instanceof Date
            ? batch.created_at.toISOString()
            : String(batch.created_at ?? new Date().toISOString()),
      };
    });

    const activeBatches = sortBatchesFefo(mappedBatches.filter((b) => b.qty_remaining > 0));
    const depletedBatches = mappedBatches
      .filter((b) => b.qty_remaining === 0)
      .sort((a, b) => b.stock_in_date.localeCompare(a.stock_in_date) || b.id - a.id)
      .slice(0, 10);

    const expiredStock = activeBatches
      .filter((b) => b.expiry_status === 'expired')
      .reduce((sum, b) => sum + b.qty_remaining, 0);
    const expiringSoonStock = activeBatches
      .filter((b) => b.expiry_status === 'expiring_soon')
      .reduce((sum, b) => sum + b.qty_remaining, 0);
    const sellableStock = Math.max(0, stock - expiredStock);

    const latestActiveIn = activeBatches.reduce<string | null>(
      (latest, b) => (!latest || b.stock_in_date > latest ? b.stock_in_date : latest),
      null,
    );
    const latestAnyIn = mappedBatches.reduce<string | null>(
      (latest, b) => (!latest || b.stock_in_date > latest ? b.stock_in_date : latest),
      null,
    );
    const stockInDate = latestActiveIn ?? latestAnyIn;

    const firstExpiringActive = activeBatches.find((b) => b.expired_date !== null) ?? null;
    const firstNonExpiredExpiring =
      activeBatches.find((b) => b.expired_date !== null && b.expiry_status !== 'expired') ?? null;

    const expiredDate = stock > 0 ? (firstExpiringActive?.expired_date ?? null) : null;
    const nextExpiredDate = stock > 0 ? (firstNonExpiredExpiring?.expired_date ?? null) : null;

    const { status: expiryStatus, days_until_expiry: daysUntilExpiry } =
      stock > 0 && expiredDate
        ? classifyExpiry(expiredDate, today)
        : { status: 'none' as ExpiryStatus, days_until_expiry: null };

    return {
      id: row.id,
      product_id: row.product_id,
      product_name: product?.name ?? `Product #${row.product_id}`,
      product_image: product?.image ?? '',
      product_base_price: product ? Number(product.price) : 0,
      product_discount: product ? Number(product.discount) : 0,
      sku: row.sku ?? null,
      label: row.label,
      combination_key: row.combination_key,
      selected_options: row.selected_options ?? [],
      stock,
      sellable_stock: sellableStock,
      expired_stock: expiredStock,
      expiring_soon_stock: expiringSoonStock,
      stock_in_date: stockInDate,
      expired_date: expiredDate,
      next_expired_date: nextExpiredDate,
      expiry_status: expiryStatus,
      days_until_expiry: daysUntilExpiry,
      batches: [...activeBatches, ...depletedBatches],
      calculated_price: roundMoney(Number(row.calculated_price) || 0),
      total_price: roundMoney(Number(row.total_price) || 0),
      is_custom_price: Boolean(row.is_custom_price),
    };
  }
}
