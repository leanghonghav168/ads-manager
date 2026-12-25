import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { CustomerTier } from '../common/numeric.util.js';
import type { CustomerProductPrice } from './customer-product-price.entity.js';
import type { PriceAuditLog } from './price-audit-log.entity.js';
import type { PriceListItem } from './price-list-item.entity.js';
import type { PriceList } from './price-list.entity.js';
import {
  type CreatePriceListDto,
  createPriceListSchema,
  type ResolveCatalogPricesDto,
  resolveCatalogPricesSchema,
  type UpdatePriceListDto,
  updatePriceListSchema,
  type UpsertCustomerProductPriceDto,
  upsertCustomerProductPriceSchema,
  type UpsertPriceListItemDto,
  upsertPriceListItemSchema,
} from './pricing.dto.js';
import {
  type CustomerProductPriceResponse,
  type PriceListItemResponse,
  PricingService,
  type ResolvedUnitPrice,
} from './pricing.service.js';

@Controller('pricing')
@UseGuards(JwtAuthGuard)
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Get('price-lists')
  async findAllPriceLists(): Promise<{ price_lists: PriceList[] }> {
    const price_lists = await this.pricingService.findAllPriceLists();
    return { price_lists };
  }

  @Post('price-lists')
  async createPriceList(
    @Body({ schema: createPriceListSchema }) body: CreatePriceListDto,
  ): Promise<{ price_list: PriceList }> {
    const price_list = await this.pricingService.createPriceList(body);
    return { price_list };
  }

  @Patch('price-lists/:id')
  async updatePriceList(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updatePriceListSchema }) body: UpdatePriceListDto,
  ): Promise<{ price_list: PriceList }> {
    const price_list = await this.pricingService.updatePriceList(id, body);
    return { price_list };
  }

  @Delete('price-lists/:id')
  async deletePriceList(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ success: true }> {
    return this.pricingService.deletePriceList(id);
  }

  @Get('price-lists/:id/items')
  async findPriceListItems(
    @Param('id', ParseIntPipe) id: number,
    @Query('history') history?: string,
  ): Promise<{ items: PriceListItemResponse[] }> {
    const items = await this.pricingService.findPriceListItems(
      id,
      history === 'true' || history === '1',
    );
    return { items };
  }

  @Post('price-lists/:id/items')
  async upsertPriceListItem(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: upsertPriceListItemSchema }) body: UpsertPriceListItemDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ item: PriceListItem }> {
    const item = await this.pricingService.upsertPriceListItem(
      id,
      body,
      req.user?.sub ?? null,
    );
    return { item };
  }

  @Delete('price-list-items/:itemId')
  async deactivatePriceListItem(
    @Param('itemId', ParseIntPipe) itemId: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ success: true }> {
    return this.pricingService.deactivatePriceListItem(itemId, req.user?.sub ?? null);
  }

  @Get('customer-prices')
  async findCustomerPrices(
    @Query('customer_id') customerIdParam?: string,
    @Query('history') history?: string,
  ): Promise<{ items: CustomerProductPriceResponse[] }> {
    const customerId =
      customerIdParam && customerIdParam !== ''
        ? Number.parseInt(customerIdParam, 10)
        : undefined;
    const validCustomerId =
      customerId !== undefined && Number.isInteger(customerId) && customerId > 0
        ? customerId
        : undefined;
    const items = await this.pricingService.findCustomerProductPrices(
      validCustomerId,
      history === 'true' || history === '1',
    );
    return { items };
  }

  @Post('customer-prices')
  async upsertCustomerPrice(
    @Body({ schema: upsertCustomerProductPriceSchema })
    body: UpsertCustomerProductPriceDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ item: CustomerProductPrice }> {
    const item = await this.pricingService.upsertCustomerProductPrice(
      body,
      req.user?.sub ?? null,
    );
    return { item };
  }

  @Delete('customer-prices/:id')
  async deactivateCustomerPrice(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ success: true }> {
    return this.pricingService.deactivateCustomerProductPrice(id, req.user?.sub ?? null);
  }

  @Post('resolve')
  async resolvePrices(
    @Body({ schema: resolveCatalogPricesSchema }) body: ResolveCatalogPricesDto,
    @Query('customer_tier') customerTier?: CustomerTier,
  ): Promise<{ prices: ResolvedUnitPrice[] }> {
    const prices = await this.pricingService.resolveEffectivePrices({
      optionIds: body.product_max_option_ids,
      customerId: body.customer_id,
      priceListId: body.price_list_id,
      customerTier,
      unitId: body.unit_id,
      date: body.date,
    });
    return { prices };
  }

  @Get('audit-logs')
  async findAuditLogs(
    @Query('limit') limitParam?: string,
  ): Promise<{ logs: PriceAuditLog[] }> {
    const limit = limitParam ? Number.parseInt(limitParam, 10) : 100;
    const logs = await this.pricingService.findAuditLogs(
      Number.isFinite(limit) ? limit : 100,
    );
    return { logs };
  }
}
