import { randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersService } from '../src/users/users.service';
import { cleanTestDatabase, createTestPrisma } from './db-test.helper';

describe('Users soft-delete lifecycle', () => {
  let prisma: PrismaService;
  let usersService: UsersService;

  beforeAll(async () => {
    prisma = await createTestPrisma();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    usersService = moduleRef.get(UsersService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanTestDatabase(prisma);
    await prisma.$disconnect();
  });

  async function createUser(overrides: Record<string, any> = {}) {
    const id = overrides.user_id ?? randomUUID();

    return prisma.users.create({
      data: {
        user_id: id,
        username: `user_${id.slice(0, 8)}`,
        email: `user_${id.slice(0, 8)}@example.com`,
        password_hash: 'hashed_password_placeholder',
        ...overrides,
      },
    });
  }

  it('soft-deletes, hides from findAll, and restores within 7 days', async () => {
    const user = await createUser();

    const softDeleted = await usersService.softDeleteUser(user.user_id);
    expect(softDeleted.deleted_at).not.toBeNull();

    const activeUsers = await usersService.findAllUsers({});
    expect(activeUsers.data.some((u) => u.user_id === user.user_id)).toBe(
      false,
    );

    const foundById = await usersService.findOneUser(user.user_id);
    expect(foundById.deleted_at).not.toBeNull();

    const restored = await usersService.restoreDeletedUser(user.user_id);
    expect(restored.deleted_at).toBeNull();

    const activeAfterRestore = await usersService.findAllUsers({});
    expect(
      activeAfterRestore.data.some((u) => u.user_id === user.user_id),
    ).toBe(true);
  });

  it('rejects restoring a user whose 7-day grace period expired', async () => {
    const expiredAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const expiredUser = await createUser({ deleted_at: expiredAt });

    await expect(
      usersService.restoreDeletedUser(expiredUser.user_id),
    ).rejects.toThrow(BadRequestException);

    const stillSoftDeleted = await prisma.users.findUnique({
      where: { user_id: expiredUser.user_id },
    });
    expect(stillSoftDeleted?.deleted_at).not.toBeNull();
  });

  it('hard-deletes only users expired past 7 days and keeps recent ones', async () => {
    const now = Date.now();
    const expiredUser = await createUser({
      deleted_at: new Date(now - 8 * 24 * 60 * 60 * 1000),
    });
    const recentDeletedUser = await createUser({
      deleted_at: new Date(now - 2 * 24 * 60 * 60 * 1000),
    });
    const activeUser = await createUser({
      deleted_at: null,
    });

    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const staleBeforeRun = await prisma.users.findMany({
      where: { deleted_at: { not: null, lt: cutoff } },
      select: { user_id: true, email: true, deleted_at: true },
    });
    console.log('Stale users before hardDelete:', staleBeforeRun);

    const result = await usersService.hardDeleteExpiredUsers();
    expect(result.deletedCount).toBe(1);

    expect(
      await prisma.users.findUnique({
        where: { user_id: expiredUser.user_id },
      }),
    ).toBeNull();
    expect(
      await prisma.users.findUnique({
        where: { user_id: recentDeletedUser.user_id },
      }),
    ).not.toBeNull();
    expect(
      await prisma.users.findUnique({ where: { user_id: activeUser.user_id } }),
    ).not.toBeNull();
  });

  it('does not overwrite deleted_at when softDeleteUser is called again', async () => {
    const initialDeletedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const user = await createUser({ deleted_at: initialDeletedAt });

    await expect(usersService.softDeleteUser(user.user_id)).rejects.toThrow(
      BadRequestException,
    );

    const unchanged = await prisma.users.findUnique({
      where: { user_id: user.user_id },
    });
    expect(unchanged?.deleted_at?.getTime()).toBe(initialDeletedAt.getTime());
  });

  it('rejects restoring an active user whose deleted_at is null', async () => {
    const activeUser = await createUser({ deleted_at: null });

    await expect(
      usersService.restoreDeletedUser(activeUser.user_id),
    ).rejects.toThrow(BadRequestException);

    const stillActive = await prisma.users.findUnique({
      where: { user_id: activeUser.user_id },
    });
    expect(stillActive?.deleted_at).toBeNull();
  });
});
