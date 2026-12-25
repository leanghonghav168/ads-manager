import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import {
  type CustomerTier,
  type PriceListGroup,
  type PriceSource,
  roundMoney4,
} from '../common/numeric.util.js';
import { Customer } from '../customer/customer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { ProductPriceTier } from '../product/product-price-tier.entity.js';
import {
  extractProductUnitMeta,
  resolveAllPriceTiers,
} from '../product/product-pricing.util.js';
import { getTodayDateString } from '../product/stock-expiry.util.js';
import { ProductUnit } from '../unit/product-unit.entity.js';
import { UnitName } from '../unit/unit-name.entity.js';
import { CustomerProductPrice } from './customer-product-price.entity.js';
import { PriceAuditLog } from './price-audit-log.entity.js';
import { PriceListItem } from './price-list-item.entity.js';
import { PriceList } from './price-list.entity.js';
import type {
  CreatePriceListDto,
  UpdatePriceListDto,
  UpsertCustomerProductPriceDto,
  UpsertPriceListItemDto,
} from './pricing.dto.js';

export interface ResolvedUnitPrice {
  product_max_option_id: number;
  unit_id: number | null;
  unit_name: string | null;
  conversion_to_base: number;
  selling_price: number;
  price_source: PriceSource;
  price_list_id: number | null;
  price_list_name: string | null;
  effective_from: string | null;
}

export interface PriceListItemResponse {
  id: number;
  price_list_id: number;
  product_max_option_id: number;
  product_id: number | null;
  product_name: string;
  option_label: string;
  sku: string | null;
  unit_id: number | null;
  unit_name: string | null;
  selling_price: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CustomerProductPriceResponse {
  id: number;
  customer_id: number;
  customer_name: string;
  product_max_option_id: number;
  product_id: number | null;
  product_name: string;
  option_label: string;
  sku: string | null;
  unit_id: number | null;
  unit_name: string | null;
  selling_price: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  note: string | null;
  created_at: string;
}

export function priceListGroupToLegacyTier(group?: PriceListGroup | string | null): CustomerTier {
  if (group === 'vip' || group === 'special') return 'special';
  if (group === 'wholesale' || group === 'normal') return 'normal';
  return 'walk_in';
}

export function legacyTierToDefaultCode(tier?: CustomerTier | string | null): string {
  if (tier === 'special') return 'VIP';
  if (tier === 'normal') return 'WHOLESALE';
  return 'RETAIL';
}

function isEffectiveOnDate(
  row: { is_active?: boolean; effective_from?: string | null; effective_to?: string | null },
  dateStr: string,
): boolean {
  if (row.is_active === false) return false;
  if (row.effective_from && row.effective_from.slice(0, 10) > dateStr) return false;
  if (row.effective_to && row.effective_to.slice(0, 10) < dateStr) return false;
  return true;
}

@Injectable()
export class PricingService implements OnModuleInit {
  constructor(
    @InjectRepository(PriceList)
    private readonly priceListRepository: Repository<PriceList>,
    @InjectRepository(PriceListItem)
    private readonly priceListItemRepository: Repository<PriceListItem>,
    @InjectRepository(CustomerProductPrice)
    private readonly customerProductPriceRepository: Repository<CustomerProductPrice>,
    @InjectRepository(PriceAuditLog)
    private readonly priceAuditRepository: Repository<PriceAuditLog>,
    @InjectRepository(ProductMaxOption)
    private readonly maxOptionRepository: Repository<ProductMaxOption>,
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    @Optional()
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository?: Repository<ProductUnit>,
    @Optional()
    @InjectRepository(ProductPriceTier)
    private readonly legacyPriceTierRepository?: Repository<ProductPriceTier>,
    @Optional()
    @InjectRepository(UnitName)
    private readonly unitNameRepository?: Repository<UnitName>,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') {
      return;
    }
    await this.ensureDefaultPriceLists().catch(() => {});
  }

