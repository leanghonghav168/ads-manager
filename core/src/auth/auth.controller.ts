import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { PublicUser } from '../user/user.service.js';
import { type LoginDto, loginSchema } from './auth.dto.js';
import { AuthService, type LoginResponse } from './auth.service.js';
import { type AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body({ schema: loginSchema }) body: LoginDto): Promise<LoginResponse> {
    return this.authService.login(body);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Req() request: AuthenticatedRequest): Promise<{ user: PublicUser }> {
    const userId = request.user?.sub;
    if (!userId) {
      throw new UnauthorizedException('Invalid token payload.');
    }

    const user = await this.authService.getProfile(userId);
    return { user };
  }
}
