import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, LessThanOrEqual, type Repository } from 'typeorm';
import {
  type CostInputMode,
  type CustomerTier,
  type StockMovementType,
  roundCost6,
  roundMoney,
  roundMoney4,
} from '../common/numeric.util.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import { InventoryCostLayer } from './inventory-cost-layer.entity.js';
import type {
  CreateProductMaxOptionDto,
  GenerateProductMaxOptionsDto,
  PriceTierEntryDto,
  ProductMaxOptionSelectionInputDto,
  RemoveStockDto,
  StockInDto,
  UpdatePriceTiersDto,
  UpdateProductMaxOptionDto,
  UpdateStockBatchDto,
} from './product-max-option.dto.js';
import {
  ProductMaxOption,
  type ProductMaxOptionSelection,
} from './product-max-option.entity.js';
import { ProductPriceTier } from './product-price-tier.entity.js';
import {
  extractProductUnitMeta,
  type ResolvedPriceTierMap,
  resolveAllPriceTiers,
} from './product-pricing.util.js';
import type { ProductVariant } from './product-variant.entity.js';
import { Product } from './product.entity.js';
import { PurchaseItem } from './purchase-item.entity.js';
import { StockBatch } from './stock-batch.entity.js';
import { StockMovement } from './stock-movement.entity.js';
import {
  TRASH_STOCK_RETENTION_DAYS,
  TrashStock,
  type TrashStockSourceType,
} from './trash-stock.entity.js';
import {
  classifyExpiry,
  type ExpiryStatus,
  getTodayDateString,
  normalizeDateOnly,
  sortBatchesFefo,
} from './stock-expiry.util.js';

export { roundMoney };

export interface StockBatchResponse {
  id: number;
  product_max_option_id: number;
  qty_in: number;
  qty_remaining: number;
  unit_qty_in: number;
  item_qty_in: number;
  free_qty: number;
  cost_input_mode: CostInputMode;
  gross_cost: number;
  extra_fee: number;
  supplier_discount: number;
  total_cost: number;
  cost_per_item: number;
  cost_per_unit: number;
  supplier_name: string | null;
  stock_in_date: string;
  expired_date: string | null;
  note: string | null;
  expiry_status: ExpiryStatus;
  days_until_expiry: number | null;
  created_at: string;
}

export interface StockMovementResponse {
  id: number;
  product_id: number | null;
  product_name: string;
  product_max_option_id: number | null;
  option_label: string;
  cost_layer_id: number | null;
  movement_type: StockMovementType;
  qty_change_base: number;
  balance_after_base: number;
  unit_cost_base: number;
  total_cost: number;
  reference_type: string | null;
  reference_id: number | null;
  reason: string | null;
  created_by_id: number | null;
  created_at: string;
}

export interface PurchaseItemResponse {
  id: number;
  product_id: number;
  product_name: string;
  product_max_option_id: number;
  option_label: string;
  unit_id: number | null;
  unit_name: string | null;
  items_per_unit: number;
  qty_input: number;
  qty_base: number;
  free_qty_base: number;
  cost_input_mode: CostInputMode;
  unit_purchase_price: number;
  gross_cost: number;
  extra_fee: number;
  supplier_discount: number;
  total_cost: number;
  cost_per_base_unit: number;
  supplier_name: string | null;
  purchase_date: string;
  expired_date: string | null;
  note: string | null;
  created_at: string;
}

export interface TrashStockResponse {
  id: number;
  product_id: number;
  product_max_option_id: number;
  stock_batch_id: number | null;
  source_type: TrashStockSourceType;
  product_name: string;
  option_label: string;
  sku: string | null;
  qty_removed: number;
  items_per_unit: number;
  unit_qty_removed: number;
  item_qty_removed: number;
  unit_name: string | null;
  item_unit_name: string | null;
  cost_per_item: number;
  cost_per_unit: number;
  total_cost: number;
  supplier_name: string | null;
  stock_in_date: string | null;
  expired_date: string | null;
  reason: string | null;
  removed_by: string | null;
  deleted_at: string;
  expires_at: string;
  days_remaining: number;
}

export interface ProductMaxOptionResponse {
  id: number;
  product_id: number;
  product_name: string;
  product_image: string;
  product_base_price: number;
  product_discount: number;
  items_per_unit: number;
  unit_name: string | null;
  item_unit_name: string | null;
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
  fifo_cost_per_item: number;
  fifo_cost_per_unit: number;
  latest_cost_per_item: number;
  latest_cost_per_unit: number;
  stock_value: number;
  resolved_prices: ResolvedPriceTierMap;
  calculated_price: number;
  total_price: number;
  is_custom_price: boolean;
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

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TRASH_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class ProductMaxOptionService implements OnModuleInit, OnModuleDestroy {
  private trashCleanupTimer: ReturnType<typeof setInterval> | null = null;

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
    @Optional()
    @InjectRepository(ProductPriceTier)
    private readonly priceTierRepository?: Repository<ProductPriceTier>,
    @Optional()
    @InjectRepository(TrashStock)
    private readonly trashStockRepository?: Repository<TrashStock>,
    @Optional()
    @InjectRepository(PurchaseItem)
    private readonly purchaseItemRepository?: Repository<PurchaseItem>,
    @Optional()
    @InjectRepository(InventoryCostLayer)
    private readonly costLayerRepository?: Repository<InventoryCostLayer>,
    @Optional()
    @InjectRepository(StockMovement)
    private readonly stockMovementRepository?: Repository<StockMovement>,
    @Optional()
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository?: Repository<ProductUnit>,
  ) {}

  onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test' || !this.trashStockRepository) {
      return;
    }
    void this.purgeExpiredTrash().catch(() => {});
    this.trashCleanupTimer = setInterval(() => {
      void this.purgeExpiredTrash().catch(() => {});
    }, TRASH_CLEANUP_INTERVAL_MS);
    this.trashCleanupTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.trashCleanupTimer) {
      clearInterval(this.trashCleanupTimer);
      this.trashCleanupTimer = null;
    }
  }

  async findAll(productId?: number): Promise<ProductMaxOptionResponse[]> {
    const rows = await this.maxOptionRepository.find({
      where: productId !== undefined ? { product_id: productId } : {},
      relations: { product: { unit_type: true }, batches: true, price_tiers: true },
      order: { product_id: 'ASC', id: 'ASC' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findById(id: number): Promise<ProductMaxOptionResponse | null> {
    const row = await this.maxOptionRepository.findOne({
      where: { id },
      relations: { product: { unit_type: true }, batches: true, price_tiers: true },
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
        unit_qty_in: 0,
        item_qty_in: initialStock,
        free_qty: 0,
        cost_input_mode: 'total',
        gross_cost: 0,
        extra_fee: 0,
        supplier_discount: 0,
        total_cost: 0,
        cost_per_item: 0,
        cost_per_unit: 0,
        supplier_name: null,
        stock_in_date: stockInDate,
        expired_date: expiredDate,
        note: 'Initial stock',
      });
      await this.stockBatchRepository.save(batch);
    }

    if (dto.price_tiers && dto.price_tiers.length > 0 && this.priceTierRepository) {
      await this.upsertPriceTiers(saved.id, dto.price_tiers);
    }

    return (await this.findById(saved.id)) ?? this.toResponse(saved, product);
  }

  async updatePriceTiers(
    id: number,
    dto: UpdatePriceTiersDto,
  ): Promise<ProductMaxOptionResponse> {
    const existing = await this.maxOptionRepository.findOne({
      where: { id },
      relations: { product: { unit_type: true }, price_tiers: true },
    });
    if (!existing) {
      throw new NotFoundException(`Product max option #${id} not found.`);
    }

    if (this.priceTierRepository) {
      await this.upsertPriceTiers(id, dto.tiers);
    }

    const walkInEntry = dto.tiers.find((entry) => entry.customer_tier === 'walk_in');
    if (walkInEntry) {
      const { items_per_unit } = extractProductUnitMeta(existing.product);
      if (walkInEntry.item_price !== undefined && walkInEntry.item_price !== null) {
        existing.total_price = roundMoney4(walkInEntry.item_price);
        existing.is_custom_price = true;
        await this.maxOptionRepository.save(existing);
      } else if (
        walkInEntry.box_price !== undefined &&
        walkInEntry.box_price !== null &&
        items_per_unit > 0
      ) {
        existing.total_price = roundMoney4(walkInEntry.box_price / items_per_unit);
        existing.is_custom_price = true;
        await this.maxOptionRepository.save(existing);
      }
    }

    const refreshed = await this.findById(id);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${id} not found.`);
    }
    return refreshed;
  }

  private async upsertPriceTiers(
    maxOptionId: number,
    entries: PriceTierEntryDto[],
  ): Promise<void> {
    if (!this.priceTierRepository) return;
    const existingTiers = await this.priceTierRepository.find({
      where: { product_max_option_id: maxOptionId },
    });
    const byTier = new Map(existingTiers.map((row) => [row.customer_tier, row]));
    const toSave: ProductPriceTier[] = [];

    for (const entry of entries) {
      const current = byTier.get(entry.customer_tier);
      const nextBoxPrice =
        entry.box_price === undefined ? (current?.box_price ?? null) : entry.box_price;
      const nextItemPrice =
        entry.item_price === undefined ? (current?.item_price ?? null) : entry.item_price;

      if (current) {
        current.box_price = nextBoxPrice;
        current.item_price = nextItemPrice;
        toSave.push(current);
      } else {
        toSave.push(
          this.priceTierRepository.create({
            product_max_option_id: maxOptionId,
            customer_tier: entry.customer_tier as CustomerTier,
            box_price: nextBoxPrice,
            item_price: nextItemPrice,
          }),
        );
      }
    }

    if (toSave.length > 0) {
      await this.priceTierRepository.save(toSave);
    }
  }

  async stockIn(
    dto: StockInDto,
    createdById?: number | null,
  ): Promise<{
    updated_count: number;
    max_options: ProductMaxOptionResponse[];
  }> {
    const today = getTodayDateString();
    const rawItems = dto.items.map((item) => {
      const stockInDate = normalizeDateOnly(item.stock_in_date) ?? today;
      const expiredDate = normalizeDateOnly(item.expired_date);
      if (expiredDate && expiredDate < stockInDate) {
        throw new BadRequestException('Expired date cannot be earlier than Stock In date.');
      }
      return {
        ...item,
        stockInDate,
        expiredDate,
      };
    });

    const optionIds = [...new Set(rawItems.map((item) => item.product_max_option_id))];

    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
      productRepo: Repository<Product>,
      purchaseRepo?: Repository<PurchaseItem>,
      layerRepo?: Repository<InventoryCostLayer>,
      movementRepo?: Repository<StockMovement>,
      unitRepo?: Repository<ProductUnit>,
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

      const productIds = [...new Set(rows.map((r) => r.product_id))];
      const loadedProducts = productIds.length
        ? await productRepo.find({
            where: { id: In(productIds) },
            relations: { unit_type: true },
          })
        : [];
      const productById = new Map(loadedProducts.map((p) => [p.id, p]));

      const configuredUnits =
        unitRepo && productIds.length > 0
          ? await unitRepo.find({
              where: { product_id: In(productIds) },
              relations: { unit: true },
            })
          : [];
      const unitsByProductId = new Map<number, ProductUnit[]>();
      for (const u of configuredUnits) {
        const list = unitsByProductId.get(u.product_id) ?? [];
        list.push(u);
        unitsByProductId.set(u.product_id, list);
      }

      for (const item of rawItems) {
        const target = byId.get(item.product_max_option_id)!;
        const product = productById.get(target.product_id) ?? target.product;
        const productUnitMeta = extractProductUnitMeta(product);
        const prodUnits = unitsByProductId.get(target.product_id) ?? [];

        let itemsPerUnit =
          item.items_per_unit && item.items_per_unit >= 1
            ? Math.floor(item.items_per_unit)
            : productUnitMeta.items_per_unit;
        let purchaseUnitName: string | null = productUnitMeta.unit_name;

        if (item.unit_id && prodUnits.length > 0) {
          const matchedUnit = prodUnits.find((u) => u.unit_id === item.unit_id);
          if (!matchedUnit) {
            throw new BadRequestException(
              `Unit #${item.unit_id} is not configured for product "${product?.name ?? target.product_id}".`,
            );
          }
          if (!matchedUnit.is_active) {
            throw new BadRequestException(
              `Unit "${matchedUnit.unit?.name ?? item.unit_id}" is inactive.`,
            );
          }
          itemsPerUnit = Math.max(1, Number(matchedUnit.conversion_to_base) || 1);
          purchaseUnitName = matchedUnit.unit?.name ?? purchaseUnitName;
        }

        const unitQtyIn = Math.max(0, Math.floor(Number(item.unit_qty ?? 0) || 0));
        const itemQtyIn = Math.max(0, Math.floor(Number(item.item_qty ?? 0) || 0));
        const freeQty = Math.max(0, Math.floor(Number(item.free_qty ?? 0) || 0));

        const paidQty =
          unitQtyIn > 0 || itemQtyIn > 0
            ? unitQtyIn * itemsPerUnit + itemQtyIn
            : Math.max(0, Math.floor(Number(item.qty ?? 0) || 0));

        const totalQtyIn = paidQty + freeQty;
        if (totalQtyIn < 1) {
          throw new BadRequestException('Stock-in quantity must be at least 1.');
        }

        const resolvedUnitQty =
          unitQtyIn > 0 || itemQtyIn > 0
            ? unitQtyIn
            : itemsPerUnit > 1
              ? Math.floor(paidQty / itemsPerUnit)
              : 0;
        const resolvedItemQty =
          unitQtyIn > 0 || itemQtyIn > 0
            ? itemQtyIn
            : itemsPerUnit > 1
              ? paidQty % itemsPerUnit
              : paidQty;

        const mode: CostInputMode = item.cost_input_mode ?? 'total';
        const costInput = Math.max(
          0,
          Number(
            item.cost_amount !== undefined
              ? item.cost_amount
              : item.total_cost !== undefined
                ? item.total_cost
                : 0,
          ) || 0,
        );

        let grossCost = 0;
        if (mode === 'per_unit') {
          const paidUnitsEquivalent = itemsPerUnit > 0 ? paidQty / itemsPerUnit : paidQty;
          grossCost = roundMoney4(costInput * paidUnitsEquivalent);
        } else if (mode === 'per_item') {
          grossCost = roundMoney4(costInput * paidQty);
        } else {
          grossCost = roundMoney4(costInput);
        }

        const extraFee = roundMoney4(Math.max(0, Number(item.extra_fee ?? 0) || 0));
        const supplierDiscount = roundMoney4(
          Math.max(0, Number(item.supplier_discount ?? 0) || 0),
        );
        const totalCost = roundMoney4(Math.max(0, grossCost + extraFee - supplierDiscount));
        const costPerItem = totalQtyIn > 0 ? roundCost6(totalCost / totalQtyIn) : 0;
        const costPerUnit = roundMoney4(costPerItem * itemsPerUnit);

        target.stock = Math.max(0, Number(target.stock) || 0) + totalQtyIn;
        const savedBatch = await batchRepo.save(
          batchRepo.create({
            product_max_option_id: target.id,
            qty_in: totalQtyIn,
            qty_remaining: totalQtyIn,
            unit_qty_in: resolvedUnitQty,
            item_qty_in: resolvedItemQty,
            free_qty: freeQty,
            cost_input_mode: mode,
            gross_cost: grossCost,
            extra_fee: extraFee,
            supplier_discount: supplierDiscount,
            total_cost: totalCost,
            cost_per_item: costPerItem,
            cost_per_unit: costPerUnit,
            supplier_name: item.supplier_name ?? null,
            stock_in_date: item.stockInDate,
            expired_date: item.expiredDate,
            note: item.note ?? null,
          }),
        );

        let savedPurchaseId: number | null = null;
        if (purchaseRepo) {
          const savedPurchase = await purchaseRepo.save(
            purchaseRepo.create({
              product_id: target.product_id,
              product_max_option_id: target.id,
              unit_id: item.unit_id ?? null,
              unit_name: purchaseUnitName,
              items_per_unit: itemsPerUnit,
              qty_input: resolvedUnitQty > 0 ? resolvedUnitQty : paidQty,
              qty_base: paidQty,
              free_qty_base: freeQty,
              cost_input_mode: mode,
              unit_purchase_price:
                mode === 'per_unit' || mode === 'per_item'
                  ? roundMoney4(costInput)
                  : roundMoney4(costPerUnit),
              gross_cost: grossCost,
              extra_fee: extraFee,
              supplier_discount: supplierDiscount,
              total_cost: totalCost,
              cost_per_base_unit: costPerItem,
              supplier_name: item.supplier_name ?? null,
              purchase_date: item.stockInDate,
              expired_date: item.expiredDate,
              note: item.note ?? null,
              created_by_id: createdById ?? null,
            }),
          );
          savedPurchaseId = savedPurchase.id;
        }

        let savedLayerId: number | null = null;
        if (layerRepo) {
          const savedLayer = await layerRepo.save(
            layerRepo.create({
              product_max_option_id: target.id,
              purchase_item_id: savedPurchaseId,
              legacy_stock_batch_id: savedBatch.id,
              initial_qty_base: totalQtyIn,
              remaining_qty_base: totalQtyIn,
              unit_cost_base: costPerItem,
              initial_cost: totalCost,
              remaining_cost: totalCost,
              stock_in_date: item.stockInDate,
              expired_date: item.expiredDate,
            }),
          );
          savedLayerId = savedLayer.id;
        }

        if (movementRepo) {
          await movementRepo.save(
            movementRepo.create({
              product_id: target.product_id,
              product_max_option_id: target.id,
              cost_layer_id: savedLayerId,
              movement_type: 'purchase_in',
              qty_change_base: totalQtyIn,
              balance_after_base: target.stock,
              unit_cost_base: costPerItem,
              total_cost: totalCost,
              reference_type: savedPurchaseId ? 'purchase_item' : 'stock_batch',
              reference_id: savedPurchaseId ?? savedBatch.id,
              reason: item.note ?? item.supplier_name ?? 'Stock purchase',
              created_by_id: createdById ?? null,
            }),
          );
        }
      }

      await maxOptionRepo.save([...byId.values()]);
    };

    if (this.dataSource) {
      await this.dataSource.transaction(async (manager) => {
        await runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
          manager.getRepository(Product),
          manager.getRepository(PurchaseItem),
          manager.getRepository(InventoryCostLayer),
          manager.getRepository(StockMovement),
          manager.getRepository(ProductUnit),
        );
      });
    } else if (this.stockBatchRepository) {
      await runWork(
        this.maxOptionRepository,
        this.stockBatchRepository,
        this.productRepository,
        this.purchaseItemRepository,
        this.costLayerRepository,
        this.stockMovementRepository,
        this.productUnitRepository,
      );
    } else {
      throw new BadRequestException('Stock batch repository is not configured.');
    }

    const updatedRows = await this.maxOptionRepository.find({
      where: { id: In(optionIds) },
      relations: { product: { unit_type: true }, batches: true, price_tiers: true },
      order: { product_id: 'ASC', id: 'ASC' },
    });

    return {
      updated_count: rawItems.length,
      max_options: updatedRows.map((row) => this.toResponse(row)),
    };
  }

  async writeOffBatch(
    batchId: number,
    createdById?: number | null,
  ): Promise<ProductMaxOptionResponse> {
    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
      layerRepo?: Repository<InventoryCostLayer>,
      movementRepo?: Repository<StockMovement>,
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

      let layerId: number | null = null;
      if (layerRepo) {
        const layer = await layerRepo.findOne({ where: { legacy_stock_batch_id: batch.id } });
        if (layer) {
          layer.remaining_qty_base = 0;
          layer.remaining_cost = 0;
          await layerRepo.save(layer);
          layerId = layer.id;
        }
      }

      if (movementRepo) {
        const unitCost = Number(batch.cost_per_item) || 0;
        await movementRepo.save(
          movementRepo.create({
            product_id: maxOption.product_id,
            product_max_option_id: maxOption.id,
            cost_layer_id: layerId,
            movement_type: 'write_off',
            qty_change_base: -remaining,
            balance_after_base: maxOption.stock,
            unit_cost_base: unitCost,
            total_cost: roundMoney4(unitCost * remaining),
            reference_type: 'stock_batch',
            reference_id: batch.id,
            reason: 'Expired batch write-off',
            created_by_id: createdById ?? null,
          }),
        );
      }

      return maxOption.id;
    };

    let maxOptionId: number;
    if (this.dataSource) {
      maxOptionId = await this.dataSource.transaction((manager) =>
        runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
          manager.getRepository(InventoryCostLayer),
          manager.getRepository(StockMovement),
        ),
      );
    } else if (this.stockBatchRepository) {
      maxOptionId = await runWork(
        this.maxOptionRepository,
        this.stockBatchRepository,
        this.costLayerRepository,
        this.stockMovementRepository,
      );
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
    createdById?: number | null,
  ): Promise<ProductMaxOptionResponse> {
    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
      productRepo: Repository<Product>,
      layerRepo?: Repository<InventoryCostLayer>,
      movementRepo?: Repository<StockMovement>,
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

      const product = await productRepo.findOne({
        where: { id: maxOption.product_id },
        relations: { unit_type: true },
      });
      const { items_per_unit } = extractProductUnitMeta(product ?? maxOption.product);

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

      const explicitCostEdit =
        dto.gross_cost !== undefined ||
        dto.extra_fee !== undefined ||
        dto.supplier_discount !== undefined ||
        dto.total_cost !== undefined;

      if (
        explicitCostEdit &&
        (Number(batch.qty_remaining) || 0) < (Number(batch.qty_in) || 0)
      ) {
        throw new BadRequestException(
          'Cannot overwrite historical purchase cost after stock from this batch has been sold or removed.',
        );
      }

      let qtyDelta = 0;
      if (dto.qty_remaining !== undefined) {
        const oldRemaining = Math.max(0, Number(batch.qty_remaining) || 0);
        const nextRemaining = Math.max(0, Math.floor(Number(dto.qty_remaining) || 0));
        qtyDelta = nextRemaining - oldRemaining;
        maxOption.stock = Math.max(0, (Number(maxOption.stock) || 0) + qtyDelta);
        batch.qty_remaining = nextRemaining;
        if (nextRemaining > (Number(batch.qty_in) || 0)) {
          batch.qty_in = nextRemaining;
        }
      }

      const costTouched = explicitCostEdit || dto.qty_remaining !== undefined;

      if (dto.gross_cost !== undefined) {
        batch.gross_cost = roundMoney4(dto.gross_cost);
      }
      if (dto.extra_fee !== undefined) {
        batch.extra_fee = roundMoney4(dto.extra_fee);
      }
      if (dto.supplier_discount !== undefined) {
        batch.supplier_discount = roundMoney4(dto.supplier_discount);
      }
      if (dto.total_cost !== undefined) {
        batch.total_cost = roundMoney4(dto.total_cost);
        if (dto.gross_cost === undefined) {
          batch.gross_cost = roundMoney4(
            Math.max(
              0,
              batch.total_cost -
                (Number(batch.extra_fee) || 0) +
                (Number(batch.supplier_discount) || 0),
            ),
          );
        }
      } else if (costTouched) {
        const gross = Number(batch.gross_cost) || 0;
        const fee = Number(batch.extra_fee) || 0;
        const disc = Number(batch.supplier_discount) || 0;
        if (gross > 0 || fee > 0 || disc > 0) {
          batch.total_cost = roundMoney4(Math.max(0, gross + fee - disc));
        }
      }

      if (costTouched) {
        const denom = Math.max(1, Number(batch.qty_in) || 0);
        const totalCost = Number(batch.total_cost) || 0;
        batch.cost_per_item = roundCost6(totalCost / denom);
        batch.cost_per_unit = roundMoney4(batch.cost_per_item * items_per_unit);
      }

      if (dto.supplier_name !== undefined) {
        batch.supplier_name = dto.supplier_name;
      }

      batch.stock_in_date = nextStockInDate;
      batch.expired_date = nextExpiredDate;
      if (dto.note !== undefined) {
        batch.note = dto.note;
      }

      await batchRepo.save(batch);
      await maxOptionRepo.save(maxOption);

      let layerId: number | null = null;
      if (layerRepo) {
        const layer = await layerRepo.findOne({ where: { legacy_stock_batch_id: batch.id } });
        if (layer) {
          layer.remaining_qty_base = Math.max(0, Number(batch.qty_remaining) || 0);
          layer.unit_cost_base = Number(batch.cost_per_item) || 0;
          layer.remaining_cost = roundMoney4(layer.remaining_qty_base * layer.unit_cost_base);
          layer.stock_in_date = nextStockInDate;
          layer.expired_date = nextExpiredDate;
          await layerRepo.save(layer);
          layerId = layer.id;
        }
      }

      if (movementRepo && qtyDelta !== 0) {
        const unitCost = Number(batch.cost_per_item) || 0;
        await movementRepo.save(
          movementRepo.create({
            product_id: maxOption.product_id,
            product_max_option_id: maxOption.id,
            cost_layer_id: layerId,
            movement_type: 'adjustment',
            qty_change_base: qtyDelta,
            balance_after_base: maxOption.stock,
            unit_cost_base: unitCost,
            total_cost: roundMoney4(unitCost * Math.abs(qtyDelta)),
            reference_type: 'stock_batch',
            reference_id: batch.id,
            reason: dto.note ?? 'Batch count adjustment',
            created_by_id: createdById ?? null,
          }),
        );
      }

      return maxOption.id;
    };

    let maxOptionId: number;
    if (this.dataSource) {
      maxOptionId = await this.dataSource.transaction((manager) =>
        runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
          manager.getRepository(Product),
          manager.getRepository(InventoryCostLayer),
          manager.getRepository(StockMovement),
        ),
      );
    } else if (this.stockBatchRepository) {
      maxOptionId = await runWork(
        this.maxOptionRepository,
        this.stockBatchRepository,
        this.productRepository,
        this.costLayerRepository,
        this.stockMovementRepository,
      );
    } else {
      throw new BadRequestException('Stock batch repository is not configured.');
    }

    const refreshed = await this.findById(maxOptionId);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${maxOptionId} not found.`);
    }
    return refreshed;
  }

  async purgeExpiredTrash(now: Date = new Date()): Promise<number> {
    if (!this.trashStockRepository) return 0;
    const result = await this.trashStockRepository.delete({
      expires_at: LessThanOrEqual(now),
    });
    return Number(result.affected ?? 0);
  }

  async findAllTrash(now: Date = new Date()): Promise<TrashStockResponse[]> {
    if (!this.trashStockRepository) return [];
    await this.purgeExpiredTrash(now);
    const rows = await this.trashStockRepository.find({
      order: { deleted_at: 'DESC', id: 'DESC' },
    });
    return rows.map((row) => this.toTrashResponse(row, now));
  }

  async removeStock(
    dto: RemoveStockDto,
    removedBy?: string | null,
    createdById?: number | null,
  ): Promise<{ trash_item: TrashStockResponse; max_option: ProductMaxOptionResponse }> {
    if (!this.trashStockRepository && !this.dataSource) {
      throw new BadRequestException('Trash stock repository is not configured.');
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + TRASH_STOCK_RETENTION_DAYS * MS_PER_DAY);

    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
      productRepo: Repository<Product>,
      trashRepo: Repository<TrashStock>,
      layerRepo?: Repository<InventoryCostLayer>,
      movementRepo?: Repository<StockMovement>,
    ): Promise<{ savedTrash: TrashStock; maxOptionId: number }> => {
      const maxOption = await maxOptionRepo.findOne({
        where: { id: dto.product_max_option_id },
        ...(this.dataSource ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (!maxOption) {
        throw new NotFoundException(
          `Product max option #${dto.product_max_option_id} not found.`,
        );
      }

      const product = await productRepo.findOne({
        where: { id: maxOption.product_id },
        relations: { unit_type: true },
      });
      const unitMeta = extractProductUnitMeta(product ?? maxOption.product);
      const itemsPerUnit =
        dto.items_per_unit && dto.items_per_unit >= 1
          ? Math.floor(dto.items_per_unit)
          : unitMeta.items_per_unit;

      const unitQtyInput = Math.max(0, Math.floor(Number(dto.unit_qty ?? 0) || 0));
      const itemQtyInput = Math.max(0, Math.floor(Number(dto.item_qty ?? 0) || 0));
      const removeQty =
        unitQtyInput > 0 || itemQtyInput > 0
          ? unitQtyInput * itemsPerUnit + itemQtyInput
          : Math.max(0, Math.floor(Number(dto.qty ?? 0) || 0));

      if (removeQty < 1) {
        throw new BadRequestException('Remove quantity must be at least 1.');
      }

      const unitQtyRemoved =
        unitQtyInput > 0 || itemQtyInput > 0
          ? unitQtyInput
          : itemsPerUnit > 1
            ? Math.floor(removeQty / itemsPerUnit)
            : 0;
      const itemQtyRemoved =
        unitQtyInput > 0 || itemQtyInput > 0
          ? itemQtyInput
          : itemsPerUnit > 1
            ? removeQty % itemsPerUnit
            : removeQty;

      let sourceType: TrashStockSourceType = 'batch';
      let stockBatchId: number | null = null;
      let costLayerId: number | null = null;
      let costPerItem = 0;
      let costPerUnit = 0;
      let totalCost = 0;
      let supplierName: string | null = null;
      let stockInDate: string | null = null;
      let expiredDate: string | null = null;

      if (dto.stock_batch_id !== undefined && dto.stock_batch_id !== null) {
        const batch = await batchRepo.findOne({
          where: {
            id: dto.stock_batch_id,
            product_max_option_id: maxOption.id,
          },
        });
        if (!batch) {
          throw new NotFoundException(`Stock batch #${dto.stock_batch_id} not found.`);
        }
        const remaining = Math.max(0, Number(batch.qty_remaining) || 0);
        if (removeQty > remaining) {
          throw new BadRequestException(
            `Cannot remove ${removeQty} item(s); batch only has ${remaining} remaining.`,
          );
        }

        batch.qty_remaining = remaining - removeQty;
        maxOption.stock = Math.max(0, (Number(maxOption.stock) || 0) - removeQty);

        const batchQtyIn = Math.max(1, Number(batch.qty_in) || 1);
        costPerItem =
          Number(batch.cost_per_item) ||
          roundCost6((Number(batch.total_cost) || 0) / batchQtyIn);
        costPerUnit =
          Number(batch.cost_per_unit) || roundMoney4(costPerItem * itemsPerUnit);

        if (layerRepo) {
          const layer = await layerRepo.findOne({
            where: { legacy_stock_batch_id: batch.id },
          });
          if (layer) {
            if (removeQty >= (Number(layer.remaining_qty_base) || 0)) {
              totalCost = roundMoney4(Number(layer.remaining_cost) || costPerItem * removeQty);
              layer.remaining_qty_base = 0;
              layer.remaining_cost = 0;
            } else {
              totalCost = roundMoney4(costPerItem * removeQty);
              layer.remaining_qty_base = Math.max(
                0,
                (Number(layer.remaining_qty_base) || 0) - removeQty,
              );
              layer.remaining_cost = roundMoney4(
                Math.max(0, (Number(layer.remaining_cost) || 0) - totalCost),
              );
            }
            await layerRepo.save(layer);
            costLayerId = layer.id;
          } else {
            totalCost = roundMoney4(costPerItem * removeQty);
          }
        } else {
          totalCost = roundMoney4(costPerItem * removeQty);
        }

        supplierName = batch.supplier_name ?? null;
        stockInDate = normalizeDateOnly(batch.stock_in_date);
        expiredDate = normalizeDateOnly(batch.expired_date);
        stockBatchId = batch.id;
        sourceType = 'batch';

        await batchRepo.save(batch);
        await maxOptionRepo.save(maxOption);
      } else {
        const allBatches = await batchRepo.find({
          where: { product_max_option_id: maxOption.id },
        });
        const batchedTotal = allBatches.reduce(
          (sum, b) => sum + Math.max(0, Number(b.qty_remaining) || 0),
          0,
        );
        const currentStock = Math.max(0, Number(maxOption.stock) || 0);
        const unbatchedQty = Math.max(0, currentStock - batchedTotal);
        if (unbatchedQty === 0) {
          throw new BadRequestException(
            'No opening/unbatched stock available to remove for this combination.',
          );
        }
        if (removeQty > unbatchedQty) {
          throw new BadRequestException(
            `Cannot remove ${removeQty} item(s); opening stock only has ${unbatchedQty} remaining.`,
          );
        }

        sourceType = 'opening';
        maxOption.stock = Math.max(0, currentStock - removeQty);
        await maxOptionRepo.save(maxOption);
      }

      const trashEntity = trashRepo.create({
        product_id: maxOption.product_id,
        product_max_option_id: maxOption.id,
        stock_batch_id: stockBatchId,
        source_type: sourceType,
        product_name: product?.name ?? `Product #${maxOption.product_id}`,
        option_label: maxOption.label,
        sku: maxOption.sku ?? null,
        qty_removed: removeQty,
        items_per_unit: itemsPerUnit,
        unit_qty_removed: unitQtyRemoved,
        item_qty_removed: itemQtyRemoved,
        unit_name: unitMeta.unit_name,
        item_unit_name: unitMeta.item_unit_name,
        cost_per_item: roundCost6(costPerItem),
        cost_per_unit: roundMoney4(costPerUnit),
        total_cost: roundMoney4(totalCost),
        supplier_name: supplierName,
        stock_in_date: stockInDate,
        expired_date: expiredDate,
        reason: dto.reason ?? null,
        removed_by: removedBy ?? null,
        deleted_at: now,
        expires_at: expiresAt,
      });

      const savedTrash = await trashRepo.save(trashEntity);

      if (movementRepo) {
        await movementRepo.save(
          movementRepo.create({
            product_id: maxOption.product_id,
            product_max_option_id: maxOption.id,
            cost_layer_id: costLayerId,
            movement_type: 'trash_out',
            qty_change_base: -removeQty,
            balance_after_base: maxOption.stock,
            unit_cost_base: roundCost6(costPerItem),
            total_cost: roundMoney4(totalCost),
            reference_type: 'trash_stock',
            reference_id: savedTrash.id,
            reason: dto.reason ?? 'Moved stock to trash',
            created_by_id: createdById ?? null,
          }),
        );
      }

      return { savedTrash, maxOptionId: maxOption.id };
    };

    let outcome: { savedTrash: TrashStock; maxOptionId: number };
    if (this.dataSource) {
      outcome = await this.dataSource.transaction((manager) =>
        runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
          manager.getRepository(Product),
          manager.getRepository(TrashStock),
          manager.getRepository(InventoryCostLayer),
          manager.getRepository(StockMovement),
        ),
      );
    } else if (this.stockBatchRepository && this.trashStockRepository) {
      outcome = await runWork(
        this.maxOptionRepository,
        this.stockBatchRepository,
        this.productRepository,
        this.trashStockRepository,
        this.costLayerRepository,
        this.stockMovementRepository,
      );
    } else {
      throw new BadRequestException('Stock repositories are not configured.');
    }

    const refreshed = await this.findById(outcome.maxOptionId);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${outcome.maxOptionId} not found.`);
    }

    return {
      trash_item: this.toTrashResponse(outcome.savedTrash, now),
      max_option: refreshed,
    };
  }

  async restoreTrashItem(
    trashId: number,
    createdById?: number | null,
  ): Promise<{ restored_qty: number; max_option: ProductMaxOptionResponse }> {
    if (!this.trashStockRepository) {
      throw new BadRequestException('Trash stock repository is not configured.');
    }
    await this.purgeExpiredTrash();

    const runWork = async (
      maxOptionRepo: Repository<ProductMaxOption>,
      batchRepo: Repository<StockBatch>,
      trashRepo: Repository<TrashStock>,
      layerRepo?: Repository<InventoryCostLayer>,
      movementRepo?: Repository<StockMovement>,
    ): Promise<{ restoredQty: number; maxOptionId: number }> => {
      const trashItem = await trashRepo.findOne({ where: { id: trashId } });
      if (!trashItem) {
        throw new NotFoundException(`Trash stock item #${trashId} not found or already expired.`);
      }

      const maxOption = await maxOptionRepo.findOne({
        where: { id: trashItem.product_max_option_id },
        ...(this.dataSource ? { lock: { mode: 'pessimistic_write' as const } } : {}),
      });
      if (!maxOption) {
        throw new BadRequestException(
          `Cannot restore stock because product combination "${trashItem.option_label}" no longer exists.`,
        );
      }

      const restoreQty = Math.max(0, Number(trashItem.qty_removed) || 0);
      maxOption.stock = Math.max(0, Number(maxOption.stock) || 0) + restoreQty;
      await maxOptionRepo.save(maxOption);

      let restoredLayerId: number | null = null;
      if (trashItem.source_type === 'batch') {
        const existingBatch =
          trashItem.stock_batch_id !== null
            ? await batchRepo.findOne({
                where: {
                  id: trashItem.stock_batch_id,
                  product_max_option_id: maxOption.id,
                },
              })
            : null;

        if (existingBatch) {
          existingBatch.qty_remaining =
            Math.max(0, Number(existingBatch.qty_remaining) || 0) + restoreQty;
          if (existingBatch.qty_remaining > (Number(existingBatch.qty_in) || 0)) {
            existingBatch.qty_in = existingBatch.qty_remaining;
          }
          await batchRepo.save(existingBatch);

          if (layerRepo) {
            const layer = await layerRepo.findOne({
              where: { legacy_stock_batch_id: existingBatch.id },
            });
            if (layer) {
              layer.remaining_qty_base =
                (Number(layer.remaining_qty_base) || 0) + restoreQty;
              layer.remaining_cost = roundMoney4(
                (Number(layer.remaining_cost) || 0) +
                  (Number(trashItem.total_cost) || 0),
              );
              await layerRepo.save(layer);
              restoredLayerId = layer.id;
            }
          }
        } else {
          const recreatedBatch = batchRepo.create({
            product_max_option_id: maxOption.id,
            qty_in: restoreQty,
            qty_remaining: restoreQty,
            unit_qty_in: trashItem.unit_qty_removed,
            item_qty_in: trashItem.item_qty_removed,
            free_qty: 0,
            cost_input_mode: 'total',
            gross_cost: trashItem.total_cost,
            extra_fee: 0,
            supplier_discount: 0,
            total_cost: trashItem.total_cost,
            cost_per_item: trashItem.cost_per_item,
            cost_per_unit: trashItem.cost_per_unit,
            supplier_name: trashItem.supplier_name,
            stock_in_date: trashItem.stock_in_date ?? getTodayDateString(),
            expired_date: trashItem.expired_date,
            note: trashItem.reason ? `Restored (${trashItem.reason})` : 'Restored from trash',
          });
          const savedRecreated = await batchRepo.save(recreatedBatch);

          if (layerRepo) {
            const recreatedLayer = await layerRepo.save(
              layerRepo.create({
                product_max_option_id: maxOption.id,
                purchase_item_id: null,
                legacy_stock_batch_id: savedRecreated.id,
                initial_qty_base: restoreQty,
                remaining_qty_base: restoreQty,
                unit_cost_base: Number(trashItem.cost_per_item) || 0,
                initial_cost: Number(trashItem.total_cost) || 0,
                remaining_cost: Number(trashItem.total_cost) || 0,
                stock_in_date: trashItem.stock_in_date ?? getTodayDateString(),
                expired_date: trashItem.expired_date,
              }),
            );
            restoredLayerId = recreatedLayer.id;
          }
        }
      }

      await trashRepo.remove(trashItem);

      if (movementRepo) {
        await movementRepo.save(
          movementRepo.create({
            product_id: maxOption.product_id,
            product_max_option_id: maxOption.id,
            cost_layer_id: restoredLayerId,
            movement_type: 'trash_restore_in',
            qty_change_base: restoreQty,
            balance_after_base: maxOption.stock,
            unit_cost_base: Number(trashItem.cost_per_item) || 0,
            total_cost: Number(trashItem.total_cost) || 0,
            reference_type: 'trash_stock',
            reference_id: trashId,
            reason: trashItem.reason ?? 'Restored stock from trash',
            created_by_id: createdById ?? null,
          }),
        );
      }

      return { restoredQty: restoreQty, maxOptionId: maxOption.id };
    };

    let outcome: { restoredQty: number; maxOptionId: number };
    if (this.dataSource) {
      outcome = await this.dataSource.transaction((manager) =>
        runWork(
          manager.getRepository(ProductMaxOption),
          manager.getRepository(StockBatch),
          manager.getRepository(TrashStock),
          manager.getRepository(InventoryCostLayer),
          manager.getRepository(StockMovement),
        ),
      );
    } else if (this.stockBatchRepository) {
      outcome = await runWork(
        this.maxOptionRepository,
        this.stockBatchRepository,
        this.trashStockRepository,
        this.costLayerRepository,
        this.stockMovementRepository,
      );
    } else {
      throw new BadRequestException('Stock repositories are not configured.');
    }

    const refreshed = await this.findById(outcome.maxOptionId);
    if (!refreshed) {
      throw new NotFoundException(`Product max option #${outcome.maxOptionId} not found.`);
    }
    return {
      restored_qty: outcome.restoredQty,
      max_option: refreshed,
    };
  }

  async deleteTrashItem(trashId: number): Promise<{ success: true }> {
    if (!this.trashStockRepository) {
      throw new BadRequestException('Trash stock repository is not configured.');
    }
    const existing = await this.trashStockRepository.findOne({ where: { id: trashId } });
    if (!existing) {
      throw new NotFoundException(`Trash stock item #${trashId} not found.`);
    }
    await this.trashStockRepository.remove(existing);
    return { success: true };
  }

  async emptyTrash(): Promise<{ deleted_count: number }> {
    if (!this.trashStockRepository) {
      return { deleted_count: 0 };
    }
    const result = await this.trashStockRepository.delete({});
    return { deleted_count: Number(result.affected ?? 0) };
  }

  async findStockMovements(
    optionId?: number,
    limit = 200,
  ): Promise<StockMovementResponse[]> {
    if (!this.stockMovementRepository) return [];
    const rows = await this.stockMovementRepository.find({
      where: optionId ? { product_max_option_id: optionId } : {},
      relations: { product: true, product_max_option: true },
      order: { id: 'DESC' },
      take: Math.min(500, Math.max(1, limit)),
    });
    return rows.map((row) => ({
      id: row.id,
      product_id: row.product_id ?? null,
      product_name: row.product?.name ?? (row.product_id ? `Product #${row.product_id}` : '—'),
      product_max_option_id: row.product_max_option_id ?? null,
      option_label: row.product_max_option?.label ?? '—',
      cost_layer_id: row.cost_layer_id ?? null,
      movement_type: row.movement_type,
      qty_change_base: Number(row.qty_change_base) || 0,
      balance_after_base: Number(row.balance_after_base) || 0,
      unit_cost_base: roundCost6(Number(row.unit_cost_base) || 0),
      total_cost: roundMoney4(Number(row.total_cost) || 0),
      reference_type: row.reference_type ?? null,
      reference_id: row.reference_id ?? null,
      reason: row.reason ?? null,
      created_by_id: row.created_by_id ?? null,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at ?? new Date().toISOString()),
    }));
  }

  async findPurchaseHistory(
    optionId?: number,
    limit = 200,
  ): Promise<PurchaseItemResponse[]> {
    if (!this.purchaseItemRepository) return [];
    const rows = await this.purchaseItemRepository.find({
      where: optionId ? { product_max_option_id: optionId } : {},
      relations: { product: true, product_max_option: true },
      order: { purchase_date: 'DESC', id: 'DESC' },
      take: Math.min(500, Math.max(1, limit)),
    });
    return rows.map((row) => ({
      id: row.id,
      product_id: row.product_id,
      product_name: row.product?.name ?? `Product #${row.product_id}`,
      product_max_option_id: row.product_max_option_id,
      option_label: row.product_max_option?.label ?? 'Default',
      unit_id: row.unit_id ?? null,
      unit_name: row.unit_name ?? null,
      items_per_unit: Math.max(1, Number(row.items_per_unit) || 1),
      qty_input: Math.max(0, Number(row.qty_input) || 0),
      qty_base: Math.max(0, Number(row.qty_base) || 0),
      free_qty_base: Math.max(0, Number(row.free_qty_base) || 0),
      cost_input_mode: row.cost_input_mode,
      unit_purchase_price: roundMoney4(Number(row.unit_purchase_price) || 0),
      gross_cost: roundMoney4(Number(row.gross_cost) || 0),
      extra_fee: roundMoney4(Number(row.extra_fee) || 0),
      supplier_discount: roundMoney4(Number(row.supplier_discount) || 0),
      total_cost: roundMoney4(Number(row.total_cost) || 0),
      cost_per_base_unit: roundCost6(Number(row.cost_per_base_unit) || 0),
      supplier_name: row.supplier_name ?? null,
      purchase_date: row.purchase_date,
      expired_date: row.expired_date ?? null,
      note: row.note ?? null,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at ?? new Date().toISOString()),
    }));
  }

  private toTrashResponse(row: TrashStock, now: Date = new Date()): TrashStockResponse {
    const deletedAt =
      row.deleted_at instanceof Date ? row.deleted_at : new Date(row.deleted_at ?? now);
    const expiresAt =
      row.expires_at instanceof Date
        ? row.expires_at
        : new Date(
            row.expires_at ?? deletedAt.getTime() + TRASH_STOCK_RETENTION_DAYS * MS_PER_DAY,
          );
    const msLeft = expiresAt.getTime() - now.getTime();
    const daysRemaining = msLeft <= 0 ? 0 : Math.ceil(msLeft / MS_PER_DAY);

    return {
      id: row.id,
      product_id: row.product_id,
      product_max_option_id: row.product_max_option_id,
      stock_batch_id: row.stock_batch_id ?? null,
      source_type: row.source_type,
      product_name: row.product_name,
      option_label: row.option_label,
      sku: row.sku ?? null,
      qty_removed: Math.max(0, Number(row.qty_removed) || 0),
      items_per_unit: Math.max(1, Number(row.items_per_unit) || 1),
      unit_qty_removed: Math.max(0, Number(row.unit_qty_removed) || 0),
      item_qty_removed: Math.max(0, Number(row.item_qty_removed) || 0),
      unit_name: row.unit_name ?? null,
      item_unit_name: row.item_unit_name ?? null,
      cost_per_item: roundCost6(Number(row.cost_per_item) || 0),
      cost_per_unit: roundMoney4(Number(row.cost_per_unit) || 0),
      total_cost: roundMoney4(Number(row.total_cost) || 0),
      supplier_name: row.supplier_name ?? null,
      stock_in_date: normalizeDateOnly(row.stock_in_date),
      expired_date: normalizeDateOnly(row.expired_date),
      reason: row.reason ?? null,
      removed_by: row.removed_by ?? null,
      deleted_at: deletedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      days_remaining: daysRemaining,
    };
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
      relations: { product: { variants: true, unit_type: true } },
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

    if (dto.price_tiers && dto.price_tiers.length > 0 && this.priceTierRepository) {
      await this.upsertPriceTiers(id, dto.price_tiers);
    }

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
      relations: { variants: true, unit_type: true },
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
    const unitMeta = extractProductUnitMeta(product);

    const mappedBatches: StockBatchResponse[] = (row.batches ?? []).map((batch) => {
      const stockInDate = normalizeDateOnly(batch.stock_in_date) ?? today;
      const expiredDate = normalizeDateOnly(batch.expired_date);
      const { status, days_until_expiry } = classifyExpiry(expiredDate, today);
      const qtyIn = Math.max(0, Number(batch.qty_in) || 0);
      const totalCost = roundMoney4(Number(batch.total_cost) || 0);
      const costPerItem =
        Number(batch.cost_per_item) || (qtyIn > 0 ? roundCost6(totalCost / qtyIn) : 0);
      const costPerUnit =
        Number(batch.cost_per_unit) || roundMoney4(costPerItem * unitMeta.items_per_unit);

      return {
        id: batch.id,
        product_max_option_id: batch.product_max_option_id,
        qty_in: qtyIn,
        qty_remaining: Math.max(0, Number(batch.qty_remaining) || 0),
        unit_qty_in: Math.max(0, Number(batch.unit_qty_in) || 0),
        item_qty_in: Math.max(0, Number(batch.item_qty_in) || 0),
        free_qty: Math.max(0, Number(batch.free_qty) || 0),
        cost_input_mode: (batch.cost_input_mode as CostInputMode) || 'total',
        gross_cost: roundMoney4(Number(batch.gross_cost) || 0),
        extra_fee: roundMoney4(Number(batch.extra_fee) || 0),
        supplier_discount: roundMoney4(Number(batch.supplier_discount) || 0),
        total_cost: totalCost,
        cost_per_item: roundCost6(costPerItem),
        cost_per_unit: roundMoney4(costPerUnit),
        supplier_name: batch.supplier_name ?? null,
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

    // FIFO / FEFO valuation & cost metrics
    const sellableActiveBatches = activeBatches.filter((b) => b.expiry_status !== 'expired');
    const stockValue = roundMoney(
      sellableActiveBatches.reduce(
        (sum, b) => sum + b.qty_remaining * b.cost_per_item,
        0,
      ),
    );
    const sellableBatchUnits = sellableActiveBatches.reduce(
      (sum, b) => sum + b.qty_remaining,
      0,
    );

    const sortedByRecency = [...mappedBatches].sort(
      (a, b) => b.stock_in_date.localeCompare(a.stock_in_date) || b.id - a.id,
    );
    const latestPricedBatch =
      sortedByRecency.find((b) => b.cost_per_item > 0 || b.total_cost > 0) ??
      sortedByRecency[0] ??
      null;

    const fifoCostPerItem =
      sellableBatchUnits > 0
        ? roundCost6(stockValue / sellableBatchUnits)
        : (latestPricedBatch?.cost_per_item ?? 0);
    const fifoCostPerUnit = roundMoney4(fifoCostPerItem * unitMeta.items_per_unit);
    const latestCostPerItem = latestPricedBatch?.cost_per_item ?? 0;
    const latestCostPerUnit = latestPricedBatch?.cost_per_unit ?? 0;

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

    const resolvedPrices = resolveAllPriceTiers(
      Number(row.total_price) || 0,
      unitMeta.items_per_unit,
      row.price_tiers ?? [],
    );

    return {
      id: row.id,
      product_id: row.product_id,
      product_name: product?.name ?? `Product #${row.product_id}`,
      product_image: product?.image ?? '',
      product_base_price: product ? Number(product.price) : 0,
      product_discount: product ? Number(product.discount) : 0,
      items_per_unit: unitMeta.items_per_unit,
      unit_name: unitMeta.unit_name,
      item_unit_name: unitMeta.item_unit_name,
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
      fifo_cost_per_item: fifoCostPerItem,
      fifo_cost_per_unit: fifoCostPerUnit,
      latest_cost_per_item: latestCostPerItem,
      latest_cost_per_unit: latestCostPerUnit,
      stock_value: stockValue,
      resolved_prices: resolvedPrices,
      calculated_price: roundMoney(Number(row.calculated_price) || 0),
      total_price: roundMoney(Number(row.total_price) || 0),
      is_custom_price: Boolean(row.is_custom_price),
    };
  }
}
