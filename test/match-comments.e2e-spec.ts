import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { MatchesCommentsService } from '../src/matches-comments/matches-comments.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestPrisma, cleanTestDatabase } from './db-test.helper';

describe('MatchesCommentsService', () => {
  let prisma: PrismaService;
  let matchesCommentsService: MatchesCommentsService;

  beforeAll(async () => {
    prisma = await createTestPrisma();

    const moduleRef = await Test.createTestingModule({
      providers: [
        MatchesCommentsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    matchesCommentsService = moduleRef.get(MatchesCommentsService);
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

  async function createPlayer(overrides: Record<string, any> = {}) {
    const id = overrides.player_id ?? randomUUID();

    return prisma.players.create({
      data: {
        player_id: id,
        first_name: overrides.first_name ?? 'Player',
        last_name: overrides.last_name ?? id.slice(0, 6),
        country_code: overrides.country_code ?? 'UKR',
        date_of_birth: overrides.date_of_birth ?? new Date('2002-06-28'),
        birth_place: overrides.birth_place ?? 'Kyiv, Ukraine',
        plays_hand: overrides.plays_hand ?? 'Right',
        back_hand: overrides.back_hand ?? 'Two_handed',
        career_status: overrides.career_status ?? 'Active',
        ...overrides,
      },
    });
  }

  async function createTournamentEdition(overrides: Record<string, any> = {}) {
    const editionId = overrides.edition_id ?? randomUUID();
    let tournamentId = overrides.tournament_id;

    if (!tournamentId) {
      const suffix = randomUUID().slice(0, 8);
      const tournament = await prisma.tournaments.create({
        data: {
          tournament_id: randomUUID(),
          tournament_name: `Test Open ${suffix}`,
          category: 'WTA_1000',
          surface: 'Hard',
          country_code: 'USA',
          city: 'Miami',
        },
      });
      tournamentId = tournament.tournament_id;
    }

    return prisma.tournamenteditions.create({
      data: {
        edition_id: editionId,
        tournament_id: tournamentId,
        start_date: overrides.start_date ?? new Date('2026-03-18'),
        end_date: overrides.end_date ?? new Date('2026-03-29'),
        year: overrides.year ?? 2026,
        ...overrides,
      },
    });
  }

  async function createMatch(overrides: Record<string, any> = {}) {
    const matchId = overrides.match_id ?? randomUUID();

    const edition = overrides.edition_id
      ? { edition_id: overrides.edition_id }
      : await createTournamentEdition();

    const player1 = overrides.player1_id
      ? { player_id: overrides.player1_id }
      : await createPlayer({ first_name: 'Marta', last_name: 'Kostyuk' });

    const player2 = overrides.player2_id
      ? { player_id: overrides.player2_id }
      : await createPlayer({ first_name: 'Elina', last_name: 'Svitolina' });

    return prisma.matches.create({
      data: {
        match_id: matchId,
        player1_id: player1.player_id,
        player2_id: player2.player_id,
        round: overrides.round ?? 'R32',
        status: overrides.status ?? 'Scheduled',
        edition_id: edition.edition_id,
        ...overrides,
      },
    });
  }

  it('creates a comment for an active user and returns real author', async () => {
    const user = await createUser({ username: 'active_fan' });
    const match = await createMatch();

    const created = await matchesCommentsService.createComment({
      user_id: user.user_id,
      match_id: match.match_id,
      content: '  Great rally!  ',
    });

    expect(created.content).toBe('Great rally!');
    expect(created.author).toEqual({
      user_id: user.user_id,
      username: 'active_fan',
    });

    const list = await matchesCommentsService.findAllComments({
      match_id: match.match_id,
      page: 1,
      limit: 10,
    });

    expect(list.data).toHaveLength(1);
    expect(list.data[0].author).toEqual({
      user_id: user.user_id,
      username: 'active_fan',
    });
  });

  it('masks author as "Deleted user" when user is soft-deleted and restores on undelete', async () => {
    const user = await createUser({ username: 'marta_fan' });
    const match = await createMatch();

    await matchesCommentsService.createComment({
      user_id: user.user_id,
      match_id: match.match_id,
      content: 'Comment before soft delete',
    });

    await prisma.users.update({
      where: { user_id: user.user_id },
      data: { deleted_at: new Date() },
    });

    const afterSoftDelete = await matchesCommentsService.findAllComments({
      match_id: match.match_id,
      page: 1,
      limit: 10,
    });

    expect(afterSoftDelete.data[0].author).toEqual({
      user_id: null,
      username: 'Deleted user',
    });

    await prisma.users.update({
      where: { user_id: user.user_id },
      data: { deleted_at: null },
    });

    const afterRestore = await matchesCommentsService.findAllComments({
      match_id: match.match_id,
      page: 1,
      limit: 10,
    });

    expect(afterRestore.data[0].author).toEqual({
      user_id: user.user_id,
      username: 'marta_fan',
    });
  });

  it('masks author as "Deleted user" when user is hard-deleted (SetNull)', async () => {
    const user = await createUser({ username: 'to_be_deleted' });
    const match = await createMatch();

    await matchesCommentsService.createComment({
      user_id: user.user_id,
      match_id: match.match_id,
      content: 'Comment before hard delete',
    });

    await prisma.users.delete({
      where: { user_id: user.user_id },
    });

    const res = await matchesCommentsService.findAllComments({
      match_id: match.match_id,
      page: 1,
      limit: 10,
    });

    expect(res.data[0].author).toEqual({
      user_id: null,
      username: 'Deleted user',
    });
  });

  it('rejects creating a comment for a soft-deleted user, missing user, or missing match', async () => {
    const deletedUser = await createUser({ deleted_at: new Date() });
    const match = await createMatch();

    await expect(
      matchesCommentsService.createComment({
        user_id: deletedUser.user_id,
        match_id: match.match_id,
        content: 'Should fail',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      matchesCommentsService.createComment({
        user_id: randomUUID(),
        match_id: match.match_id,
        content: 'Missing user',
      }),
    ).rejects.toThrow(NotFoundException);

    const activeUser = await createUser();

    await expect(
      matchesCommentsService.createComment({
        user_id: activeUser.user_id,
        match_id: randomUUID(),
        content: 'Missing match',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
