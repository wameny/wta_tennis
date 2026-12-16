import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterUsersDto } from './dto/filter-users.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from 'src/common/utils/pagination.helper';
import { CreateUserDto } from './dto/create-user.dto';
import { hashPassword } from 'src/common/utils/password.helper';
import { randomUUID } from 'crypto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Cron, CronExpression } from '@nestjs/schedule';

const SOFT_DELETE_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

export const safeUserSelect = {
  user_id: true,
  username: true,
  email: true,
  created_at: true,
  deleted_at: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllUsers(filters: FilterUsersDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {
      deleted_at: null,
    };

    if (filters.search?.trim()) {
      const term = filters.search.trim();
      where.OR = [
        { email: { contains: term, mode: 'insensitive' } },
        { username: { contains: term, mode: 'insensitive' } },
      ];
    }

    if (filters.createdFrom || filters.createdTo) {
      where.created_at = {};

      if (filters.createdFrom) {
        where.created_at.gte = new Date(filters.createdFrom);
      }

      if (filters.createdTo) {
        where.created_at.lte = new Date(filters.createdTo);
      }
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.users.findMany({
        where,
        skip,
        take,
        orderBy: [{ created_at: 'desc' }, { user_id: 'asc' }],
        select: safeUserSelect,
      }),
      this.prisma.users.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOneUser(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { user_id: userId },
      select: safeUserSelect,
    });

    if (!user) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    return user;
  }

  async createUser(dto: CreateUserDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUsername = dto.username.trim();

    const existingUser = await this.prisma.users.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { username: normalizedUsername }],
      },
      select: { user_id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'User with this email or username already exists',
      );
    }

    const passwordHash = await hashPassword(dto.password);

    return this.prisma.users.create({
      data: {
        user_id: randomUUID(),
        username: normalizedUsername,
        email: normalizedEmail,
        password_hash: passwordHash,
      },
      select: safeUserSelect,
    });
  }

  async updateUser(userId: string, dto: UpdateUserDto) {
    await this.findOneUser(userId);

    const orConditions: Array<{ email?: string; username?: string }> = [];

    if (dto.email !== undefined) {
      orConditions.push({ email: dto.email.trim().toLowerCase() });
    }

    if (dto.username !== undefined) {
      orConditions.push({ username: dto.username.trim() });
    }

    if (orConditions.length > 0) {
      const conflictUser = await this.prisma.users.findFirst({
        where: {
          NOT: { user_id: userId },
          OR: orConditions,
        },
        select: { user_id: true },
      });

      if (conflictUser) {
        throw new ConflictException(
          'User with this email or username already exists',
        );
      }
    }

    const data: {
      username?: string;
      email?: string;
      password_hash?: string;
    } = {};

    if (dto.username !== undefined) {
      data.username = dto.username.trim();
    }

    if (dto.email !== undefined) {
      data.email = dto.email.trim().toLowerCase();
    }

    if (dto.password !== undefined) {
      data.password_hash = await hashPassword(dto.password);
    }

    return this.prisma.users.update({
      where: { user_id: userId },
      data,
      select: safeUserSelect,
    });
  }

  async softDeleteUser(userId: string) {
    const user = await this.findOneUser(userId);

    if (user.deleted_at) {
      throw new BadRequestException(
        'Account is already scheduled for deletion',
      );
    }

    return this.prisma.users.update({
      where: { user_id: userId },
      data: { deleted_at: new Date() },
      select: safeUserSelect,
    });
  }

  async restoreDeletedUser(userId: string) {
    const user = await this.findOneUser(userId);

    if (!user.deleted_at) {
      throw new BadRequestException('Account is not scheduled for deletion');
    }

    const deletedAtMs = new Date(user.deleted_at).getTime();

    if (Date.now() - deletedAtMs >= SOFT_DELETE_GRACE_PERIOD_MS) {
      throw new BadRequestException(
        'Account restoration period (7 days) has expired',
      );
    }

    return this.prisma.users.update({
      where: { user_id: userId },
      data: { deleted_at: null },
      select: safeUserSelect,
    });
  }

  private readonly logger = new Logger(UsersService.name);

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async hardDeleteExpiredUsers() {
    const cutoffDate = new Date(Date.now() - SOFT_DELETE_GRACE_PERIOD_MS);

    const result = await this.prisma.users.deleteMany({
      where: {
        deleted_at: {
          not: null,
          lt: cutoffDate,
        },
      },
    });

    this.logger.log(
      `Hard-deleted ${result.count} expired user(s) before ${cutoffDate.toISOString()}`,
    );

    return {
      deletedCount: result.count,
      cutoffDate,
    };
  }
}
