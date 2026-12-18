import type { Repository } from 'typeorm';
import type { User } from './user.entity.js';
import { seedSingleUser } from './user.seed.js';

describe('seedSingleUser', () => {
  it('seeds exactly one user when the user table is empty', async () => {
    const createMock = vi.fn((data: Partial<User>) => data as User);
    const saveMock = vi.fn(async (entity: User) => Object.assign(entity, { id: 1 }));
    const countMock = vi.fn().mockResolvedValue(0);

    const repo = {
      count: countMock,
      create: createMock,
      save: saveMock,
    } as unknown as Repository<User>;

    const result = await seedSingleUser(repo);

    expect(countMock).toHaveBeenCalledOnce();
    expect(createMock).toHaveBeenCalledOnce();
    expect(saveMock).toHaveBeenCalledOnce();
    expect(result.seeded).toBe(true);
    expect(result.user).toMatchObject({
      id: 1,
      name: 'Admin User',
      username: 'admin',
      email: 'admin@example.com',
      image: null,
      role: 'admin',
      position: 1,
    });
    expect(result.user).not.toHaveProperty('password');
  });

  it('skips seeding when a user already exists', async () => {
    const createMock = vi.fn();
    const saveMock = vi.fn();
    const countMock = vi.fn().mockResolvedValue(1);

    const repo = {
      count: countMock,
      create: createMock,
      save: saveMock,
    } as unknown as Repository<User>;

    const result = await seedSingleUser(repo);

    expect(result).toEqual({
      seeded: false,
      reason: 'User table already contains data',
    });
    expect(createMock).not.toHaveBeenCalled();
    expect(saveMock).not.toHaveBeenCalled();
  });
});
