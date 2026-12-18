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
  type CreateTelegramSettingDto,
  createTelegramSettingSchema,
  type SendTelegramTestMessageDto,
  sendTelegramTestMessageSchema,
  type TestTelegramConnectionDto,
  testTelegramConnectionSchema,
  type UpdateTelegramSettingDto,
  updateTelegramSettingSchema,
} from './telegram.dto.js';
import {
  type TelegramSettingResponse,
  type TelegramVerificationResult,
  TelegramService,
} from './telegram.service.js';

@Controller('settings/telegram')
@UseGuards(JwtAuthGuard)
export class TelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Get()
  async findAll(): Promise<{ settings: TelegramSettingResponse[] }> {
    const settings = await this.telegramService.findAll();
    return { settings };
  }

  @Post('test-connection')
  async testUnsavedConnection(
    @Body({ schema: testTelegramConnectionSchema }) body: TestTelegramConnectionDto,
  ): Promise<{ verification: TelegramVerificationResult }> {
    const verification = await this.telegramService.verifyCredentials(
      body.bot_token,
      body.channel_id,
    );
    return { verification };
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: TelegramSettingResponse }> {
    const setting = await this.telegramService.findById(id);
    if (!setting) {
      throw new NotFoundException(`Telegram setting #${id} not found.`);
    }
    return { setting };
  }

  @Post()
  async create(
    @Body({ schema: createTelegramSettingSchema }) body: CreateTelegramSettingDto,
  ): Promise<{ setting: TelegramSettingResponse }> {
    const setting = await this.telegramService.create(body);
    return { setting };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateTelegramSettingSchema }) body: UpdateTelegramSettingDto,
  ): Promise<{ setting: TelegramSettingResponse }> {
    const setting = await this.telegramService.update(id, body);
    return { setting };
  }

  @Patch(':id/toggle-active')
  async toggleActive(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: TelegramSettingResponse }> {
    const setting = await this.telegramService.toggleActive(id);
    return { setting };
  }

  @Patch(':id/set-default')
  async setDefault(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: TelegramSettingResponse }> {
    const setting = await this.telegramService.setDefault(id);
    return { setting };
  }

  @Post(':id/test')
  async testSavedConnection(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: TelegramSettingResponse; verification: TelegramVerificationResult }> {
    return this.telegramService.testSavedConnection(id);
  }

  @Post(':id/send-test')
  async sendTestMessage(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: sendTelegramTestMessageSchema }) body: SendTelegramTestMessageDto,
  ): Promise<{ ok: true; message_id: number; setting: TelegramSettingResponse }> {
    return this.telegramService.sendTestMessage(id, body?.message);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.telegramService.remove(id);
  }
}
