import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { hashPassword } from '../common/utils/password.util.js';
import { parsePositionCode, USER_ROLES, type UserRole } from './user.constants.js';
import { User } from './user.entity.js';

export interface SeedUserResult {
  seeded: boolean;
  user?: Omit<User, 'password'>;
  reason?: string;
}

function parseSeedRole(value: string | undefined): UserRole {
  if (value && (USER_ROLES as readonly string[]).includes(value)) {
    return value as UserRole;
  }
  return 'admin';
}

export async function seedSingleUser(
  userRepository: Repository<User>,
  logger?: Logger,
): Promise<SeedUserResult> {
  const existingCount = await userRepository.count();
  if (existingCount > 0) {
    logger?.log('Skipping user seed: user table already has an entry.');
    return {
      seeded: false,
      reason: 'User table already contains data',
    };
  }

  const passwordHash = await hashPassword(process.env.SEED_ADMIN_PASSWORD ?? 'admin123');
  const seedUser = userRepository.create({
    name: process.env.SEED_ADMIN_NAME ?? 'Admin User',
    username: process.env.SEED_ADMIN_USERNAME ?? 'admin',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com',
    image: null,
    role: parseSeedRole(process.env.SEED_ADMIN_ROLE),
    position: parsePositionCode(process.env.SEED_ADMIN_POSITION, 1),
    password: passwordHash,
  });

  const saved = await userRepository.save(seedUser);
  const { password: _password, ...publicUser } = saved;

  logger?.log(`Seeded single user "${publicUser.username}" (${publicUser.email}).`);
  return {
    seeded: true,
    user: publicUser,
  };
}

@Injectable()
export class UserSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UserSeedService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NODE_ENV === 'test' || process.env.SKIP_SEED === 'true') {
      return;
    }

    await seedSingleUser(this.userRepository, this.logger);
  }
}
