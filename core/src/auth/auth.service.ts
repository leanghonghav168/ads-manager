import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { verifyPassword } from '../common/utils/password.util.js';
import { type PublicUser, UserService } from '../user/user.service.js';
import type { JwtPayload, LoginDto } from './auth.dto.js';

export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const identifier = (dto.username ?? dto.email ?? '').trim();
    const user = await this.userService.findForLogin(identifier);

    if (!user) {
      throw new UnauthorizedException('Invalid username or password.');
    }

    const isPasswordValid = await verifyPassword(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid username or password.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };

    const expiresIn = (dto.rememberMe ? '30d' : process.env.JWT_EXPIRES_IN ?? '1d') as NonNullable<
      JwtSignOptions['expiresIn']
    >;
    const accessToken = await this.jwtService.signAsync(payload, { expiresIn });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: String(expiresIn),
      user: this.userService.toPublicUser(user),
    };
  }

  async getProfile(userId: number): Promise<PublicUser> {
    const user = await this.userService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found.');
    }
    return user;
  }
}
