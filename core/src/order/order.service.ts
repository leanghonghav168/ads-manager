import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import {
  CUSTOMER_TIERS,
  type CustomerTier,
  type PriceSource,
  roundCost6,
  roundMoney,
  roundMoney4,
} from '../common/numeric.util.js';
import { Customer } from '../customer/customer.entity.js';
import { CustomerProductPrice } from '../pricing/customer-product-price.entity.js';
import { PriceAuditLog } from '../pricing/price-audit-log.entity.js';
import { PriceListItem } from '../pricing/price-list-item.entity.js';
import { PriceList } from '../pricing/price-list.entity.js';
import {
  legacyTierToDefaultCode,
  priceListGroupToLegacyTier,
} from '../pricing/pricing.service.js';
import { InventoryCostLayer } from '../product/inventory-cost-layer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductPriceTier } from '../product/product-price-tier.entity.js';
import {
  extractProductUnitMeta,
  resolveAllPriceTiers,
} from '../product/product-pricing.util.js';
import { Product } from '../product/product.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import {
  classifyExpiry,
  getTodayDateString,
  normalizeDateOnly,
  sortBatchesFefo,
} from '../product/stock-expiry.util.js';
import { StockMovement } from '../product/stock-movement.entity.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import type { CreateOrderDto } from './order.dto.js';
import { OrderItem, type OrderItemBatchAllocation } from './order-item.entity.js';
import { Order } from './order.entity.js';

export interface OrderItemResponse {
  id: number;
  order_id: number;
  product_id: number | null;
  product_max_option_id: number | null;
  product_name: string;
  product_image: string;
  option_label: string;
  sku: string | null;
  unit_price: number;
  box_price: number;
  item_price: number;
  price_tier: CustomerTier;
  price_list_id: number | null;
  unit_id: number | null;
  price_source: PriceSource;
  list_unit_price: number;
  override_reason: string | null;
  price_authorized_by_id: number | null;
  is_negative_stock_authorized: boolean;
  unit_name: string | null;
  item_unit_name: string | null;
  items_per_unit: number;
  unit_qty: number;
  item_qty: number;
  qty: number;
  line_total: number;
  allocated_discount: number;
  cost_per_item: number;
  cost_total: number;
  profit: number;
  is_below_cost: boolean;
}

export interface OrderResponse {
  id: number;
  order_number: string;
  customer_id: number | null;
  customer_name: string;
  customer_tier: CustomerTier;
  price_list_id: number | null;
  authorized_by_id: number | null;
  payment_method: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  total_cost: number;
  profit: number;
  has_below_cost: boolean;
  note: string | null;
  created_by_id: number | null;
  created_at: string;
  items: OrderItemResponse[];
}

