import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CourtsService } from '../src/courts/courts.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestPrisma, cleanTestDatabase } from './db-test.helper';

describe('CourtsService (integration)', () => {
  let prisma: PrismaService;
  let courtsService: CourtsService;

  beforeAll(async () => {
    prisma = await createTestPrisma();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CourtsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    courtsService = moduleRef.get(CourtsService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanTestDatabase(prisma);
    await prisma.$disconnect();
  });

  async function createTournamentAndEdition(
    overrides: Record<string, any> = {},
  ) {
    const suffix = randomUUID().slice(0, 8);
    const tournament = await prisma.tournaments.create({
      data: {
        tournament_id: overrides.tournament_id ?? randomUUID(),
        tournament_name: overrides.tournament_name ?? `Open ${suffix}`,
        category: overrides.category ?? 'WTA_1000',
        surface: overrides.surface ?? 'Hard',
        country_code: overrides.country_code ?? 'USA',
        city: overrides.city ?? 'Miami',
      },
    });

    const edition = await prisma.tournamenteditions.create({
      data: {
        edition_id: overrides.edition_id ?? randomUUID(),
        tournament_id: tournament.tournament_id,
        start_date: overrides.start_date ?? new Date('2026-03-18'),
        end_date: overrides.end_date ?? new Date('2026-03-29'),
        year: overrides.year ?? 2026,
      },
    });

    return { tournament, edition };
  }

  async function createCourt(
    tournamentId: string,
    overrides: Record<string, any> = {},
  ) {
    const id = overrides.court_id ?? randomUUID();
    return prisma.courts.create({
      data: {
        court_id: id,
        tournament_id: tournamentId,
        court_name: overrides.court_name ?? `Court ${id.slice(0, 6)}`,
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

  // операції з БД: створення, читання, пошук, видалення

  it('reads, searches, and deletes courts from database', async () => {
    const { tournament: hardTournament } = await createTournamentAndEdition({
      tournament_name: 'Miami Masters',
      surface: 'Hard',
    });
    const { tournament: clayTournament } = await createTournamentAndEdition({
      tournament_name: 'Madrid Clay',
      surface: 'Clay',
    });

    const court1 = await createCourt(hardTournament.tournament_id, {
      court_name: 'Stadium Court',
    });
    const court2 = await createCourt(clayTournament.tournament_id, {
      court_name: 'Caja Magica Court',
    });

    const allCourts = await courtsService.findAllCourts({
      page: 1,
      limit: 10,
    });
    expect(allCourts.data).toHaveLength(2);

    const searchedHard = await courtsService.searchCourts({
      q: 'stadium',
      surface: 'Hard',
      limit: 10,
    });
    expect(searchedHard).toHaveLength(1);
    expect(searchedHard[0].court_id).toBe(court1.court_id);
    expect(searchedHard[0].tournaments.surface).toBe('Hard');

    const deletedResult = await courtsService.deleteCourt(court2.court_id);
    expect(deletedResult).toEqual({
      deleted: true,
      court_id: court2.court_id,
    });

    const remaining = await courtsService.findAllCourts({
      page: 1,
      limit: 10,
    });
    expect(remaining.data.map((c) => c.court_id)).toEqual([court1.court_id]);
  });

  // результати аналітичного запиту

  it('computes match counts, durations, and surface ranking in getCourtsSummaryCompact', async () => {
    const { tournament, edition } = await createTournamentAndEdition({
      tournament_name: 'Kyiv Open',
      surface: 'Hard',
    });
    const p1 = await createPlayer({ first_name: 'Player', last_name: 'One' });
    const p2 = await createPlayer({ first_name: 'Player', last_name: 'Two' });

    const busyCourt = await createCourt(tournament.tournament_id, {
      court_name: 'Center Court',
    });
    const quietCourt = await createCourt(tournament.tournament_id, {
      court_name: 'Side Court',
    });

    await prisma.matches.createMany({
      data: [
        {
          match_id: randomUUID(),
          edition_id: edition.edition_id,
          court_id: busyCourt.court_id,
          player1_id: p1.player_id,
          player2_id: p2.player_id,
          round: 'R32',
          status: 'Finished',
          duration_minutes: 90,
        },
        {
          match_id: randomUUID(),
          edition_id: edition.edition_id,
          court_id: busyCourt.court_id,
          player1_id: p1.player_id,
          player2_id: p2.player_id,
          round: 'R16',
          status: 'Finished',
          duration_minutes: 150,
        },
        {
          match_id: randomUUID(),
          edition_id: edition.edition_id,
          court_id: quietCourt.court_id,
          player1_id: p1.player_id,
          player2_id: p2.player_id,
          round: 'Quarterfinal',
          status: 'Finished',
          duration_minutes: 120,
        },
      ],
    });

    const summary = await courtsService.getCourtsSummaryCompact();

    const busyRow = summary.find((r) => r.court_id === busyCourt.court_id);
    const quietRow = summary.find((r) => r.court_id === quietCourt.court_id);

    expect(busyRow).toMatchObject({
      court_id: busyCourt.court_id,
      court_name: 'Center Court',
      surface: 'Hard',
      tournament_name: 'Kyiv Open',
      matches_count: 2,
      avg_duration_min: 120,
      min_duration_min: 90,
      max_duration_min: 150,
      rank_in_surface: 1,
    });

    expect(quietRow).toMatchObject({
      court_id: quietCourt.court_id,
      court_name: 'Side Court',
      surface: 'Hard',
      tournament_name: 'Kyiv Open',
      matches_count: 1,
      avg_duration_min: 120,
      min_duration_min: 120,
      max_duration_min: 120,
      rank_in_surface: 2,
    });
  });

  // обробка помилок

  it('throws BadRequestException for invalid UUID and NotFoundException for missing court', async () => {
    await expect(courtsService.deleteCourt('not-a-valid-uuid')).rejects.toThrow(
      BadRequestException,
    );

    await expect(courtsService.deleteCourt(randomUUID())).rejects.toThrow(
      NotFoundException,
    );
  });

  // відкат транзакції при наявності матчів або помилці транзакції

  it('rolls back deletion when court has existing matches or transaction fails', async () => {
    const { tournament, edition } = await createTournamentAndEdition();
    const p1 = await createPlayer();
    const p2 = await createPlayer();
    const court = await createCourt(tournament.tournament_id, {
      court_name: 'Protected Court',
    });

    await prisma.matches.create({
      data: {
        match_id: randomUUID(),
        edition_id: edition.edition_id,
        court_id: court.court_id,
        player1_id: p1.player_id,
        player2_id: p2.player_id,
        round: 'R32',
        status: 'Scheduled',
      },
    });

    await expect(courtsService.deleteCourt(court.court_id)).rejects.toThrow(
      ConflictException,
    );

    const stillExists = await prisma.courts.findUnique({
      where: { court_id: court.court_id },
    });
    expect(stillExists).not.toBeNull();

    const beforeCount = await prisma.courts.count();
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.courts.create({
          data: {
            court_id: randomUUID(),
            tournament_id: tournament.tournament_id,
            court_name: 'Tx Court Before Error',
          },
        });
        throw new Error('Forced transaction abort');
      }),
    ).rejects.toThrow('Forced transaction abort');

    const afterCount = await prisma.courts.count();
    expect(afterCount).toBe(beforeCount);
  });
});
