import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { court_surface, tournament_category } from '../generated/prisma/enums';
import { PrismaService } from '../src/prisma/prisma.service';
import { TournamentsService } from '../src/tournaments/tournaments.service';
import { cleanTestDatabase, createTestPrisma } from './db-test.helper';

describe('TournamentsService (integration)', () => {
  let prisma: PrismaService;
  let service: TournamentsService;

  beforeAll(async () => {
    prisma = await createTestPrisma();

    const moduleRef = await Test.createTestingModule({
      providers: [
        TournamentsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = moduleRef.get(TournamentsService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanTestDatabase(prisma);
    await prisma.$disconnect();
  });

  async function createTournament(overrides: Record<string, any> = {}) {
    const tournamentId = overrides.tournament_id ?? randomUUID();

    return prisma.tournaments.create({
      data: {
        tournament_id: tournamentId,
        tournament_name: 'Kyiv Test Open',
        category: tournament_category.WTA_250,
        surface: court_surface.Hard,
        country_code: 'UKR',
        city: 'Kyiv',
        ...overrides,
      },
    });
  }

  describe('findAllTournaments', () => {
    it('filters tournaments by country_code (trimmed and uppercased) with pagination', async () => {
      await createTournament({
        tournament_name: 'Kyiv Hard',
        country_code: 'UKR',
        city: 'Kyiv',
        surface: court_surface.Hard,
      });
      await createTournament({
        tournament_name: 'London Clay',
        country_code: 'GBR',
        city: 'London',
        surface: court_surface.Clay,
      });

      const result = await service.findAllTournaments({
        country_code: '  ukr ',
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].tournament_name).toBe('Kyiv Hard');
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findTournamentInfo', () => {
    it('returns a tournament by its ID', async () => {
      const created = await createTournament({
        tournament_name: 'Lviv Open',
        city: 'Lviv',
      });

      const found = await service.findTournamentInfo(created.tournament_id);

      expect(found.tournament_id).toBe(created.tournament_id);
      expect(found.tournament_name).toBe('Lviv Open');
      expect(found.city).toBe('Lviv');
    });

    it('throws NotFoundException when the tournament is not found', async () => {
      await expect(service.findTournamentInfo(randomUUID())).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAllTournamentsEditions and findTournamentEditions', () => {
    it('returns tournament editions sorted by year in descending order with pagination', async () => {
      const tournament = await createTournament({
        tournament_name: 'Test Cup',
        country_code: 'FRA',
      });

      await prisma.tournamenteditions.createMany({
        data: [
          {
            edition_id: randomUUID(),
            tournament_id: tournament.tournament_id,
            year: 2024,
            start_date: new Date('2024-05-01T00:00:00.000Z'),
            end_date: new Date('2024-05-07T23:59:59.999Z'),
          },
          {
            edition_id: randomUUID(),
            tournament_id: tournament.tournament_id,
            year: 2026,
            start_date: new Date('2026-05-01T00:00:00.000Z'),
            end_date: new Date('2026-05-07T23:59:59.999Z'),
          },
        ],
      });

      const allEditions = await service.findAllTournamentsEditions({
        page: 1,
        limit: 10,
      });
      expect(allEditions.data).toHaveLength(2);
      expect(allEditions.data[0].year).toBe(2026);
      expect(allEditions.data[1].year).toBe(2024);
      expect(allEditions.data[0].tournaments.tournament_name).toBe('Test Cup');
      expect(allEditions.meta.total).toBe(2);

      const byTournament = await service.findTournamentEditions(
        tournament.tournament_id,
        { page: 1, limit: 10 },
      );
      expect(byTournament.data).toHaveLength(2);
      expect(byTournament.data[0].tournaments.tournament_name).toBe('Test Cup');
      expect(byTournament.meta.total).toBe(2);
    });

    it('returns an empty paginated result for a tournament without editions', async () => {
      const tournament = await createTournament();
      const editions = await service.findTournamentEditions(
        tournament.tournament_id,
        { page: 1, limit: 10 },
      );

      expect(editions.data).toEqual([]);
      expect(editions.meta.total).toBe(0);
    });
  });

  describe('findTournamentCourts', () => {
    it('returns courts for a specific tournament along with tournament details and pagination', async () => {
      const tournament = await createTournament({
        tournament_name: 'Dnipro Masters',
        city: 'Dnipro',
      });

      await prisma.courts.create({
        data: {
          court_id: randomUUID(),
          tournament_id: tournament.tournament_id,
          court_name: 'Center Court',
        },
      });

      const courts = await service.findTournamentCourts(
        tournament.tournament_id,
        { page: 1, limit: 10 },
      );

      expect(courts.data).toHaveLength(1);
      expect(courts.data[0].court_name).toBe('Center Court');
      expect(courts.data[0].tournaments.city).toBe('Dnipro');
      expect(courts.meta.total).toBe(1);
    });

    it('returns an empty paginated result if the tournament has no courts', async () => {
      const tournament = await createTournament();
      const courts = await service.findTournamentCourts(
        tournament.tournament_id,
        { page: 1, limit: 10 },
      );

      expect(courts.data).toEqual([]);
      expect(courts.meta.total).toBe(0);
    });
  });
  async function createEdition(
    tournamentId: string,
    overrides: Record<string, any> = {},
  ) {
    return prisma.tournamenteditions.create({
      data: {
        edition_id: randomUUID(),
        tournament_id: tournamentId,
        year: 2026,
        start_date: new Date('2026-06-01T00:00:00.000Z'),
        end_date: new Date('2026-06-07T23:59:59.999Z'),
        ...overrides,
      },
    });
  }

  describe('rescheduleEdition', () => {
    it('оновлює дати видання', async () => {
      const t = await createTournament();
      const ed = await createEdition(t.tournament_id);

      const res = await service.rescheduleEdition(ed.edition_id, {
        start_date: '2026-06-10T00:00:00.000Z',
        end_date: '2026-06-15T00:00:00.000Z',
      });

      expect(new Date(res.start_date).toISOString()).toBe(
        '2026-06-10T00:00:00.000Z',
      );
    });

    it('кидає помилки для невалідного UUID, неіснуючого ID і однакових дат', async () => {
      await expect(
        service.rescheduleEdition('bad-id', {
          start_date: '2026-06-01T00:00:00.000Z',
          end_date: '2026-06-05T00:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.rescheduleEdition(randomUUID(), {
          start_date: '2026-06-01T00:00:00.000Z',
          end_date: '2026-06-05T00:00:00.000Z',
        }),
      ).rejects.toThrow(NotFoundException);

      const t = await createTournament();
      const ed = await createEdition(t.tournament_id);

      await expect(
        service.rescheduleEdition(ed.edition_id, {
          start_date: ed.start_date,
          end_date: ed.end_date,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
