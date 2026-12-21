import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  FacebookLiveService,
  type FacebookWebhookPayload,
} from './facebook-live.service.js';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

@Controller('webhooks/facebook')
export class FacebookWebhookController {
  constructor(private readonly liveService: FacebookLiveService) {}

  @Get()
  @Header('Content-Type', 'text/plain')
  verify(
    @Query('hub.mode') mode?: string,
    @Query('hub.verify_token') verifyToken?: string,
    @Query('hub.challenge') challenge?: string,
  ): string {
    return this.liveService.verifyWebhookSubscription(mode, verifyToken, challenge);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async receiveEvent(
    @Headers('x-hub-signature-256') signature: string | undefined,
    @Req() request: RawBodyRequest,
    @Body() payload: FacebookWebhookPayload,
  ): Promise<{ received: true; processed_events: number }> {
    return this.liveService.handleWebhookPayload(signature, request.rawBody, payload);
  }
}
