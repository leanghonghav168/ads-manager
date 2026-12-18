import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hashPassword } from '../common/utils/password.util.js';
import type { User } from '../user/user.entity.js';
import { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let authService: AuthService;
  let userService: {
    findForLogin: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    toPublicUser: ReturnType<typeof vi.fn>;
  };
  let jwtService: {
    signAsync: ReturnType<typeof vi.fn>;
  };

  const makeMockUser = async (): Promise<User> => ({
    id: 1,
    name: 'Admin User',
    username: 'admin',
    email: 'admin@example.com',
    image: null,
    role: 'admin',
    position: 1,
    password: await hashPassword('admin123'),
  });

  beforeEach(() => {
    userService = {
      findForLogin: vi.fn(),
      findById: vi.fn(),
      toPublicUser: vi.fn((user: User) => ({
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        image: user.image,
        role: user.role,
        position: user.position,
      })),
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('signed.jwt.token'),
    };

    authService = new AuthService(
      userService as unknown as UserService,
      jwtService as unknown as JwtService,
    );
  });

  it('signs a JWT token and returns public user data on valid credentials', async () => {
    const user = await makeMockUser();
    userService.findForLogin.mockResolvedValue(user);

    const result = await authService.login({ username: 'admin', password: 'admin123' });

    expect(userService.findForLogin).toHaveBeenCalledWith('admin');
    expect(jwtService.signAsync).toHaveBeenCalledWith(
      {
        sub: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin',
      },
      { expiresIn: '1d' },
    );
    expect(result).toEqual({
      access_token: 'signed.jwt.token',
      token_type: 'Bearer',
      expires_in: '1d',
      user: {
        id: 1,
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
        image: null,
        role: 'admin',
        position: 1,
      },
    });
  });

  it('uses 30d expiration when rememberMe is true', async () => {
    const user = await makeMockUser();
    userService.findForLogin.mockResolvedValue(user);

    const result = await authService.login({
      username: 'admin',
      password: 'admin123',
      rememberMe: true,
    });

    expect(jwtService.signAsync).toHaveBeenCalledWith(expect.any(Object), { expiresIn: '30d' });
    expect(result.expires_in).toBe('30d');
  });

  it('throws UnauthorizedException when password is invalid', async () => {
    const user = await makeMockUser();
    userService.findForLogin.mockResolvedValue(user);

    await expect(
      authService.login({ username: 'admin', password: 'wrong-password' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when user does not exist', async () => {
    userService.findForLogin.mockResolvedValue(null);

    await expect(
      authService.login({ username: 'unknown', password: 'admin123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('returns profile for a valid user id', async () => {
    const publicUser = {
      id: 1,
      name: 'Admin User',
      username: 'admin',
      email: 'admin@example.com',
      image: null,
      role: 'admin',
      position: 1,
    };
    userService.findById.mockResolvedValue(publicUser);

    await expect(authService.getProfile(1)).resolves.toEqual(publicUser);
  });
});
