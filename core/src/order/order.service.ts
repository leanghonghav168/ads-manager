import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { roundMoney } from '../product/product-max-option.service.js';
import { Product } from '../product/product.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import {
  classifyExpiry,
  getTodayDateString,
  normalizeDateOnly,
  sortBatchesFefo,
} from '../product/stock-expiry.util.js';
import type { CreateOrderDto } from './order.dto.js';
import { OrderItem } from './order-item.entity.js';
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
  unit_name: string | null;
  item_unit_name: string | null;
  items_per_unit: number;
  unit_qty: number;
  item_qty: number;
  qty: number;
  line_total: number;
}

export interface OrderResponse {
  id: number;
  order_number: string;
  customer_name: string;
  payment_method: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  note: string | null;
  created_by_id: number | null;
  created_at: string;
  items: OrderItemResponse[];
}

@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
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

  async create(dto: CreateOrderDto, createdById?: number | null): Promise<OrderResponse> {
    const optionIds = [...new Set(dto.items.map((item) => item.product_max_option_id))];

    const savedOrder = await this.dataSource.transaction(async (manager) => {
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

      const mergedByOptionId = new Map<number, number>();
      for (const item of dto.items) {
        const maxOption = maxOptionById.get(item.product_max_option_id)!;
        const product = productById.get(maxOption.product_id);
        if (!product) {
          throw new NotFoundException(`Product #${maxOption.product_id} not found.`);
        }

        const rawPerUnit = Number(product.unit_type?.item ?? 1);
        const itemsPerUnit = rawPerUnit > 1 ? Math.floor(rawPerUnit) : 1;
        const unitQtyInput = Math.max(0, Math.floor(Number(item.unit_qty ?? 0) || 0));
        const itemQtyInput = Math.max(0, Math.floor(Number(item.item_qty ?? 0) || 0));

        const resolvedQty =
          unitQtyInput > 0 || itemQtyInput > 0
            ? unitQtyInput * itemsPerUnit + itemQtyInput
            : Math.max(0, Math.floor(Number(item.qty ?? 0) || 0));

        if (resolvedQty < 1) {
          throw new BadRequestException('Order item quantity must be at least 1.');
        }

        mergedByOptionId.set(
          item.product_max_option_id,
          (mergedByOptionId.get(item.product_max_option_id) ?? 0) + resolvedQty,
        );
      }

      let subtotal = 0;
      const today = getTodayDateString();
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

      const orderItems: OrderItem[] = [];
      const updatedMaxOptions: ProductMaxOption[] = [];
      const updatedBatches: StockBatch[] = [];

      for (const [optionId, qty] of mergedByOptionId.entries()) {
        const maxOption = maxOptionById.get(optionId)!;
        const product = productById.get(maxOption.product_id)!;
        if (!product.on_sell) {
          throw new BadRequestException(
            `Product "${product.name}" is currently not available for sale.`,
          );
        }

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

        if (sellableStock < qty) {
          if (totalStock >= qty && expiredQty > 0) {
            throw new BadRequestException(
              `Cannot sell "${product.name} (${maxOption.label})": ${expiredQty} unit(s) expired. Sellable stock: ${sellableStock}, requested: ${qty}.`,
            );
          }
          throw new BadRequestException(
            `Insufficient stock for "${product.name} (${maxOption.label})" (available: ${sellableStock}, requested: ${qty}).`,
          );
        }

        const fefoBatches = sortBatchesFefo(sellableRawBatches);
        let remainingToDeduct = qty;
        const batchAllocations: Array<{ batch_id: number; qty: number }> = [];
        for (const batch of fefoBatches) {
          if (remainingToDeduct <= 0) break;
          const avail = Math.max(0, Number(batch.qty_remaining) || 0);
          if (avail <= 0) continue;
          const take = Math.min(avail, remainingToDeduct);
          batch.qty_remaining = avail - take;
          remainingToDeduct -= take;
          batchAllocations.push({ batch_id: batch.id, qty: take });
          updatedBatches.push(batch);
        }

        maxOption.stock = totalStock - qty;
        updatedMaxOptions.push(maxOption);

        const rawPerUnit = Number(product.unit_type?.item ?? 1);
        const itemsPerUnit = rawPerUnit > 1 ? Math.floor(rawPerUnit) : 1;
        const unitQty = itemsPerUnit > 1 ? Math.floor(qty / itemsPerUnit) : 0;
        const itemQty = itemsPerUnit > 1 ? qty % itemsPerUnit : qty;

        const unitPrice = roundMoney(Number(maxOption.total_price) || 0);
        const lineTotal = roundMoney(unitPrice * qty);
        subtotal = roundMoney(subtotal + lineTotal);

        orderItems.push(
          manager.create(OrderItem, {
            product_id: product.id,
            product_max_option_id: maxOption.id,
            product_name: product.name,
            product_image: product.image ?? null,
            option_label: maxOption.label || 'Default',
            sku: maxOption.sku ?? null,
            unit_price: unitPrice,
            unit_name: product.unit_type?.name ?? null,
            item_unit_name: product.unit_type?.item_name ?? null,
            items_per_unit: itemsPerUnit,
            unit_qty: unitQty,
            item_qty: itemQty,
            qty,
            line_total: lineTotal,
            batch_allocations: batchAllocations.length > 0 ? batchAllocations : null,
          }),
        );
      }

      await manager.save(ProductMaxOption, updatedMaxOptions);
      if (updatedBatches.length > 0) {
        await manager.save(StockBatch, updatedBatches);
      }

      const discount = roundMoney(Math.min(Math.max(0, Number(dto.discount) || 0), subtotal));
      const total = roundMoney(Math.max(0, subtotal - discount));

      const orderEntity = manager.create(Order, {
        order_number: `TMP-${randomUUID()}`,
        customer_name: dto.customer_name || 'Walk-in Customer',
        payment_method: dto.payment_method,
        status: 'completed',
        subtotal,
        discount,
        total,
        note: dto.note ?? null,
        created_by_id: createdById ?? null,
        items: orderItems,
      });

      const inserted = await manager.save(Order, orderEntity);
      inserted.order_number = `ORD-${String(inserted.id).padStart(5, '0')}`;
      return manager.save(Order, inserted);
    });

    return (await this.findById(savedOrder.id)) ?? this.toResponse(savedOrder);
  }

  async cancel(id: number): Promise<OrderResponse> {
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
        const restoredBatches: StockBatch[] = [];

        for (const item of order.items ?? []) {
          if (item.product_max_option_id === null) continue;
          const target = maxOptionById.get(item.product_max_option_id);
          if (target) {
            target.stock = (Number(target.stock) || 0) + (Number(item.qty) || 0);
          }
          for (const alloc of item.batch_allocations ?? []) {
            const batch = batchById.get(alloc.batch_id);
            if (batch) {
              batch.qty_remaining = (Number(batch.qty_remaining) || 0) + (Number(alloc.qty) || 0);
              if (!restoredBatches.includes(batch)) {
                restoredBatches.push(batch);
              }
            }
          }
        }

        await manager.save(ProductMaxOption, maxOptions);
        if (restoredBatches.length > 0) {
          await manager.save(StockBatch, restoredBatches);
        }
      }

      order.status = 'cancelled';
      return manager.save(Order, order);
    });

    return (await this.findById(updatedOrder.id)) ?? this.toResponse(updatedOrder);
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
        unit_name: item.unit_name ?? null,
        item_unit_name: item.item_unit_name ?? null,
        items_per_unit: Number(item.items_per_unit) || 1,
        unit_qty: Number(item.unit_qty) || 0,
        item_qty: Number(item.item_qty) || 0,
        qty: Number(item.qty) || 0,
        line_total: roundMoney(Number(item.line_total) || 0),
      }));

    return {
      id: order.id,
      order_number: order.order_number,
      customer_name: order.customer_name,
      payment_method: order.payment_method,
      status: order.status,
      subtotal: roundMoney(Number(order.subtotal) || 0),
      discount: roundMoney(Number(order.discount) || 0),
      total: roundMoney(Number(order.total) || 0),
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
