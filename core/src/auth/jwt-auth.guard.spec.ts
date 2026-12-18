import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard.js';

describe('JwtAuthGuard', () => {
  const createContext = (authHeader?: string): { context: ExecutionContext; request: AuthenticatedRequest } => {
    const request = {
      headers: authHeader ? { authorization: authHeader } : {},
    } as AuthenticatedRequest;

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return { context, request };
  };

  it('attaches verified JWT payload to request.user', async () => {
    const payload = { sub: 1, username: 'admin', email: 'admin@example.com', role: 'admin' };
    const jwtService = {
      verifyAsync: vi.fn().mockResolvedValue(payload),
    } as unknown as JwtService;

    const guard = new JwtAuthGuard(jwtService);
    const { context, request } = createContext('Bearer valid.token');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(payload);
  });

  it('throws UnauthorizedException when token is missing', async () => {
    const jwtService = {
      verifyAsync: vi.fn(),
    } as unknown as JwtService;

    const guard = new JwtAuthGuard(jwtService);
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when token verification fails', async () => {
    const jwtService = {
      verifyAsync: vi.fn().mockRejectedValue(new Error('invalid signature')),
    } as unknown as JwtService;

    const guard = new JwtAuthGuard(jwtService);
    const { context } = createContext('Bearer bad.token');

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });
});