  async ensureDefaultPriceLists(): Promise<PriceList[]> {
    const defaults: Array<{
      code: string;
      name: string;
      customer_group: PriceListGroup;
      description: string;
      is_default: boolean;
    }> = [
      {
        code: 'RETAIL',
        name: 'Retail / Walk-in',
        customer_group: 'retail',
        description: 'Default retail & walk-in customer pricing',
        is_default: true,
      },
      {
        code: 'WHOLESALE',
        name: 'Wholesale / Normal',
        customer_group: 'wholesale',
        description: 'Standard wholesale & regular customer pricing',
        is_default: false,
      },
      {
        code: 'VIP',
        name: 'VIP / Special',
        customer_group: 'vip',
        description: 'VIP & special negotiated tier pricing',
        is_default: false,
      },
    ];

    const existing = await this.priceListRepository.find({ order: { id: 'ASC' } });
    const byCode = new Map(existing.map((pl) => [pl.code.toUpperCase(), pl]));
    const toSave: PriceList[] = [];

    for (const def of defaults) {
      if (!byCode.has(def.code)) {
        toSave.push(
          this.priceListRepository.create({
            ...def,
            is_active: true,
          }),
        );
      }
    }

    if (toSave.length > 0) {
      await this.priceListRepository.save(toSave);
      return this.priceListRepository.find({ order: { id: 'ASC' } });
    }
    return existing;
  }

  async findAllPriceLists(): Promise<PriceList[]> {
    return this.priceListRepository.find({ order: { is_default: 'DESC', id: 'ASC' } });
  }

  async createPriceList(dto: CreatePriceListDto): Promise<PriceList> {
    const dup = await this.priceListRepository.findOne({ where: { code: dto.code } });
    if (dup) {
      throw new ConflictException(`Price list code "${dto.code}" already exists.`);
    }

    if (dto.is_default) {
      await this.priceListRepository
        .createQueryBuilder()
        .update(PriceList)
        .set({ is_default: false })
        .execute();
    }

    const entity = this.priceListRepository.create({
      code: dto.code,
      name: dto.name.trim(),
      customer_group: dto.customer_group,
      description: dto.description ?? null,
      is_default: dto.is_default ?? false,
      is_active: dto.is_active ?? true,
    });
    return this.priceListRepository.save(entity);
  }

  async updatePriceList(id: number, dto: UpdatePriceListDto): Promise<PriceList> {
    const existing = await this.priceListRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Price list #${id} not found.`);
    }

    if (dto.code !== undefined && dto.code !== existing.code) {
      const dup = await this.priceListRepository.findOne({ where: { code: dto.code } });
      if (dup && dup.id !== id) {
        throw new ConflictException(`Price list code "${dto.code}" already exists.`);
      }
      existing.code = dto.code;
    }

    if (dto.is_default === true && !existing.is_default) {
      await this.priceListRepository
        .createQueryBuilder()
        .update(PriceList)
        .set({ is_default: false })
        .execute();
      existing.is_default = true;
    } else if (dto.is_default !== undefined) {
      existing.is_default = dto.is_default;
    }

    if (dto.name !== undefined) existing.name = dto.name.trim();
    if (dto.customer_group !== undefined) existing.customer_group = dto.customer_group;
    if (dto.description !== undefined) existing.description = dto.description;
    if (dto.is_active !== undefined) existing.is_active = dto.is_active;

