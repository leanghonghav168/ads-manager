import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { Product } from '../product/product.entity.js';
import { StockBatch } from '../product/stock-batch.entity.js';
import { OrderController } from './order.controller.js';
import { OrderItem } from './order-item.entity.js';
import { Order } from './order.entity.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem, Product, ProductMaxOption, StockBatch])],
  controllers: [OrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
