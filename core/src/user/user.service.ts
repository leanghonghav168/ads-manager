import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { hashPassword } from '../common/utils/password.util.js';
import type { CreateUserDto, UpdateUserDto } from './user.dto.js';
import { User } from './user.entity.js';

export type PublicUser = Omit<User, 'password'>;

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findAll(): Promise<PublicUser[]> {
    return this.userRepository.find({
      order: { id: 'ASC' },
    });
  }

  async findById(id: number): Promise<PublicUser | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  async findForLogin(identifier: string): Promise<User | null> {
    const normalized = identifier.trim();
    if (!normalized) {
      return null;
    }

    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('LOWER(user.username) = LOWER(:identifier)', { identifier: normalized })
      .orWhere('LOWER(user.email) = LOWER(:identifier)', { identifier: normalized })
      .getOne();
  }

  async create(dto: CreateUserDto): Promise<PublicUser> {
    await this.ensureUniqueCredentials(dto.username, dto.email);

    const passwordHash = await hashPassword(dto.password);
    const entity = this.userRepository.create({
      name: dto.name.trim(),
      username: dto.username.trim(),
      email: dto.email.trim().toLowerCase(),
      image: dto.image ?? null,
      role: dto.role,
      position: dto.position,
      password: passwordHash,
    });

    const saved = await this.userRepository.save(entity);
    return this.toPublicUser(saved);
  }

  async update(id: number, dto: UpdateUserDto): Promise<PublicUser> {
    const existing = await this.userRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`User #${id} not found.`);
    }

    const nextUsername = dto.username !== undefined ? dto.username.trim() : existing.username;
    const nextEmail = dto.email !== undefined ? dto.email.trim().toLowerCase() : existing.email;

    await this.ensureUniqueCredentials(nextUsername, nextEmail, id);

    existing.name = dto.name !== undefined ? dto.name.trim() : existing.name;
    existing.username = nextUsername;
    existing.email = nextEmail;
    if (dto.image !== undefined) {
      existing.image = dto.image;
    }
    if (dto.role !== undefined) {
      existing.role = dto.role;
    }
    if (dto.position !== undefined) {
      existing.position = dto.position;
    }
    if (dto.password && dto.password.length > 0) {
      existing.password = await hashPassword(dto.password);
    }

    const saved = await this.userRepository.save(existing);
    return this.toPublicUser(saved);
  }

  async remove(id: number, currentUserId?: number): Promise<{ success: true }> {
    if (currentUserId !== undefined && currentUserId === id) {
      throw new BadRequestException('You cannot delete your own account.');
    }

    const existing = await this.userRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`User #${id} not found.`);
    }

    await this.userRepository.remove(existing);
    return { success: true };
  }

  private async ensureUniqueCredentials(
    username: string,
    email: string,
    excludeUserId?: number,
  ): Promise<void> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('(LOWER(user.username) = LOWER(:username) OR LOWER(user.email) = LOWER(:email))', {
        username: username.trim(),
        email: email.trim(),
      });

    if (excludeUserId !== undefined) {
      qb.andWhere('user.id != :excludeUserId', { excludeUserId });
    }

    const conflict = await qb.getOne();
    if (!conflict) {
      return;
    }

    if (conflict.username.toLowerCase() === username.trim().toLowerCase()) {
      throw new ConflictException(`Username "${username.trim()}" is already taken.`);
    }
    throw new ConflictException(`Email "${email.trim()}" is already registered.`);
  }

  toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      image: user.image,
      role: user.role,
      position: user.position,
    };
  }
}
