import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { type CreateOrderDto, createOrderSchema } from './order.dto.js';
import {
  type OrderResponse,
  OrderService,
  type ProfitReportResponse,
} from './order.service.js';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Get()
  async findAll(): Promise<{ orders: OrderResponse[] }> {
    const orders = await this.orderService.findAll();
    return { orders };
  }

  @Get('reports/profit')
  async profitReport(
    @Query('days') days?: string,
  ): Promise<ProfitReportResponse> {
    return this.orderService.getProfitReport(days);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ order: OrderResponse }> {
    const order = await this.orderService.findById(id);
    if (!order) {
      throw new NotFoundException(`Order #${id} not found.`);
    }
    return { order };
  }

  @Post()
  async create(
    @Body({ schema: createOrderSchema }) body: CreateOrderDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ order: OrderResponse }> {
    const order = await this.orderService.create(
      body,
      request.user?.sub ?? null,
      request.user?.role ?? 'admin',
    );
    return { order };
  }

  @Patch(':id/cancel')
  async cancel(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ order: OrderResponse }> {
    const order = await this.orderService.cancel(id, request.user?.sub ?? null);
    return { order };
  }
}
