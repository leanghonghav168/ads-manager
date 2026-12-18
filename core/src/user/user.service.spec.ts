import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { User } from './user.entity.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  const createRepoMock = () => {
    const qb = {
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orWhere: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };

    const repo = {
      find: vi.fn().mockResolvedValue([]),
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((data: Partial<User>) => data as User),
      save: vi.fn(async (entity: User) => Object.assign(entity, { id: entity.id ?? 2 })),
      remove: vi.fn(async (entity: User) => entity),
      createQueryBuilder: vi.fn(() => qb),
    };

    return { repo: repo as unknown as Repository<User>, mocks: repo, qb };
  };

  it('creates a user with hashed password, role, position, and base64 image', async () => {
    const { repo, mocks } = createRepoMock();
    const service = new UserService(repo);

    const created = await service.create({
      name: 'Dev User',
      username: 'devuser',
      email: 'DEV@example.com',
      password: 'secret123',
      image: 'data:image/png;base64,abc',
      role: 'developer',
      position: 2,
    });

    expect(mocks.save).toHaveBeenCalledOnce();
    expect(created).toEqual({
      id: 2,
      name: 'Dev User',
      username: 'devuser',
      email: 'dev@example.com',
      image: 'data:image/png;base64,abc',
      role: 'developer',
      position: 2,
    });
    expect(created).not.toHaveProperty('password');
  });

  it('throws ConflictException when username already exists', async () => {
    const { repo, qb } = createRepoMock();
    qb.getOne.mockResolvedValue({ id: 1, username: 'admin', email: 'admin@example.com' });
    const service = new UserService(repo);

    await expect(
      service.create({
        name: 'Another Admin',
        username: 'admin',
        email: 'other@example.com',
        password: 'secret123',
        role: 'admin',
        position: 2,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates user fields and keeps password unchanged when omitted', async () => {
    const { repo, mocks } = createRepoMock();
    const existing: User = {
      id: 2,
      name: 'Old Name',
      username: 'client1',
      email: 'client1@example.com',
      image: null,
      role: 'client',
      position: 3,
      password: 'salt:hashedpassword',
    };
    mocks.findOne.mockResolvedValue(existing);
    const service = new UserService(repo);

    const updated = await service.update(2, {
      name: 'New Name',
      role: 'admin',
      position: 1,
      image: 'data:image/jpeg;base64,xyz',
    });

    expect(existing.password).toBe('salt:hashedpassword');
    expect(updated).toEqual({
      id: 2,
      name: 'New Name',
      username: 'client1',
      email: 'client1@example.com',
      image: 'data:image/jpeg;base64,xyz',
      role: 'admin',
      position: 1,
    });
  });

  it('prevents deleting the currently logged-in user and throws NotFoundException for missing users', async () => {
    const { repo, mocks } = createRepoMock();
    const service = new UserService(repo);

    await expect(service.remove(1, 1)).rejects.toThrow(BadRequestException);

    mocks.findOne.mockResolvedValue(null);
    await expect(service.remove(99, 1)).rejects.toThrow(NotFoundException);
  });
});
