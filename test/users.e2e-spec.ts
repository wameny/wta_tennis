import { randomUUID } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/prisma/prisma.service';
import { UsersService } from '../src/users/users.service';
import { cleanTestDatabase, createTestPrisma } from './db-test.helper';

describe('Users', () => {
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

  describe('findAllUsers', () => {
    it('filters active users by search term, date range, and pagination without exposing password_hash', async () => {
      const marta = await createUser({
        username: 'marta_k',
        email: 'marta@example.com',
        created_at: new Date('2026-03-10T10:00:00.000Z'),
      });
      await createUser({
        username: 'elina_s',
        email: 'elina@example.com',
        created_at: new Date('2026-03-15T10:00:00.000Z'),
      });
      await createUser({
        username: 'marta_deleted',
        email: 'marta.deleted@example.com',
        deleted_at: new Date('2026-03-12T10:00:00.000Z'),
        created_at: new Date('2026-03-11T10:00:00.000Z'),
      });

      const result = await usersService.findAllUsers({
        search: '  MART ',
        createdFrom: '2026-03-01T00:00:00.000Z',
        createdTo: '2026-03-12T23:59:59.999Z',
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].user_id).toBe(marta.user_id);
      expect(result.data[0]).not.toHaveProperty('password_hash');
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findOneUser', () => {
    it('returns a user by ID without password_hash', async () => {
      const user = await createUser({
        username: 'test_user',
        email: 'test@example.com',
      });

      const found = await usersService.findOneUser(user.user_id);

      expect(found.user_id).toBe(user.user_id);
      expect(found.username).toBe('test_user');
      expect(found.email).toBe('test@example.com');
      expect(found).not.toHaveProperty('password_hash');
    });

    it('throws NotFoundException when user does not exist', async () => {
      await expect(usersService.findOneUser(randomUUID())).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('createUser', () => {
    it('creates a new user with trimmed username, lowercased email, and hashed password', async () => {
      const created = await usersService.createUser({
        username: '  wta_fan  ',
        email: '  WTA.Fan@Example.COM  ',
        password: 'StrongPassword123',
      });

      expect(created.username).toBe('wta_fan');
      expect(created.email).toBe('wta.fan@example.com');
      expect(created.deleted_at).toBeNull();
      expect(created).not.toHaveProperty('password_hash');

      const dbUser = await prisma.users.findUnique({
        where: { user_id: created.user_id },
      });
      expect(dbUser?.password_hash).toBeDefined();
      expect(dbUser?.password_hash).not.toBe('StrongPassword123');
    });

    it('throws ConflictException when email or username already exists', async () => {
      await createUser({
        username: 'existing_user',
        email: 'existing@example.com',
      });

      await expect(
        usersService.createUser({
          username: 'new_user',
          email: 'EXISTING@example.com',
          password: 'Password123',
        }),
      ).rejects.toThrow(ConflictException);

      await expect(
        usersService.createUser({
          username: 'existing_user',
          email: 'unique@example.com',
          password: 'Password123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateUser', () => {
    it('updates username, email, and password hash for an existing user', async () => {
      const user = await createUser({
        username: 'old_name',
        email: 'old@example.com',
        password_hash: 'initial_hash',
      });

      const updated = await usersService.updateUser(user.user_id, {
        username: '  new_name  ',
        email: '  New@Example.COM  ',
        password: 'NewPassword456',
      });

      expect(updated.username).toBe('new_name');
      expect(updated.email).toBe('new@example.com');
      expect(updated).not.toHaveProperty('password_hash');

      const dbUser = await prisma.users.findUnique({
        where: { user_id: user.user_id },
      });
      expect(dbUser?.password_hash).not.toBe('initial_hash');
      expect(dbUser?.password_hash).not.toBe('NewPassword456');
    });

    it('throws NotFoundException when updating a non-existent user', async () => {
      await expect(
        usersService.updateUser(randomUUID(), { username: 'ghost' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when updated email or username belongs to another user', async () => {
      const firstUser = await createUser({
        username: 'first_user',
        email: 'first@example.com',
      });
      const secondUser = await createUser({
        username: 'second_user',
        email: 'second@example.com',
      });

      await expect(
        usersService.updateUser(secondUser.user_id, {
          email: firstUser.email,
        }),
      ).rejects.toThrow(ConflictException);

      await expect(
        usersService.updateUser(secondUser.user_id, {
          username: firstUser.username,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
