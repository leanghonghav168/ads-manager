import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CustomerTier } from '../common/numeric.util.js';
import { roundMoney } from '../common/numeric.util.js';
import { Order } from '../order/order.entity.js';
import { PriceList } from '../pricing/price-list.entity.js';
import {
  legacyTierToDefaultCode,
  priceListGroupToLegacyTier,
} from '../pricing/pricing.service.js';
import type { CreateCustomerDto, UpdateCustomerDto } from './customer.dto.js';
import { Customer } from './customer.entity.js';

export interface CustomerResponse {
  id: number;
  name: string;
  phone: string | null;
  tier: CustomerTier;
  price_list_id: number | null;
  price_list_name: string | null;
  allow_negative_stock: boolean;
  note: string | null;
  is_active: boolean;
  orders_count: number;
  total_spent: number;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class CustomerService {
  constructor(
    @InjectRepository(Customer)
    private readonly customerRepository: Repository<Customer>,
    @Optional()
    @InjectRepository(Order)
    private readonly orderRepository?: Repository<Order>,
    @Optional()
    @InjectRepository(PriceList)
    private readonly priceListRepository?: Repository<PriceList>,
  ) {}

  async findAll(): Promise<CustomerResponse[]> {
    const customers = await this.customerRepository.find({
      relations: { price_list: true },
      order: { id: 'DESC' },
    });
    const statsByCustomerId = await this.loadOrderStatsMap();
    return customers.map((customer) =>
      this.toResponse(customer, statsByCustomerId.get(customer.id)),
    );
  }

  async findById(id: number): Promise<CustomerResponse | null> {
    const customer = await this.customerRepository.findOne({
      where: { id },
      relations: { price_list: true },
    });
    if (!customer) return null;
    const statsByCustomerId = await this.loadOrderStatsMap(id);
    return this.toResponse(customer, statsByCustomerId.get(customer.id));
  }

  private async resolvePriceListAndTier(
    tierInput?: CustomerTier,
    priceListIdInput?: number | null,
  ): Promise<{ tier: CustomerTier; priceListId: number | null; priceList: PriceList | null }> {
    let tier: CustomerTier = tierInput ?? 'normal';
    let priceListId: number | null = priceListIdInput ?? null;
    let priceList: PriceList | null = null;

    if (this.priceListRepository) {
      if (priceListId) {
        priceList = await this.priceListRepository.findOne({ where: { id: priceListId } });
        if (priceList) {
          tier = priceListGroupToLegacyTier(priceList.customer_group);
        } else {
          priceListId = null;
        }
      } else {
        const targetCode = legacyTierToDefaultCode(tier);
        priceList = await this.priceListRepository.findOne({ where: { code: targetCode } });
        if (priceList) {
          priceListId = priceList.id;
        }
      }
    }

    return { tier, priceListId, priceList };
  }

  async create(dto: CreateCustomerDto): Promise<CustomerResponse> {
    const { tier, priceListId, priceList } = await this.resolvePriceListAndTier(
      dto.tier,
      dto.price_list_id,
    );

    const entity = this.customerRepository.create({
      name: dto.name.trim(),
      phone: dto.phone ?? null,
      tier,
      price_list_id: priceListId,
      allow_negative_stock: dto.allow_negative_stock ?? false,
      note: dto.note ?? null,
      is_active: dto.is_active ?? true,
    });
    const saved = await this.customerRepository.save(entity);
    if (priceList) saved.price_list = priceList;
    return this.toResponse(saved, { orders_count: 0, total_spent: 0 });
  }

  async update(id: number, dto: UpdateCustomerDto): Promise<CustomerResponse> {
    const existing = await this.customerRepository.findOne({
      where: { id },
      relations: { price_list: true },
    });
    if (!existing) {
      throw new NotFoundException(`Customer #${id} not found.`);
    }

    if (dto.name !== undefined) existing.name = dto.name.trim();
    if (dto.phone !== undefined) existing.phone = dto.phone;
    if (dto.tier !== undefined || dto.price_list_id !== undefined) {
      const nextPriceListId =
        dto.price_list_id !== undefined
          ? dto.price_list_id
          : dto.tier !== undefined
            ? null
            : existing.price_list_id;
      const resolved = await this.resolvePriceListAndTier(
        dto.tier ?? existing.tier,
        nextPriceListId,
      );
      existing.tier = resolved.tier;
      existing.price_list_id = resolved.priceListId;
      existing.price_list = resolved.priceList;
    }
    if (dto.allow_negative_stock !== undefined) {
      existing.allow_negative_stock = dto.allow_negative_stock;
    }
    if (dto.note !== undefined) existing.note = dto.note;
    if (dto.is_active !== undefined) existing.is_active = dto.is_active;

    const saved = await this.customerRepository.save(existing);
    const statsByCustomerId = await this.loadOrderStatsMap(id);
    return this.toResponse(saved, statsByCustomerId.get(id));
  }

  async toggleActive(id: number): Promise<CustomerResponse> {
    const existing = await this.customerRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Customer #${id} not found.`);
    }
    existing.is_active = !existing.is_active;
    const saved = await this.customerRepository.save(existing);
    const statsByCustomerId = await this.loadOrderStatsMap(id);
    return this.toResponse(saved, statsByCustomerId.get(id));
  }

  async remove(id: number): Promise<{ success: true }> {
    const existing = await this.customerRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Customer #${id} not found.`);
    }
    await this.customerRepository.remove(existing);
    return { success: true };
  }

  private async loadOrderStatsMap(
    onlyCustomerId?: number,
  ): Promise<Map<number, { orders_count: number; total_spent: number }>> {
    const map = new Map<number, { orders_count: number; total_spent: number }>();
    if (!this.orderRepository) return map;

    const orders = await this.orderRepository.find({
      where:
        onlyCustomerId !== undefined
          ? { customer_id: onlyCustomerId, status: 'completed' }
          : { status: 'completed' },
      select: { id: true, customer_id: true, total: true },
    });

    for (const order of orders) {
      if (!order.customer_id) continue;
      const cur = map.get(order.customer_id) ?? { orders_count: 0, total_spent: 0 };
      cur.orders_count += 1;
      cur.total_spent = roundMoney(cur.total_spent + (Number(order.total) || 0));
      map.set(order.customer_id, cur);
    }

    return map;
  }

  toResponse(
    customer: Customer,
    stats?: { orders_count: number; total_spent: number },
  ): CustomerResponse {
    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone ?? null,
      tier: customer.tier || 'normal',
      price_list_id: customer.price_list_id ?? null,
      price_list_name: customer.price_list?.name ?? null,
      allow_negative_stock: Boolean(customer.allow_negative_stock),
      note: customer.note ?? null,
      is_active: Boolean(customer.is_active),
      orders_count: stats?.orders_count ?? 0,
      total_spent: roundMoney(stats?.total_spent ?? 0),
      created_at:
        customer.created_at instanceof Date
          ? customer.created_at.toISOString()
          : String(customer.created_at ?? new Date().toISOString()),
      updated_at:
        customer.updated_at instanceof Date
          ? customer.updated_at.toISOString()
          : String(customer.updated_at ?? new Date().toISOString()),
    };
  }
}
