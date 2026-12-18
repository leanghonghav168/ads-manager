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
  Req,
  UseGuards,
} from '@nestjs/common';
import { type AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  type CreateUserDto,
  createUserSchema,
  type UpdateUserDto,
  updateUserSchema,
} from './user.dto.js';
import { type PublicUser, UserService } from './user.service.js';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  async findAll(): Promise<{ users: PublicUser[] }> {
    const users = await this.userService.findAll();
    return { users };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<{ user: PublicUser }> {
    const user = await this.userService.findById(id);
    if (!user) {
      throw new NotFoundException(`User #${id} not found.`);
    }
    return { user };
  }

  @Post()
  async create(@Body({ schema: createUserSchema }) body: CreateUserDto): Promise<{ user: PublicUser }> {
    const user = await this.userService.create(body);
    return { user };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateUserSchema }) body: UpdateUserDto,
  ): Promise<{ user: PublicUser }> {
    const user = await this.userService.update(id, body);
    return { user };
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<{ success: true }> {
    return this.userService.remove(id, request.user?.sub);
  }
}
