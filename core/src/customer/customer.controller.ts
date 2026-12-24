import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type CreateCustomerDto,
  createCustomerSchema,
  type UpdateCustomerDto,
  updateCustomerSchema,
} from './customer.dto.js';
import { type CustomerResponse, CustomerService } from './customer.service.js';

@Controller('customers')
@UseGuards(JwtAuthGuard)
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get()
  async findAll(): Promise<{ customers: CustomerResponse[] }> {
    const customers = await this.customerService.findAll();
    return { customers };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ customer: CustomerResponse }> {
    const customer = await this.customerService.findById(id);
    if (!customer) {
      throw new NotFoundException(`Customer #${id} not found.`);
    }
    return { customer };
  }

  @Post()
  async create(
    @Body({ schema: createCustomerSchema }) body: CreateCustomerDto,
  ): Promise<{ customer: CustomerResponse }> {
    const customer = await this.customerService.create(body);
    return { customer };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateCustomerSchema }) body: UpdateCustomerDto,
  ): Promise<{ customer: CustomerResponse }> {
    const customer = await this.customerService.update(id, body);
    return { customer };
  }

  @Patch(':id/toggle')
  async toggleActive(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ customer: CustomerResponse }> {
    const customer = await this.customerService.toggleActive(id);
    return { customer };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.customerService.remove(id);
  }
}