export interface ProfitReportResponse {
  summary: {
    orders_count: number;
    units_sold: number;
    gross_revenue: number;
    discounts: number;
    net_revenue: number;
    total_cost: number;
    gross_profit: number;
    margin_percent: number;
    markup_percent: number;
    below_cost_orders_count: number;
  };
  inventory: {
    total_sellable_items: number;
    total_expired_items: number;
    total_stock_value: number;
    potential_walk_in_revenue: number;
    active_batches_count: number;
  };
  by_day: Array<{
    date: string;
    orders_count: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  by_product: Array<{
    product_id: number | null;
    product_name: string;
    option_label: string;
    units_sold: number;
    revenue: number;
    cost: number;
    profit: number;
    margin_percent: number;
  }>;
  by_tier: Array<{
    tier: CustomerTier;
    orders_count: number;
    revenue: number;
    cost: number;
    profit: number;
    margin_percent: number;
  }>;
  by_customer: Array<{
    customer_id: number | null;
    customer_name: string;
    customer_tier: CustomerTier;
    orders_count: number;
    units_sold: number;
    revenue: number;
    cost: number;
    profit: number;
    margin_percent: number;
  }>;
  low_margin_alerts: Array<{
    max_option_id: number;
    product_id: number;
    product_name: string;
    option_label: string;
    customer_tier: CustomerTier;
    box_price: number;
    item_price: number;
    fifo_cost_per_unit: number;
    fifo_cost_per_item: number;
    margin_percent: number;
    is_below_cost: boolean;
  }>;
}

@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Optional()
    @InjectRepository(ProductMaxOption)
    private readonly maxOptionRepository?: Repository<ProductMaxOption>,
  ) {}

  async findAll(): Promise<OrderResponse[]> {
    const orders = await this.orderRepository.find({
      relations: { items: true },
      order: { id: 'DESC' },
    });
    return orders.map((order) => this.toResponse(order));
  }

  async findById(id: number): Promise<OrderResponse | null> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: { items: true },
    });
    return order ? this.toResponse(order) : null;
  }

  private isAuthorizedRole(role?: string | null): boolean {
    if (!role) return false;
    return role === 'developer' || role === 'admin';
  }

  private isEffectiveOnDate(
    row: { is_active?: boolean; effective_from?: string | null; effective_to?: string | null },
    dateStr: string,
  ): boolean {
    if (row.is_active === false) return false;
    if (row.effective_from && row.effective_from.slice(0, 10) > dateStr) return false;
    if (row.effective_to && row.effective_to.slice(0, 10) < dateStr) return false;
    return true;
  }

  async create(
    dto: CreateOrderDto,
    createdById?: number | null,
    actorRole: string = 'admin',
  ): Promise<OrderResponse> {
    const optionIds = [...new Set(dto.items.map((item) => item.product_max_option_id))];
    const today = getTodayDateString();
    const canAuthorizePrivileged = this.isAuthorizedRole(actorRole);

    const savedOrder = await this.dataSource.transaction(async (manager) => {
      let resolvedCustomerId: number | null = dto.customer_id ?? null;
      let resolvedCustomerName = dto.customer_name || 'Walk-in Customer';
      let resolvedCustomerTier: CustomerTier = dto.customer_tier ?? 'walk_in';
      let activeCustomer: Customer | null = null;

      if (resolvedCustomerId !== null) {
        const customer = await manager.findOne(Customer, {
          where: { id: resolvedCustomerId },
        });
        if (!customer) {
          throw new NotFoundException(`Customer #${resolvedCustomerId} not found.`);
        }
        activeCustomer = customer;
        resolvedCustomerName =
          dto.customer_name && dto.customer_name !== 'Walk-in Customer'
            ? dto.customer_name
            : customer.name;
        resolvedCustomerTier = dto.customer_tier ?? customer.tier ?? 'walk_in';
      }

      const allPriceLists = await manager.find(PriceList, {}).catch(() => [] as PriceList[]);
      const priceListById = new Map(allPriceLists.map((pl) => [pl.id, pl]));
      const priceListByCode = new Map(allPriceLists.map((pl) => [pl.code.toUpperCase(), pl]));

      let effectivePriceList: PriceList | null = null;
      if (dto.price_list_id) {
        effectivePriceList = priceListById.get(dto.price_list_id) ?? null;
        if (effectivePriceList && !dto.customer_tier) {
          resolvedCustomerTier = priceListGroupToLegacyTier(effectivePriceList.customer_group);
        }
      } else if (activeCustomer?.price_list_id && !dto.customer_tier) {
        effectivePriceList = priceListById.get(activeCustomer.price_list_id) ?? null;
      }
      if (!effectivePriceList) {
        const targetCode = legacyTierToDefaultCode(resolvedCustomerTier);
        effectivePriceList =
          priceListByCode.get(targetCode) ??
          allPriceLists.find((pl) => pl.is_default && pl.is_active) ??
          null;
      }

      const maxOptions = await manager.find(ProductMaxOption, {
        where: { id: In(optionIds) },
        lock: { mode: 'pessimistic_write' },
      });

      const maxOptionById = new Map(maxOptions.map((opt) => [opt.id, opt]));
      for (const optionId of optionIds) {
        if (!maxOptionById.has(optionId)) {
          throw new NotFoundException(`Product max option #${optionId} not found.`);
        }
      }

      const productIds = [...new Set(maxOptions.map((opt) => opt.product_id))];
      const products =
        productIds.length > 0
          ? await manager.find(Product, {
              where: { id: In(productIds) },
              relations: { unit_type: true },
            })
          : [];
      const productById = new Map(products.map((prod) => [prod.id, prod]));

      const allPriceTiers =
        optionIds.length > 0
          ? await manager
              .find(ProductPriceTier, {
                where: { product_max_option_id: In(optionIds) },
              })
              .catch(() => [] as ProductPriceTier[])
          : [];
      const tiersByOptionId = new Map<number, ProductPriceTier[]>();
      for (const tierRow of allPriceTiers) {
        const list = tiersByOptionId.get(tierRow.product_max_option_id) ?? [];
        list.push(tierRow);
        tiersByOptionId.set(tierRow.product_max_option_id, list);
      }

      const allProductUnits =
        productIds.length > 0
          ? await manager
              .find(ProductUnit, {
                where: { product_id: In(productIds) },
                relations: { unit: true },
              })
              .catch(() => [] as ProductUnit[])
          : [];
      const unitsByProductId = new Map<number, ProductUnit[]>();
      for (const pu of allProductUnits) {
        const list = unitsByProductId.get(pu.product_id) ?? [];
        list.push(pu);
        unitsByProductId.set(pu.product_id, list);
      }

      const customerPrices =
        activeCustomer && optionIds.length > 0
          ? await manager
              .find(CustomerProductPrice, {
                where: {
                  customer_id: activeCustomer.id,
                  product_max_option_id: In(optionIds),
                  is_active: true,
                },
                order: { effective_from: 'DESC', id: 'DESC' },
              })
              .catch(() => [] as CustomerProductPrice[])
          : [];

      const priceListItems =
        effectivePriceList && optionIds.length > 0
          ? await manager
              .find(PriceListItem, {
                where: {
                  price_list_id: effectivePriceList.id,
                  product_max_option_id: In(optionIds),
                  is_active: true,
                },
                order: { effective_from: 'DESC', id: 'DESC' },
              })
              .catch(() => [] as PriceListItem[])
          : [];

      interface PreparedLine {
        optionId: number;
        unitId: number | null;
        lineUnitName: string | null;
        conversionToBase: number;
        qtyInputInUnit: number;
        unitQty: number;
        itemQty: number;
        totalBaseQty: number;
        hasExplicitSplit: boolean;
        manualUnitPrice: number | null;
        overrideReason: string | null;
      }

      const preparedLines: PreparedLine[] = [];
      const totalRequestedByOptionId = new Map<number, number>();

      for (const item of dto.items) {
        const maxOption = maxOptionById.get(item.product_max_option_id)!;
        const product = productById.get(maxOption.product_id);
        if (!product) {
          throw new NotFoundException(`Product #${maxOption.product_id} not found.`);
        }
        if (!product.on_sell) {
          throw new BadRequestException(
            `Product "${product.name}" is currently not available for sale.`,
          );
        }

        const unitMeta = extractProductUnitMeta(product);
        const itemsPerUnit = unitMeta.items_per_unit;
        const configuredUnits = unitsByProductId.get(product.id) ?? [];

        let lineUnitId: number | null = item.unit_id ?? null;
        let lineUnitName: string | null = unitMeta.unit_name;
        let conversionToBase = 1;

        if (lineUnitId !== null && configuredUnits.length > 0) {
          const matchedUnit = configuredUnits.find((u) => u.unit_id === lineUnitId);
          if (!matchedUnit) {
            throw new BadRequestException(
              `Unit #${lineUnitId} is not configured for product "${product.name}".`,
            );
          }
          if (!matchedUnit.is_active) {
            throw new BadRequestException(
              `Unit "${matchedUnit.unit?.name ?? lineUnitId}" is inactive for product "${product.name}".`,
            );
          }
          conversionToBase = Math.max(1, Number(matchedUnit.conversion_to_base) || 1);
          lineUnitName = matchedUnit.unit?.name ?? lineUnitName;
        } else if (lineUnitId !== null && product.unit_type) {
          if (product.unit_type.unit_name_id === lineUnitId) {
            conversionToBase = itemsPerUnit;
            lineUnitName = product.unit_type.name;
          } else if (product.unit_type.item_unit_id === lineUnitId) {
            conversionToBase = 1;
            lineUnitName = product.unit_type.item_name ?? unitMeta.item_unit_name;
          }
        }

        const unitQtyInput = Math.max(0, Math.floor(Number(item.unit_qty ?? 0) || 0));
        const itemQtyInput = Math.max(0, Math.floor(Number(item.item_qty ?? 0) || 0));
        const hasSplit = lineUnitId === null && (unitQtyInput > 0 || itemQtyInput > 0);

        let qtyInputInUnit = Math.max(0, Math.floor(Number(item.qty ?? 0) || 0));
        let totalBaseQty = 0;

        if (lineUnitId !== null) {
          if (qtyInputInUnit <= 0) {
            qtyInputInUnit = unitQtyInput > 0 ? unitQtyInput : itemQtyInput;
          }
          totalBaseQty = qtyInputInUnit * conversionToBase;
        } else if (hasSplit) {
          totalBaseQty = unitQtyInput * itemsPerUnit + itemQtyInput;
          qtyInputInUnit = totalBaseQty;
        } else {
          totalBaseQty = qtyInputInUnit;
        }

        if (totalBaseQty < 1) {
          throw new BadRequestException('Order item quantity must be at least 1.');
        }

        const manualPrice =
          item.manual_unit_price !== undefined && item.manual_unit_price !== null
            ? roundMoney4(Number(item.manual_unit_price))
            : null;
        if (manualPrice !== null && !canAuthorizePrivileged) {
          throw new ForbiddenException(
            'Only authorized users (admin/developer) can override selling prices during sales.',
          );
        }

        const resolvedUnitQty =
          lineUnitId !== null
            ? conversionToBase > 1
              ? Math.floor(totalBaseQty / conversionToBase)
              : 0
            : hasSplit
              ? unitQtyInput
              : itemsPerUnit > 1
                ? Math.floor(totalBaseQty / itemsPerUnit)
                : 0;
        const resolvedItemQty =
          lineUnitId !== null
            ? conversionToBase > 1
              ? totalBaseQty % conversionToBase
              : totalBaseQty
            : hasSplit
              ? itemQtyInput
              : itemsPerUnit > 1
                ? totalBaseQty % itemsPerUnit
                : totalBaseQty;

        preparedLines.push({
          optionId: item.product_max_option_id,
          unitId: lineUnitId,
          lineUnitName,
          conversionToBase,
          qtyInputInUnit,
          unitQty: resolvedUnitQty,
          itemQty: resolvedItemQty,
          totalBaseQty,
          hasExplicitSplit: hasSplit,
          manualUnitPrice: manualPrice,
          overrideReason: item.override_reason ?? null,
        });

        totalRequestedByOptionId.set(
          item.product_max_option_id,
          (totalRequestedByOptionId.get(item.product_max_option_id) ?? 0) + totalBaseQty,
        );
      }

      const allBatches =
        optionIds.length > 0
          ? await manager.find(StockBatch, {
              where: { product_max_option_id: In(optionIds) },
              lock: { mode: 'pessimistic_write' },
            })
          : [];
      const batchesByOptionId = new Map<number, StockBatch[]>();
      for (const batch of allBatches) {
        if ((Number(batch.qty_remaining) || 0) <= 0) continue;
        const list = batchesByOptionId.get(batch.product_max_option_id) ?? [];
        list.push(batch);
        batchesByOptionId.set(batch.product_max_option_id, list);
      }

      const allCostLayers =
        optionIds.length > 0
          ? await manager
              .find(InventoryCostLayer, {
                where: { product_max_option_id: In(optionIds) },
              })
              .catch(() => [] as InventoryCostLayer[])
          : [];
      const layerByBatchId = new Map<number, InventoryCostLayer>();
      for (const layer of allCostLayers) {
        if (layer.legacy_stock_batch_id) {
          layerByBatchId.set(layer.legacy_stock_batch_id, layer);
        }
      }

      // Pre-validate stock availability per combination and prepare FEFO pools
      const fefoPoolByOptionId = new Map<number, StockBatch[]>();
      const deficitAuthorizedByOptionId = new Map<number, boolean>();
      const fallbackUnitCostByOptionId = new Map<number, number>();

      for (const optionId of optionIds) {
        const requestedTotal = totalRequestedByOptionId.get(optionId) ?? 0;
        const maxOption = maxOptionById.get(optionId)!;
        const product = productById.get(maxOption.product_id)!;
        const totalStock = Math.max(0, Number(maxOption.stock) || 0);
        const optionBatches = batchesByOptionId.get(optionId) ?? [];

        const totalBatchRemaining = optionBatches.reduce(
          (sum, b) => sum + Math.max(0, Number(b.qty_remaining) || 0),
          0,
        );
        const legacyUnbatched = Math.max(0, totalStock - totalBatchRemaining);

        const expiredBatches: StockBatch[] = [];
        const sellableRawBatches: StockBatch[] = [];
        for (const batch of optionBatches) {
          const expStatus = classifyExpiry(normalizeDateOnly(batch.expired_date), today).status;
          if (expStatus === 'expired') {
            expiredBatches.push(batch);
          } else {
            sellableRawBatches.push(batch);
          }
        }

        const expiredQty = expiredBatches.reduce(
          (sum, b) => sum + Math.max(0, Number(b.qty_remaining) || 0),
          0,
        );
        const sellableBatchQty = sellableRawBatches.reduce(
          (sum, b) => sum + Math.max(0, Number(b.qty_remaining) || 0),
          0,
        );
        const sellableStock = sellableBatchQty + legacyUnbatched;

        if (sellableStock < requestedTotal) {
          const allowNegativeRequested = Boolean(dto.allow_negative_stock);
          const negativeAuthorized =
            allowNegativeRequested &&
            (canAuthorizePrivileged || Boolean(activeCustomer?.allow_negative_stock));

          if (!allowNegativeRequested) {
            if (totalStock >= requestedTotal && expiredQty > 0) {
              throw new BadRequestException(
                `Cannot sell "${product.name} (${maxOption.label})": ${expiredQty} unit(s) expired. Sellable stock: ${sellableStock}, requested: ${requestedTotal}.`,
              );
            }
            throw new BadRequestException(
              `Insufficient stock for "${product.name} (${maxOption.label})" (available: ${sellableStock}, requested: ${requestedTotal}).`,
            );
          }
          if (!negativeAuthorized) {
            throw new ForbiddenException(
              `Only authorized users can complete negative stock sales for "${product.name} (${maxOption.label})".`,
            );
          }
          deficitAuthorizedByOptionId.set(optionId, true);
        }

        const fefo = sortBatchesFefo(sellableRawBatches);
        fefoPoolByOptionId.set(optionId, fefo);
        const refBatch = fefo[fefo.length - 1] ?? optionBatches[0];
        fallbackUnitCostByOptionId.set(optionId, Number(refBatch?.cost_per_item) || 0);
      }

      let subtotal = 0;
      const orderItems: OrderItem[] = [];
      const updatedMaxOptions: ProductMaxOption[] = [];
      const updatedBatches: StockBatch[] = [];
      const updatedLayers: InventoryCostLayer[] = [];
      const pendingMovements: Array<{
        productId: number;
        maxOptionId: number;
        costLayerId: number | null;
        qtyChangeBase: number;
        balanceAfterBase: number;
        unitCostBase: number;
        totalCost: number;
      }> = [];
      const pendingOverrideLogs: Array<{
        maxOptionId: number;
        unitId: number | null;
        oldPrice: number;
        newPrice: number;
        reason: string | null;
      }> = [];

      for (const line of preparedLines) {
        const optionId = line.optionId;
        const qty = line.totalBaseQty;
        const maxOption = maxOptionById.get(optionId)!;
        const product = productById.get(maxOption.product_id)!;
        const fefoBatches = fefoPoolByOptionId.get(optionId) ?? [];

        let remainingToDeduct = qty;
        let lineCostAccum = 0;
        const batchAllocations: OrderItemBatchAllocation[] = [];

        for (const batch of fefoBatches) {
          if (remainingToDeduct <= 0) break;
          const avail = Math.max(0, Number(batch.qty_remaining) || 0);
          if (avail <= 0) continue;
          const take = Math.min(avail, remainingToDeduct);
          const linkedLayer = layerByBatchId.get(batch.id);
          const batchUnitCost = Number(batch.cost_per_item) || 0;

          let takeCost: number;
          if (linkedLayer && Number(linkedLayer.remaining_qty_base) > 0) {
            if (take >= Number(linkedLayer.remaining_qty_base)) {
              takeCost = roundMoney4(Number(linkedLayer.remaining_cost) || take * batchUnitCost);
            } else {
              takeCost = roundMoney4(take * batchUnitCost);
            }
            linkedLayer.remaining_qty_base = Math.max(
              0,
              Number(linkedLayer.remaining_qty_base) - take,
            );
            linkedLayer.remaining_cost = roundMoney4(
              Math.max(0, (Number(linkedLayer.remaining_cost) || 0) - takeCost),
            );
            if (!updatedLayers.includes(linkedLayer)) {
              updatedLayers.push(linkedLayer);
            }
          } else {
            takeCost =
              take === Number(batch.qty_in) &&
              avail === Number(batch.qty_in) &&
              Number(batch.total_cost) > 0
                ? Number(batch.total_cost)
                : roundMoney4(take * batchUnitCost);
          }

          batch.qty_remaining = avail - take;
          remainingToDeduct -= take;
          lineCostAccum += takeCost;

          batchAllocations.push({
            batch_id: batch.id,
            cost_layer_id: linkedLayer?.id,
            qty: take,
            unit_cost: roundCost6(batchUnitCost),
            total_cost: roundMoney4(takeCost),
          });
          if (!updatedBatches.includes(batch)) {
            updatedBatches.push(batch);
          }
        }

        // Handle authorized negative stock deficit cost estimation
        if (remainingToDeduct > 0 && deficitAuthorizedByOptionId.get(optionId)) {
          const estUnitCost = fallbackUnitCostByOptionId.get(optionId) ?? 0;
          lineCostAccum += roundMoney4(remainingToDeduct * estUnitCost);
        }

        maxOption.stock = (Number(maxOption.stock) || 0) - qty;
        if (!updatedMaxOptions.includes(maxOption)) {
          updatedMaxOptions.push(maxOption);
        }

        const unitMeta = extractProductUnitMeta(product);
        const itemsPerUnit = unitMeta.items_per_unit;
        const unitQty = line.unitId !== null ? line.unitQty : itemsPerUnit > 1 ? line.unitQty : 0;
        const itemQty = line.unitId !== null ? line.itemQty : itemsPerUnit > 1 ? line.itemQty : qty;

        const legacyPriceTiers = resolveAllPriceTiers(
          Number(maxOption.total_price) || 0,
          itemsPerUnit,
          tiersByOptionId.get(optionId) ?? [],
        );
        const activeTierPrice = legacyPriceTiers[resolvedCustomerTier];

        // Resolve List Unit Price via Priority: 1. Customer Price -> 2. Price List -> 3. Default
        let boxPrice = activeTierPrice.box_price;
        let itemPrice = activeTierPrice.item_price;
        let priceSource: PriceSource = 'product_default';
        let itemPriceListId: number | null = effectivePriceList?.id ?? null;
        let listUnitPrice = line.unitId !== null
          ? line.conversionToBase === itemsPerUnit && itemsPerUnit > 1
            ? boxPrice
            : line.conversionToBase === 1
              ? itemPrice
              : roundMoney4(itemPrice * line.conversionToBase)
          : line.hasExplicitSplit && unitQty > 0 && itemQty === 0
            ? boxPrice
            : itemPrice;

        if (line.unitId !== null || line.conversionToBase === 1) {
          const targetUnitId =
            line.unitId ??
            (unitMeta.items_per_unit > 1
              ? product.unit_type?.item_unit_id ?? null
              : product.unit_type?.item_unit_id ?? product.unit_type?.unit_name_id ?? null);

          const custMatch = activeCustomer
            ? customerPrices.find(
                (cp) =>
                  cp.product_max_option_id === optionId &&
                  (cp.unit_id ?? null) === targetUnitId &&
                  this.isEffectiveOnDate(cp, today),
              )
            : undefined;

          if (custMatch) {
            listUnitPrice = roundMoney4(Number(custMatch.selling_price) || 0);
            priceSource = 'customer_price';
            itemPriceListId = null;
          } else if (effectivePriceList) {
            const listMatch = priceListItems.find(
              (pli) =>
                pli.product_max_option_id === optionId &&
                (pli.unit_id ?? null) === targetUnitId &&
                this.isEffectiveOnDate(pli, today),
            );
            if (listMatch) {
              listUnitPrice = roundMoney4(Number(listMatch.selling_price) || 0);
              priceSource = 'price_list';
              itemPriceListId = effectivePriceList.id;
            }
          }
        }

        // Also check container/base unit priority if selling mixed (no explicit single unitId)
        if (line.unitId === null && itemsPerUnit > 1) {
          const boxUnitId = product.unit_type?.unit_name_id ?? null;
          const baseUnitId = product.unit_type?.item_unit_id ?? null;

          const custBox =
            activeCustomer && boxUnitId
              ? customerPrices.find(
                  (cp) =>
                    cp.product_max_option_id === optionId &&
                    cp.unit_id === boxUnitId &&
                    this.isEffectiveOnDate(cp, today),
                )
              : undefined;
          const listBox =
            !custBox && effectivePriceList && boxUnitId
              ? priceListItems.find(
                  (pli) =>
                    pli.product_max_option_id === optionId &&
                    pli.unit_id === boxUnitId &&
                    this.isEffectiveOnDate(pli, today),
                )
              : undefined;
          if (custBox) {
            boxPrice = roundMoney4(Number(custBox.selling_price) || 0);
            priceSource = 'customer_price';
          } else if (listBox) {
            boxPrice = roundMoney4(Number(listBox.selling_price) || 0);
            priceSource = 'price_list';
          }

          const custItem =
            activeCustomer && baseUnitId
              ? customerPrices.find(
                  (cp) =>
                    cp.product_max_option_id === optionId &&
                    cp.unit_id === baseUnitId &&
                    this.isEffectiveOnDate(cp, today),
                )
              : undefined;
          const listItem =
            !custItem && effectivePriceList && baseUnitId
              ? priceListItems.find(
                  (pli) =>
                    pli.product_max_option_id === optionId &&
                    pli.unit_id === baseUnitId &&
                    this.isEffectiveOnDate(pli, today),
                )
              : undefined;
          if (custItem) {
            itemPrice = roundMoney4(Number(custItem.selling_price) || 0);
            priceSource = 'customer_price';
          } else if (listItem) {
            itemPrice = roundMoney4(Number(listItem.selling_price) || 0);
            if (priceSource === 'product_default') priceSource = 'price_list';
          }

          listUnitPrice =
            unitQty > 0 && itemQty === 0
              ? boxPrice
              : unitQty === 0
                ? itemPrice
                : roundMoney4((unitQty * boxPrice + itemQty * itemPrice) / qty);
        }

        let lineTotal = 0;
        let soldEffectiveUnitPrice = listUnitPrice;
        let priceAuthorizedById: number | null = null;

        if (line.manualUnitPrice !== null) {
          priceSource = 'manual_override';
          priceAuthorizedById = createdById ?? null;
          soldEffectiveUnitPrice = line.manualUnitPrice;
          if (line.unitId !== null) {
            lineTotal = roundMoney(line.qtyInputInUnit * line.manualUnitPrice);
            boxPrice =
              line.conversionToBase === itemsPerUnit && itemsPerUnit > 1
                ? line.manualUnitPrice
                : boxPrice;
            itemPrice = line.conversionToBase === 1 ? line.manualUnitPrice : roundMoney4(line.manualUnitPrice / line.conversionToBase);
          } else {
            lineTotal = roundMoney(qty * line.manualUnitPrice);
            itemPrice = line.manualUnitPrice;
          }
          pendingOverrideLogs.push({
            maxOptionId: maxOption.id,
            unitId: line.unitId,
            oldPrice: listUnitPrice,
            newPrice: line.manualUnitPrice,
            reason: line.overrideReason,
          });
        } else if (line.unitId !== null) {
          if (priceSource === 'customer_price' || priceSource === 'price_list') {
            soldEffectiveUnitPrice = listUnitPrice;
            lineTotal = roundMoney(line.qtyInputInUnit * listUnitPrice);
          } else {
            const unitFallback =
              line.conversionToBase === itemsPerUnit && itemsPerUnit > 1
                ? boxPrice
                : line.conversionToBase === 1
                  ? itemPrice
                  : roundMoney4(itemPrice * line.conversionToBase);
            soldEffectiveUnitPrice = unitFallback;
            lineTotal = roundMoney(line.qtyInputInUnit * unitFallback);
          }
          if (line.conversionToBase === itemsPerUnit && itemsPerUnit > 1) {
            boxPrice = soldEffectiveUnitPrice;
          } else if (line.conversionToBase === 1) {
            itemPrice = soldEffectiveUnitPrice;
          }
        } else {
          lineTotal =
            itemsPerUnit > 1
              ? roundMoney(unitQty * boxPrice + itemQty * itemPrice)
              : roundMoney(qty * itemPrice);
          soldEffectiveUnitPrice = qty > 0 ? roundMoney4(lineTotal / qty) : itemPrice;
        }

        const effectiveUnitPrice =
          line.unitId !== null
            ? roundMoney(soldEffectiveUnitPrice)
            : qty > 0
              ? roundMoney4(lineTotal / qty)
              : itemPrice;

        const lineCostTotal = roundMoney(lineCostAccum);
        const lineCostPerItem = qty > 0 ? roundCost6(lineCostAccum / qty) : 0;

        subtotal = roundMoney(subtotal + lineTotal);

        orderItems.push(
          manager.create(OrderItem, {
            product_id: product.id,
            product_max_option_id: maxOption.id,
            product_name: product.name,
            product_image: product.image ?? null,
            option_label: maxOption.label || 'Default',
            sku: maxOption.sku ?? null,
            unit_price: roundMoney(effectiveUnitPrice),
            box_price: roundMoney4(boxPrice),
            item_price: roundMoney4(itemPrice),
            price_tier: resolvedCustomerTier,
            price_list_id: itemPriceListId,
            unit_id: line.unitId,
            price_source: priceSource,
            list_unit_price: roundMoney4(listUnitPrice),
            override_reason: line.overrideReason,
            price_authorized_by_id: priceAuthorizedById,
            is_negative_stock_authorized: Boolean(deficitAuthorizedByOptionId.get(optionId)),
            unit_name: line.lineUnitName ?? unitMeta.unit_name,
            item_unit_name: unitMeta.item_unit_name,
            items_per_unit: line.unitId !== null ? line.conversionToBase : itemsPerUnit,
            unit_qty: unitQty,
            item_qty: itemQty,
            qty,
            line_total: lineTotal,
            allocated_discount: 0,
            cost_per_item: lineCostPerItem,
            cost_total: lineCostTotal,
            profit: roundMoney(lineTotal - lineCostTotal),
            is_below_cost: lineCostTotal > 0 && lineTotal < lineCostTotal,
            batch_allocations: batchAllocations.length > 0 ? batchAllocations : null,
          }),
        );

        pendingMovements.push({
          productId: product.id,
          maxOptionId: maxOption.id,
          costLayerId: batchAllocations[0]?.cost_layer_id ?? null,
          qtyChangeBase: -qty,
          balanceAfterBase: maxOption.stock,
          unitCostBase: lineCostPerItem,
          totalCost: lineCostTotal,
        });
      }

      const discount = roundMoney(Math.min(Math.max(0, Number(dto.discount) || 0), subtotal));
      const total = roundMoney(Math.max(0, subtotal - discount));

      // Distribute order-level discount across items so item profits sum cleanly to order.profit
      if (discount > 0 && subtotal > 0 && orderItems.length > 0) {
        let allocatedSoFar = 0;
        const lastIndex = orderItems.length - 1;
        orderItems.forEach((orderItem, idx) => {
          const share =
            idx === lastIndex
              ? roundMoney(discount - allocatedSoFar)
              : roundMoney((orderItem.line_total / subtotal) * discount);
          allocatedSoFar = roundMoney(allocatedSoFar + share);
          orderItem.allocated_discount = share;
          const netLine = roundMoney(orderItem.line_total - share);
          const itemCost = Number(orderItem.cost_total) || 0;
          orderItem.profit = roundMoney(netLine - itemCost);
          orderItem.is_below_cost = itemCost > 0 && netLine < itemCost;
        });
      }

      const totalCost = roundMoney(
        orderItems.reduce((sum, item) => sum + (Number(item.cost_total) || 0), 0),
      );
      const profit = roundMoney(total - totalCost);
      const hasBelowCost =
        orderItems.some((item) => Boolean(item.is_below_cost)) ||
        (totalCost > 0 && total < totalCost);

      if (hasBelowCost && dto.allow_below_cost === false) {
        throw new BadRequestException(
          `Order total ($${total.toFixed(2)}) is below stock cost ($${totalCost.toFixed(2)}).`,
        );
      }

      await manager.save(ProductMaxOption, updatedMaxOptions);
      if (updatedBatches.length > 0) {
        await manager.save(StockBatch, updatedBatches);
      }
      if (updatedLayers.length > 0) {
        await manager
          .save(InventoryCostLayer, updatedLayers)
          .catch(() => {});
      }

      const hasPrivilegeUsed =
        pendingOverrideLogs.length > 0 ||
        [...deficitAuthorizedByOptionId.values()].some(Boolean);

      const orderEntity = manager.create(Order, {
        order_number: `TMP-${randomUUID()}`,
        customer_id: resolvedCustomerId,
        customer_name: resolvedCustomerName,
        customer_tier: resolvedCustomerTier,
        price_list_id: effectivePriceList?.id ?? null,
        authorized_by_id: hasPrivilegeUsed ? (createdById ?? null) : null,
        payment_method: dto.payment_method,
        status: 'completed',
        subtotal,
        discount,
        total,
        total_cost: totalCost,
        profit,
        has_below_cost: hasBelowCost,
        note: dto.note ?? null,
        created_by_id: createdById ?? null,
        items: orderItems,
      });

      const inserted = await manager.save(Order, orderEntity);
      inserted.order_number = `ORD-${String(inserted.id).padStart(5, '0')}`;
      const finalized = await manager.save(Order, inserted);

      if (pendingMovements.length > 0) {
        const movements = pendingMovements.map((m) =>
          manager.create(StockMovement, {
            product_id: m.productId,
            product_max_option_id: m.maxOptionId,
            cost_layer_id: m.costLayerId,
            movement_type: 'sale_out',
            qty_change_base: m.qtyChangeBase,
            balance_after_base: m.balanceAfterBase,
            unit_cost_base: m.unitCostBase,
            total_cost: m.totalCost,
            reference_type: 'order',
            reference_id: finalized.id,
            reason: `Order ${finalized.order_number}`,
            created_by_id: createdById ?? null,
          }),
        );
        await manager.save(StockMovement, movements).catch(() => {});
      }

      if (pendingOverrideLogs.length > 0) {
        const logs = pendingOverrideLogs.map((log) =>
          manager.create(PriceAuditLog, {
            entity_type: 'sale_override',
            entity_id: finalized.id,
            product_max_option_id: log.maxOptionId,
            customer_id: resolvedCustomerId,
            price_list_id: effectivePriceList?.id ?? null,
            unit_id: log.unitId,
            old_price: log.oldPrice,
            new_price: log.newPrice,
            reason: log.reason ?? `POS override on ${finalized.order_number}`,
            changed_by_id: createdById ?? null,
          }),
        );
        await manager.save(PriceAuditLog, logs).catch(() => {});
      }

      return finalized;
    });

    return (await this.findById(savedOrder.id)) ?? this.toResponse(savedOrder);
  }

  async cancel(id: number, userId?: number | null): Promise<OrderResponse> {
    const updatedOrder = await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        relations: { items: true },
      });
      if (!order) {
        throw new NotFoundException(`Order #${id} not found.`);
      }
      if (order.status === 'cancelled') {
        throw new BadRequestException(`Order ${order.order_number} is already cancelled.`);
      }

      const optionIds = [
        ...new Set(
          (order.items ?? [])
            .map((item) => item.product_max_option_id)
            .filter((val): val is number => val !== null && val !== undefined),
        ),
      ];

      if (optionIds.length > 0) {
        const maxOptions = await manager.find(ProductMaxOption, {
          where: { id: In(optionIds) },
          lock: { mode: 'pessimistic_write' },
        });
        const maxOptionById = new Map(maxOptions.map((opt) => [opt.id, opt]));

        const batchIds = [
          ...new Set(
            (order.items ?? []).flatMap((item) =>
              (item.batch_allocations ?? []).map((alloc) => alloc.batch_id),
            ),
          ),
        ];
        const batches =
          batchIds.length > 0
            ? await manager.find(StockBatch, {
                where: { id: In(batchIds) },
                lock: { mode: 'pessimistic_write' },
              })
            : [];
        const batchById = new Map(batches.map((b) => [b.id, b]));

        const layers =
          batchIds.length > 0
            ? await manager
                .find(InventoryCostLayer, {
                  where: { legacy_stock_batch_id: In(batchIds) },
                })
                .catch(() => [] as InventoryCostLayer[])
            : [];
        const layerByBatchId = new Map<number, InventoryCostLayer>();
        for (const l of layers) {
          if (l.legacy_stock_batch_id) layerByBatchId.set(l.legacy_stock_batch_id, l);
        }

        const restoredBatches: StockBatch[] = [];
        const restoredLayers: InventoryCostLayer[] = [];
        const cancelMovements: StockMovement[] = [];

        for (const item of order.items ?? []) {
          if (item.product_max_option_id === null) continue;
          const target = maxOptionById.get(item.product_max_option_id);
          const restoredQty = Number(item.qty) || 0;
          if (target) {
            target.stock = (Number(target.stock) || 0) + restoredQty;
          }
          for (const alloc of item.batch_allocations ?? []) {
            const batch = batchById.get(alloc.batch_id);
            const allocQty = Number(alloc.qty) || 0;
            if (batch) {
              batch.qty_remaining = (Number(batch.qty_remaining) || 0) + allocQty;
              if (!restoredBatches.includes(batch)) {
                restoredBatches.push(batch);
              }
            }
            const layer = layerByBatchId.get(alloc.batch_id);
            if (layer) {
              layer.remaining_qty_base = (Number(layer.remaining_qty_base) || 0) + allocQty;
              layer.remaining_cost = roundMoney4(
                (Number(layer.remaining_cost) || 0) +
                  (Number(alloc.total_cost) || allocQty * (Number(alloc.unit_cost) || 0)),
              );
              if (!restoredLayers.includes(layer)) {
                restoredLayers.push(layer);
              }
            }
          }

          if (target) {
            cancelMovements.push(
              manager.create(StockMovement, {
                product_id: item.product_id ?? target.product_id,
                product_max_option_id: target.id,
                cost_layer_id: item.batch_allocations?.[0]?.cost_layer_id ?? null,
                movement_type: 'sale_cancel_in',
                qty_change_base: restoredQty,
                balance_after_base: target.stock,
                unit_cost_base: Number(item.cost_per_item) || 0,
                total_cost: Number(item.cost_total) || 0,
                reference_type: 'order',
                reference_id: order.id,
                reason: `Cancelled ${order.order_number}`,
                created_by_id: userId ?? null,
              }),
            );
          }
        }

        await manager.save(ProductMaxOption, maxOptions);
        if (restoredBatches.length > 0) {
          await manager.save(StockBatch, restoredBatches);
        }
        if (restoredLayers.length > 0) {
          await manager.save(InventoryCostLayer, restoredLayers).catch(() => {});
        }
        if (cancelMovements.length > 0) {
          await manager.save(StockMovement, cancelMovements).catch(() => {});
        }
      }

      order.status = 'cancelled';
      return manager.save(Order, order);
    });

    return (await this.findById(updatedOrder.id)) ?? this.toResponse(updatedOrder);
  }

  async getProfitReport(daysParam?: string): Promise<ProfitReportResponse> {
    const daysNum =
      daysParam && daysParam !== 'all' ? Number.parseInt(daysParam, 10) : null;
    const cutoffMs =
      daysNum !== null && Number.isFinite(daysNum) && daysNum > 0
        ? Date.now() - daysNum * 86_400_000
        : null;

    const allOrders = await this.orderRepository.find({
      relations: { items: true },
      order: { id: 'DESC' },
    });

    const completedOrders = allOrders.filter((order) => {
      if (order.status !== 'completed') return false;
      if (cutoffMs === null) return true;
      const ts = new Date(order.created_at).getTime();
      return Number.isNaN(ts) || ts >= cutoffMs;
    });

    let grossRevenue = 0;
    let discounts = 0;
    let netRevenue = 0;
    let totalCost = 0;
    let unitsSold = 0;
    let belowCostOrdersCount = 0;

    const dayMap = new Map<
      string,
      { date: string; orders_count: number; revenue: number; cost: number; profit: number }
    >();
    const productMap = new Map<
      string,
      {
        product_id: number | null;
        product_name: string;
        option_label: string;
        units_sold: number;
        revenue: number;
        cost: number;
        profit: number;
      }
    >();
    const tierMap = new Map<
      CustomerTier,
      { tier: CustomerTier; orders_count: number; revenue: number; cost: number; profit: number }
    >();
    for (const tier of CUSTOMER_TIERS) {
      tierMap.set(tier, { tier, orders_count: 0, revenue: 0, cost: 0, profit: 0 });
    }
    const customerMap = new Map<
      string,
      {
        customer_id: number | null;
        customer_name: string;
        customer_tier: CustomerTier;
        orders_count: number;
        units_sold: number;
        revenue: number;
        cost: number;
        profit: number;
      }
    >();

    for (const order of completedOrders) {
      const orderSub = Number(order.subtotal) || 0;
      const orderDisc = Number(order.discount) || 0;
      const orderNet = Number(order.total) || 0;
      const orderCost = Number(order.total_cost) || 0;
      const orderProfit = roundMoney(orderNet - orderCost);

      grossRevenue += orderSub;
      discounts += orderDisc;
      netRevenue += orderNet;
      totalCost += orderCost;
      if (order.has_below_cost || (orderCost > 0 && orderNet < orderCost)) {
        belowCostOrdersCount += 1;
      }

      const tierKey = (order.customer_tier as CustomerTier) || 'walk_in';
      const tierBucket = tierMap.get(tierKey) ?? tierMap.get('walk_in')!;
      tierBucket.orders_count += 1;
      tierBucket.revenue = roundMoney(tierBucket.revenue + orderNet);
      tierBucket.cost = roundMoney(tierBucket.cost + orderCost);
      tierBucket.profit = roundMoney(tierBucket.profit + orderProfit);

      const custKey = order.customer_id
        ? `id:${order.customer_id}`
        : `name:${(order.customer_name || 'Walk-in Customer').trim().toLowerCase()}`;
      const custUnits = (order.items ?? []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
      const custBucket = customerMap.get(custKey) ?? {
        customer_id: order.customer_id ?? null,
        customer_name: order.customer_name || 'Walk-in Customer',
        customer_tier: tierKey,
        orders_count: 0,
        units_sold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      custBucket.orders_count += 1;
      custBucket.units_sold += custUnits;
      custBucket.revenue = roundMoney(custBucket.revenue + orderNet);
      custBucket.cost = roundMoney(custBucket.cost + orderCost);
      custBucket.profit = roundMoney(custBucket.profit + orderProfit);
      customerMap.set(custKey, custBucket);

      const dateStr =
        order.created_at instanceof Date
          ? order.created_at.toISOString().slice(0, 10)
          : String(order.created_at ?? '').slice(0, 10);
      if (dateStr) {
        const dayBucket = dayMap.get(dateStr) ?? {
          date: dateStr,
          orders_count: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        dayBucket.orders_count += 1;
        dayBucket.revenue = roundMoney(dayBucket.revenue + orderNet);
        dayBucket.cost = roundMoney(dayBucket.cost + orderCost);
        dayBucket.profit = roundMoney(dayBucket.profit + orderProfit);
        dayMap.set(dateStr, dayBucket);
      }

      for (const item of order.items ?? []) {
        const qty = Number(item.qty) || 0;
        const lineNet = roundMoney(
          (Number(item.line_total) || 0) - (Number(item.allocated_discount) || 0),
        );
        const itemCost = Number(item.cost_total) || 0;
        const itemProfit = roundMoney(lineNet - itemCost);

        unitsSold += qty;

        const key = `${item.product_id ?? 'x'}:${item.product_name}:${item.option_label}`;
        const prodBucket = productMap.get(key) ?? {
          product_id: item.product_id ?? null,
          product_name: item.product_name,
          option_label: item.option_label,
          units_sold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        prodBucket.units_sold += qty;
        prodBucket.revenue = roundMoney(prodBucket.revenue + lineNet);
        prodBucket.cost = roundMoney(prodBucket.cost + itemCost);
        prodBucket.profit = roundMoney(prodBucket.profit + itemProfit);
        productMap.set(key, prodBucket);
      }
    }

    const grossProfit = roundMoney(netRevenue - totalCost);
    const marginPercent =
      netRevenue > 0 ? roundMoney((grossProfit / netRevenue) * 100) : 0;
    const markupPercent =
      totalCost > 0 ? roundMoney((grossProfit / totalCost) * 100) : 0;

    // Inventory valuation & low-margin pricing alerts
    let totalSellableItems = 0;
    let totalExpiredItems = 0;
    let totalStockValue = 0;
    let potentialWalkInRevenue = 0;
    let activeBatchesCount = 0;
    const lowMarginAlerts: ProfitReportResponse['low_margin_alerts'] = [];

    if (this.maxOptionRepository) {
      const today = getTodayDateString();
      const maxOptions = await this.maxOptionRepository.find({
        relations: { product: { unit_type: true }, batches: true, price_tiers: true },
      });

      for (const opt of maxOptions) {
        const product = opt.product;
        const unitMeta = extractProductUnitMeta(product);
        const itemsPerUnit = unitMeta.items_per_unit;
        const batches = (opt.batches ?? []).filter((b) => (Number(b.qty_remaining) || 0) > 0);

        let optExpired = 0;
        let optSellableBatchUnits = 0;
        let optStockValue = 0;

        for (const batch of batches) {
          const rem = Math.max(0, Number(batch.qty_remaining) || 0);
          const expStatus = classifyExpiry(normalizeDateOnly(batch.expired_date), today).status;
          if (expStatus === 'expired') {
            optExpired += rem;
          } else {
            activeBatchesCount += 1;
            optSellableBatchUnits += rem;
            const unitCost = Number(batch.cost_per_item) || 0;
            optStockValue += rem * unitCost;
          }
        }

        const optTotalStock = Math.max(0, Number(opt.stock) || 0);
        const optSellable = Math.max(0, optTotalStock - optExpired);
        totalSellableItems += optSellable;
        totalExpiredItems += optExpired;
        totalStockValue += optStockValue;

        const resolvedPrices = resolveAllPriceTiers(
          Number(opt.total_price) || 0,
          itemsPerUnit,
          opt.price_tiers ?? [],
        );
        const walkIn = resolvedPrices.walk_in;
        if (optSellable > 0) {
          if (itemsPerUnit > 1) {
            const fullBoxes = Math.floor(optSellable / itemsPerUnit);
            const loose = optSellable % itemsPerUnit;
            potentialWalkInRevenue += fullBoxes * walkIn.box_price + loose * walkIn.item_price;
          } else {
            potentialWalkInRevenue += optSellable * walkIn.item_price;
          }
        }

        const fifoCostPerItem =
          optSellableBatchUnits > 0
            ? optStockValue / optSellableBatchUnits
            : (batches[0]?.cost_per_item ?? 0);
        const fifoCostPerUnit = fifoCostPerItem * itemsPerUnit;

        if (fifoCostPerItem > 0) {
          for (const tier of CUSTOMER_TIERS) {
            const tp = resolvedPrices[tier];
            const refSell = itemsPerUnit > 1 ? tp.box_price : tp.item_price;
            const refCost = itemsPerUnit > 1 ? fifoCostPerUnit : fifoCostPerItem;
            const margin = refSell > 0 ? roundMoney(((refSell - refCost) / refSell) * 100) : -100;
            if (margin < 10) {
              lowMarginAlerts.push({
                max_option_id: opt.id,
                product_id: opt.product_id,
                product_name: product?.name ?? `Product #${opt.product_id}`,
                option_label: opt.label,
                customer_tier: tier,
                box_price: roundMoney(tp.box_price),
                item_price: roundMoney4(tp.item_price),
                fifo_cost_per_unit: roundMoney(fifoCostPerUnit),
                fifo_cost_per_item: roundCost6(fifoCostPerItem),
                margin_percent: margin,
                is_below_cost: refSell < refCost,
              });
            }
          }
        }
      }
    }

    return {
      summary: {
        orders_count: completedOrders.length,
        units_sold: unitsSold,
        gross_revenue: roundMoney(grossRevenue),
        discounts: roundMoney(discounts),
        net_revenue: roundMoney(netRevenue),
        total_cost: roundMoney(totalCost),
        gross_profit: grossProfit,
        margin_percent: marginPercent,
        markup_percent: markupPercent,
        below_cost_orders_count: belowCostOrdersCount,
      },
      inventory: {
        total_sellable_items: totalSellableItems,
        total_expired_items: totalExpiredItems,
        total_stock_value: roundMoney(totalStockValue),
        potential_walk_in_revenue: roundMoney(potentialWalkInRevenue),
        active_batches_count: activeBatchesCount,
      },
      by_day: [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      by_product: [...productMap.values()]
        .map((p) => ({
          ...p,
          margin_percent: p.revenue > 0 ? roundMoney((p.profit / p.revenue) * 100) : 0,
        }))
        .sort((a, b) => b.profit - a.profit),
      by_tier: [...tierMap.values()].map((t) => ({
        ...t,
        margin_percent: t.revenue > 0 ? roundMoney((t.profit / t.revenue) * 100) : 0,
      })),
      by_customer: [...customerMap.values()]
        .map((c) => ({
          ...c,
          margin_percent: c.revenue > 0 ? roundMoney((c.profit / c.revenue) * 100) : 0,
        }))
        .sort((a, b) => b.profit - a.profit),
      low_margin_alerts: lowMarginAlerts.sort((a, b) => a.margin_percent - b.margin_percent),
    };
  }

  toResponse(order: Order): OrderResponse {
    const items: OrderItemResponse[] = [...(order.items ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((item) => ({
        id: item.id,
        order_id: item.order_id,
        product_id: item.product_id ?? null,
        product_max_option_id: item.product_max_option_id ?? null,
        product_name: item.product_name,
        product_image: item.product_image ?? '',
        option_label: item.option_label,
        sku: item.sku ?? null,
        unit_price: roundMoney(Number(item.unit_price) || 0),
        box_price: roundMoney4(Number(item.box_price) || 0),
        item_price: roundMoney4(Number(item.item_price) || 0),
        price_tier: (item.price_tier as CustomerTier) || 'walk_in',
        price_list_id: item.price_list_id ?? null,
        unit_id: item.unit_id ?? null,
        price_source: (item.price_source as PriceSource) || 'product_default',
        list_unit_price: roundMoney4(Number(item.list_unit_price) || 0),
        override_reason: item.override_reason ?? null,
        price_authorized_by_id: item.price_authorized_by_id ?? null,
        is_negative_stock_authorized: Boolean(item.is_negative_stock_authorized),
        unit_name: item.unit_name ?? null,
        item_unit_name: item.item_unit_name ?? null,
        items_per_unit: Number(item.items_per_unit) || 1,
        unit_qty: Number(item.unit_qty) || 0,
        item_qty: Number(item.item_qty) || 0,
        qty: Number(item.qty) || 0,
        line_total: roundMoney(Number(item.line_total) || 0),
        allocated_discount: roundMoney(Number(item.allocated_discount) || 0),
        cost_per_item: roundCost6(Number(item.cost_per_item) || 0),
        cost_total: roundMoney(Number(item.cost_total) || 0),
        profit: roundMoney(Number(item.profit) || 0),
        is_below_cost: Boolean(item.is_below_cost),
      }));

    return {
      id: order.id,
      order_number: order.order_number,
      customer_id: order.customer_id ?? null,
      customer_name: order.customer_name,
      customer_tier: (order.customer_tier as CustomerTier) || 'walk_in',
      price_list_id: order.price_list_id ?? null,
      authorized_by_id: order.authorized_by_id ?? null,
      payment_method: order.payment_method,
      status: order.status,
      subtotal: roundMoney(Number(order.subtotal) || 0),
      discount: roundMoney(Number(order.discount) || 0),
      total: roundMoney(Number(order.total) || 0),
      total_cost: roundMoney(Number(order.total_cost) || 0),
      profit: roundMoney(Number(order.profit) || 0),
      has_below_cost: Boolean(order.has_below_cost),
      note: order.note ?? null,
      created_by_id: order.created_by_id ?? null,
      created_at:
        order.created_at instanceof Date
          ? order.created_at.toISOString()
          : String(order.created_at ?? new Date().toISOString()),
      items,
    };
  }
}