    return this.priceListRepository.save(existing);
  }

  async deletePriceList(id: number): Promise<{ success: true }> {
    const existing = await this.priceListRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Price list #${id} not found.`);
    }
    if (existing.is_default) {
      throw new BadRequestException('Cannot delete the default price list.');
    }
    await this.priceListRepository.remove(existing);
    return { success: true };
  }

  async findPriceListItems(
    priceListId: number,
    includeHistory = false,
  ): Promise<PriceListItemResponse[]> {
    const priceList = await this.priceListRepository.findOne({ where: { id: priceListId } });
    if (!priceList) {
      throw new NotFoundException(`Price list #${priceListId} not found.`);
    }

    const rows = await this.priceListItemRepository.find({
      where: includeHistory
        ? { price_list_id: priceListId }
        : { price_list_id: priceListId, is_active: true },
      relations: {
        product_max_option: { product: true },
        unit: true,
      },
      order: { effective_from: 'DESC', id: 'DESC' },
    });

    return rows.map((row) => ({
      id: row.id,
      price_list_id: row.price_list_id,
      product_max_option_id: row.product_max_option_id,
      product_id: row.product_max_option?.product_id ?? null,
      product_name:
        row.product_max_option?.product?.name ??
        `Combination #${row.product_max_option_id}`,
      option_label: row.product_max_option?.label ?? 'Default',
      sku: row.product_max_option?.sku ?? null,
      unit_id: row.unit_id ?? null,
      unit_name: row.unit?.name ?? null,
      selling_price: roundMoney4(Number(row.selling_price) || 0),
      effective_from: row.effective_from,
      effective_to: row.effective_to ?? null,
      is_active: Boolean(row.is_active),
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at ?? new Date().toISOString()),
    }));
  }

  /**
   * Non-destructive price update: closes previous active entry for the same
   * (price_list_id, product_max_option_id, unit_id) and inserts a new effective record + audit log.
   */
  async upsertPriceListItem(
    priceListId: number,
    dto: UpsertPriceListItemDto,
    changedById?: number | null,
  ): Promise<PriceListItem> {
    const priceList = await this.priceListRepository.findOne({ where: { id: priceListId } });
    if (!priceList) {
      throw new NotFoundException(`Price list #${priceListId} not found.`);
    }

    const combo = await this.maxOptionRepository.findOne({
      where: { id: dto.product_max_option_id },
    });
    if (!combo) {
      throw new NotFoundException(
        `Product combination #${dto.product_max_option_id} not found.`,
      );
    }

    const today = getTodayDateString();
    const effectiveFrom = dto.effective_from ?? today;
    const effectiveTo = dto.effective_to ?? null;
    const unitId = dto.unit_id ?? null;

    const existingActive = await this.priceListItemRepository.find({
      where: {
        price_list_id: priceListId,
        product_max_option_id: dto.product_max_option_id,
        is_active: true,
      },
      order: { id: 'DESC' },
    });
    const matchingExisting = existingActive.filter((r) => (r.unit_id ?? null) === unitId);
    const oldPrice =
      matchingExisting[0] !== undefined
        ? roundMoney4(Number(matchingExisting[0].selling_price) || 0)
        : null;

    for (const prev of matchingExisting) {
      prev.is_active = false;
      if (!prev.effective_to) {
        prev.effective_to = effectiveFrom > prev.effective_from ? effectiveFrom : prev.effective_from;
      }
      await this.priceListItemRepository.save(prev);
    }

    const nextEntity = this.priceListItemRepository.create({
      price_list_id: priceListId,
      product_max_option_id: dto.product_max_option_id,
      unit_id: unitId,
      selling_price: roundMoney4(dto.selling_price),
      effective_from: effectiveFrom,
      effective_to: effectiveTo,
      is_active: true,
      created_by_id: changedById ?? null,
    });
    const saved = await this.priceListItemRepository.save(nextEntity);

    await this.priceAuditRepository.save(
      this.priceAuditRepository.create({
        entity_type: 'price_list_item',
        entity_id: saved.id,
        product_max_option_id: dto.product_max_option_id,
        customer_id: null,
        price_list_id: priceListId,
        unit_id: unitId,
        old_price: oldPrice,
        new_price: roundMoney4(dto.selling_price),
        reason: dto.reason ?? `Updated ${priceList.name}`,
        changed_by_id: changedById ?? null,
      }),
    );

    return saved;
  }

  async deactivatePriceListItem(itemId: number, changedById?: number | null): Promise<{ success: true }> {
    const existing = await this.priceListItemRepository.findOne({ where: { id: itemId } });
    if (!existing) {
      throw new NotFoundException(`Price list item #${itemId} not found.`);
    }
    existing.is_active = false;
    existing.effective_to = existing.effective_to ?? getTodayDateString();
    await this.priceListItemRepository.save(existing);

    await this.priceAuditRepository.save(
      this.priceAuditRepository.create({
        entity_type: 'price_list_item',
        entity_id: existing.id,
        product_max_option_id: existing.product_max_option_id,
        price_list_id: existing.price_list_id,
        unit_id: existing.unit_id ?? null,
        old_price: roundMoney4(Number(existing.selling_price) || 0),
        new_price: 0,
        reason: 'Deactivated price list entry',
        changed_by_id: changedById ?? null,
      }),
    );
    return { success: true };
  }

  async findCustomerProductPrices(
    customerId?: number,
    includeHistory = false,
  ): Promise<CustomerProductPriceResponse[]> {
    const where: Record<string, unknown> = {};
    if (customerId !== undefined) where.customer_id = customerId;
    if (!includeHistory) where.is_active = true;

    const rows = await this.customerProductPriceRepository.find({
      where,
      relations: {
        customer: true,
        product_max_option: { product: true },
        unit: true,
      },
      order: { effective_from: 'DESC', id: 'DESC' },
    });

    return rows.map((row) => ({
      id: row.id,
      customer_id: row.customer_id,
      customer_name: row.customer?.name ?? `Customer #${row.customer_id}`,
      product_max_option_id: row.product_max_option_id,
      product_id: row.product_max_option?.product_id ?? null,
      product_name:
        row.product_max_option?.product?.name ??
        `Combination #${row.product_max_option_id}`,
      option_label: row.product_max_option?.label ?? 'Default',
      sku: row.product_max_option?.sku ?? null,
      unit_id: row.unit_id ?? null,
      unit_name: row.unit?.name ?? null,
      selling_price: roundMoney4(Number(row.selling_price) || 0),
      effective_from: row.effective_from,
      effective_to: row.effective_to ?? null,
      is_active: Boolean(row.is_active),
      note: row.note ?? null,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at ?? new Date().toISOString()),
    }));
  }

  async upsertCustomerProductPrice(
    dto: UpsertCustomerProductPriceDto,
    changedById?: number | null,
  ): Promise<CustomerProductPrice> {
    const customer = await this.customerRepository.findOne({ where: { id: dto.customer_id } });
    if (!customer) {
      throw new NotFoundException(`Customer #${dto.customer_id} not found.`);
    }

    const combo = await this.maxOptionRepository.findOne({
      where: { id: dto.product_max_option_id },
    });
    if (!combo) {
      throw new NotFoundException(
        `Product combination #${dto.product_max_option_id} not found.`,
      );
    }

    const today = getTodayDateString();
    const effectiveFrom = dto.effective_from ?? today;
    const effectiveTo = dto.effective_to ?? null;
    const unitId = dto.unit_id ?? null;

    const existingActive = await this.customerProductPriceRepository.find({
      where: {
        customer_id: dto.customer_id,
        product_max_option_id: dto.product_max_option_id,
        is_active: true,
      },
      order: { id: 'DESC' },
    });
    const matchingExisting = existingActive.filter((r) => (r.unit_id ?? null) === unitId);
    const oldPrice =
      matchingExisting[0] !== undefined
        ? roundMoney4(Number(matchingExisting[0].selling_price) || 0)
        : null;

    for (const prev of matchingExisting) {
      prev.is_active = false;
      if (!prev.effective_to) {
        prev.effective_to = effectiveFrom > prev.effective_from ? effectiveFrom : prev.effective_from;
      }
      await this.customerProductPriceRepository.save(prev);
    }

    const saved = await this.customerProductPriceRepository.save(
      this.customerProductPriceRepository.create({
        customer_id: dto.customer_id,
        product_max_option_id: dto.product_max_option_id,
        unit_id: unitId,
        selling_price: roundMoney4(dto.selling_price),
        effective_from: effectiveFrom,
        effective_to: effectiveTo,
        is_active: true,
        note: dto.note ?? null,
        created_by_id: changedById ?? null,
      }),
    );

    await this.priceAuditRepository.save(
      this.priceAuditRepository.create({
        entity_type: 'customer_product_price',
        entity_id: saved.id,
        product_max_option_id: dto.product_max_option_id,
        customer_id: dto.customer_id,
        price_list_id: null,
        unit_id: unitId,
        old_price: oldPrice,
        new_price: roundMoney4(dto.selling_price),
        reason: dto.note ?? `Customer price for ${customer.name}`,
        changed_by_id: changedById ?? null,
      }),
    );

    return saved;
  }

  async deactivateCustomerProductPrice(
    id: number,
    changedById?: number | null,
  ): Promise<{ success: true }> {
    const existing = await this.customerProductPriceRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Customer product price #${id} not found.`);
    }
    existing.is_active = false;
    existing.effective_to = existing.effective_to ?? getTodayDateString();
    await this.customerProductPriceRepository.save(existing);

    await this.priceAuditRepository.save(
      this.priceAuditRepository.create({
        entity_type: 'customer_product_price',
        entity_id: existing.id,
        product_max_option_id: existing.product_max_option_id,
        customer_id: existing.customer_id,
        unit_id: existing.unit_id ?? null,
        old_price: roundMoney4(Number(existing.selling_price) || 0),
        new_price: 0,
        reason: 'Deactivated customer product price',
        changed_by_id: changedById ?? null,
      }),
    );
    return { success: true };
  }

  async findAuditLogs(limit = 100): Promise<PriceAuditLog[]> {
    return this.priceAuditRepository.find({
      order: { id: 'DESC' },
      take: Math.min(500, Math.max(1, limit)),
    });
  }

  /**
   * Resolves effective unit selling prices for a set of combinations using:
   * 1. Individual customer product price
   * 2. Customer's assigned price list (or explicit priceListId / default Retail price list)
   * 3. Product default price (legacy tier or product_max_option.total_price * conversion)
   */
  async resolveEffectivePrices(params: {
    optionIds?: number[];
    customerId?: number | null;
    priceListId?: number | null;
    customerTier?: CustomerTier;
    unitId?: number | null;
    date?: string;
  }): Promise<ResolvedUnitPrice[]> {
    const dateStr = params.date ?? getTodayDateString();
    const maxOptions = await this.maxOptionRepository.find({
      where:
        params.optionIds && params.optionIds.length > 0
          ? { id: In(params.optionIds) }
          : {},
      relations: { product: { unit_type: true }, price_tiers: true },
      order: { id: 'ASC' },
    });
    if (maxOptions.length === 0) return [];

    let activeCustomer: Customer | null = null;
    if (params.customerId) {
      activeCustomer = await this.customerRepository.findOne({
        where: { id: params.customerId },
      });
    }

    const allPriceLists = await this.priceListRepository.find();
    const byIdList = new Map(allPriceLists.map((pl) => [pl.id, pl]));
    const byCodeList = new Map(allPriceLists.map((pl) => [pl.code.toUpperCase(), pl]));

    let effectivePriceList: PriceList | null = null;
    if (params.priceListId) {
      effectivePriceList = byIdList.get(params.priceListId) ?? null;
    } else if (activeCustomer?.price_list_id) {
      effectivePriceList = byIdList.get(activeCustomer.price_list_id) ?? null;
    } else if (activeCustomer?.tier || params.customerTier) {
      const code = legacyTierToDefaultCode(activeCustomer?.tier ?? params.customerTier);
      effectivePriceList = byCodeList.get(code) ?? null;
    }
    if (!effectivePriceList) {
      effectivePriceList =
        allPriceLists.find((pl) => pl.is_default && pl.is_active) ??
        byCodeList.get('RETAIL') ??
        null;
    }

    const optionIds = maxOptions.map((o) => o.id);
    const productIds = [...new Set(maxOptions.map((o) => o.product_id))];

    const customerPrices =
      activeCustomer && optionIds.length > 0
        ? await this.customerProductPriceRepository.find({
            where: {
              customer_id: activeCustomer.id,
              product_max_option_id: In(optionIds),
              is_active: true,
            },
            order: { effective_from: 'DESC', id: 'DESC' },
          })
        : [];

    const priceListItems =
      effectivePriceList && optionIds.length > 0
        ? await this.priceListItemRepository.find({
            where: {
              price_list_id: effectivePriceList.id,
              product_max_option_id: In(optionIds),
              is_active: true,
            },
            order: { effective_from: 'DESC', id: 'DESC' },
          })
        : [];

    const productUnits =
      this.productUnitRepository && productIds.length > 0
        ? await this.productUnitRepository.find({
            where: { product_id: In(productIds), is_active: true },
            relations: { unit: true },
            order: { conversion_to_base: 'ASC', id: 'ASC' },
          })
        : [];

    const unitsByProductId = new Map<number, ProductUnit[]>();
    for (const pu of productUnits) {
      const list = unitsByProductId.get(pu.product_id) ?? [];
      list.push(pu);
      unitsByProductId.set(pu.product_id, list);
    }

    const results: ResolvedUnitPrice[] = [];

    for (const opt of maxOptions) {
      const unitMeta = extractProductUnitMeta(opt.product);
      const configuredUnits = unitsByProductId.get(opt.product_id) ?? [];

      const candidateUnits: Array<{
        unit_id: number | null;
        unit_name: string | null;
        conversion_to_base: number;
      }> =
        configuredUnits.length > 0
          ? configuredUnits.map((pu) => ({
              unit_id: pu.unit_id,
              unit_name: pu.unit?.name ?? null,
              conversion_to_base: Math.max(1, Number(pu.conversion_to_base) || 1),
            }))
          : unitMeta.items_per_unit > 1
            ? [
                {
                  unit_id: opt.product?.unit_type?.item_unit_id ?? null,
                  unit_name: unitMeta.item_unit_name,
                  conversion_to_base: 1,
                },
                {
                  unit_id: opt.product?.unit_type?.unit_name_id ?? null,
                  unit_name: unitMeta.unit_name,
                  conversion_to_base: unitMeta.items_per_unit,
                },
              ]
            : [
                {
                  unit_id: opt.product?.unit_type?.item_unit_id ?? opt.product?.unit_type?.unit_name_id ?? null,
                  unit_name: unitMeta.item_unit_name ?? unitMeta.unit_name,
                  conversion_to_base: 1,
                },
              ];

      const legacyTier =
        params.customerTier ??
        activeCustomer?.tier ??
        priceListGroupToLegacyTier(effectivePriceList?.customer_group);
      const legacyTiersMap = resolveAllPriceTiers(
        Number(opt.total_price) || 0,
        unitMeta.items_per_unit,
        opt.price_tiers ?? [],
      );
      const legacyResolved = legacyTiersMap[legacyTier];

      const filteredUnits =
        params.unitId !== undefined
          ? candidateUnits.filter((u) => u.unit_id === params.unitId)
          : candidateUnits;

      const unitsToEvaluate =
        filteredUnits.length > 0 ? filteredUnits : candidateUnits;

      for (const unit of unitsToEvaluate) {
        // Priority 1: Individual customer product price
        const custMatch = customerPrices.find(
          (cp) =>
            cp.product_max_option_id === opt.id &&
            (cp.unit_id ?? null) === (unit.unit_id ?? null) &&
            isEffectiveOnDate(cp, dateStr),
        );
        if (custMatch) {
          results.push({
            product_max_option_id: opt.id,
            unit_id: unit.unit_id,
            unit_name: unit.unit_name,
            conversion_to_base: unit.conversion_to_base,
            selling_price: roundMoney4(Number(custMatch.selling_price) || 0),
            price_source: 'customer_price',
            price_list_id: null,
            price_list_name: activeCustomer?.name ?? null,
            effective_from: custMatch.effective_from,
          });
          continue;
        }

        // Priority 2: Customer's assigned price list item
        const listMatch = priceListItems.find(
          (pli) =>
            pli.product_max_option_id === opt.id &&
            (pli.unit_id ?? null) === (unit.unit_id ?? null) &&
            isEffectiveOnDate(pli, dateStr),
        );
        if (listMatch && effectivePriceList) {
          results.push({
            product_max_option_id: opt.id,
            unit_id: unit.unit_id,
            unit_name: unit.unit_name,
            conversion_to_base: unit.conversion_to_base,
            selling_price: roundMoney4(Number(listMatch.selling_price) || 0),
            price_source: 'price_list',
            price_list_id: effectivePriceList.id,
            price_list_name: effectivePriceList.name,
            effective_from: listMatch.effective_from,
          });
          continue;
        }

        // Priority 3: Product default selling price (respecting legacy box/item tier if present)
        const fallbackPrice =
          unit.conversion_to_base === unitMeta.items_per_unit && unitMeta.items_per_unit > 1
            ? legacyResolved.box_price
            : unit.conversion_to_base === 1
              ? legacyResolved.item_price
              : roundMoney4(legacyResolved.item_price * unit.conversion_to_base);

        results.push({
          product_max_option_id: opt.id,
          unit_id: unit.unit_id,
          unit_name: unit.unit_name,
          conversion_to_base: unit.conversion_to_base,
          selling_price: fallbackPrice,
          price_source: 'product_default',
          price_list_id: effectivePriceList?.id ?? null,
          price_list_name: effectivePriceList?.name ?? null,
          effective_from: null,
        });
      }
    }

    return results;
  }
}
