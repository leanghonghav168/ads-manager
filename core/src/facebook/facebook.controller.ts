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
  type CreateFacebookSettingDto,
  createFacebookSettingSchema,
  type DiscoverFacebookPagesDto,
  discoverFacebookPagesSchema,
  type GenerateLongLivedFacebookTokenDto,
  generateLongLivedFacebookTokenSchema,
  type RenewFacebookTokenDto,
  renewFacebookTokenSchema,
  type SendFacebookTestPostDto,
  sendFacebookTestPostSchema,
  type TestFacebookConnectionDto,
  testFacebookConnectionSchema,
  type UpdateFacebookSettingDto,
  updateFacebookSettingSchema,
} from './facebook.dto.js';
import {
  type DiscoveredFacebookPage,
  type FacebookSettingResponse,
  type FacebookVerificationResult,
  type LongLivedFacebookTokenResult,
  type RenewFacebookTokenResult,
  FacebookService,
} from './facebook.service.js';

@Controller('settings/facebook')
@UseGuards(JwtAuthGuard)
export class FacebookController {
  constructor(private readonly facebookService: FacebookService) {}

  @Get()
  async findAll(): Promise<{ settings: FacebookSettingResponse[] }> {
    const settings = await this.facebookService.findAll();
    return { settings };
  }

  @Post('test-connection')
  async testUnsavedConnection(
    @Body({ schema: testFacebookConnectionSchema }) body: TestFacebookConnectionDto,
  ): Promise<{ verification: FacebookVerificationResult }> {
    const verification = await this.facebookService.verifyCredentials(
      body.page_id,
      body.page_access_token,
      body.graph_api_version,
    );
    return { verification };
  }

  @Post('discover-pages')
  async discoverPages(
    @Body({ schema: discoverFacebookPagesSchema }) body: DiscoverFacebookPagesDto,
  ): Promise<{ pages: DiscoveredFacebookPage[] }> {
    const pages = await this.facebookService.discoverPages(
      body.access_token,
      body.graph_api_version,
    );
    return { pages };
  }

  @Post('generate-long-lived-token')
  async generateLongLivedToken(
    @Body({ schema: generateLongLivedFacebookTokenSchema })
    body: GenerateLongLivedFacebookTokenDto,
  ): Promise<LongLivedFacebookTokenResult> {
    return this.facebookService.generateLongLivedPageTokens(body);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: FacebookSettingResponse }> {
    const setting = await this.facebookService.findById(id);
    if (!setting) {
      throw new NotFoundException(`Facebook Page setting #${id} not found.`);
    }
    return { setting };
  }

  @Post()
  async create(
    @Body({ schema: createFacebookSettingSchema }) body: CreateFacebookSettingDto,
  ): Promise<{ setting: FacebookSettingResponse }> {
    const setting = await this.facebookService.create(body);
    return { setting };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateFacebookSettingSchema }) body: UpdateFacebookSettingDto,
  ): Promise<{ setting: FacebookSettingResponse }> {
    const setting = await this.facebookService.update(id, body);
    return { setting };
  }

  @Patch(':id/toggle-active')
  async toggleActive(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: FacebookSettingResponse }> {
    const setting = await this.facebookService.toggleActive(id);
    return { setting };
  }

  @Patch(':id/set-default')
  async setDefault(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: FacebookSettingResponse }> {
    const setting = await this.facebookService.setDefault(id);
    return { setting };
  }

  @Post(':id/test')
  async testSavedConnection(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ setting: FacebookSettingResponse; verification: FacebookVerificationResult }> {
    return this.facebookService.testSavedConnection(id);
  }

  @Post(':id/renew-token')
  async renewToken(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: renewFacebookTokenSchema }) body: RenewFacebookTokenDto,
  ): Promise<RenewFacebookTokenResult> {
    return this.facebookService.renewToken(id, body);
  }

  @Post(':id/send-test')
  async sendTestPost(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: sendFacebookTestPostSchema }) body: SendFacebookTestPostDto,
  ): Promise<{ ok: true; post_id: string; setting: FacebookSettingResponse }> {
    return this.facebookService.sendTestPost(id, body?.message, body?.link);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<{ success: true }> {
    return this.facebookService.remove(id);
  }
}
