import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import {
  back_hand_type,
  career_status_type,
  plays_hand_type,
} from '../generated/prisma/enums';
import { PlayersService } from '../src/players/players.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { cleanTestDatabase, createTestPrisma } from './db-test.helper';

describe('PlayersService (integration)', () => {
  let prisma: PrismaService;
  let service: PlayersService;

  beforeAll(async () => {
    prisma = await createTestPrisma();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PlayersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = moduleRef.get(PlayersService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanTestDatabase(prisma);
    await prisma.$disconnect();
  });

  async function seedPlayer(overrides: Record<string, any> = {}) {
    const id = overrides.player_id ?? randomUUID();

    return prisma.players.create({
      data: {
        player_id: id,
        first_name: overrides.first_name ?? 'Marta',
        last_name: overrides.last_name ?? `Player_${id.slice(0, 6)}`,
        country_code: overrides.country_code ?? 'UKR',
        date_of_birth: overrides.date_of_birth ?? new Date('2002-06-28'),
        birth_place: overrides.birth_place ?? 'Kyiv, Ukraine',
        height_cm: overrides.height_cm ?? 175,
        plays_hand: overrides.plays_hand ?? plays_hand_type.Right,
        back_hand: overrides.back_hand ?? back_hand_type.Two_handed,
        photo_url: overrides.photo_url ?? null,
        turning_pro_year: overrides.turning_pro_year ?? 2018,
        career_status: overrides.career_status ?? career_status_type.Active,
        ...overrides,
      },
    });
  }

  async function seedTournamentAndEdition(overrides: Record<string, any> = {}) {
    const suffix = randomUUID().slice(0, 8);
    const tournament = await prisma.tournaments.create({
      data: {
        tournament_id: overrides.tournament_id ?? randomUUID(),
        tournament_name: overrides.tournament_name ?? `WTA Open ${suffix}`,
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

  describe('createPlayerWithInitialRanking', () => {
    it('creates a player and initial ranking record in a single transaction', async () => {
      const created = await service.createPlayerWithInitialRanking({
        first_name: ' Marta ',
        last_name: ' Kostyuk ',
        country_code: 'ukr',
        date_of_birth: '2002-06-28',
        birth_place: 'Kyiv',
        plays_hand: plays_hand_type.Right,
        back_hand: back_hand_type.Two_handed,
        career_status: career_status_type.Active,
        initial_points: 1250,
        initial_rank: 18,
      });

      expect(created.country_code).toBe('UKR');
      expect(created.initial_ranking.points).toBe(1250);
      expect(created.initial_ranking.rank).toBe(18);

      const rankingInDb = await prisma.playerrankinghistory.findUnique({
        where: { ranking_id: created.initial_ranking.ranking_id },
      });
      expect(rankingInDb?.player_id).toBe(created.player_id);
    });

    it('throws BadRequestException for invalid input data and NotFoundException for non-existent player', async () => {
      await expect(
        service.createPlayerWithInitialRanking({
          first_name: '',
          last_name: 'Test',
          country_code: 'UKR',
          date_of_birth: '2000-01-01',
          birth_place: 'Kyiv',
          plays_hand: plays_hand_type.Right,
          back_hand: back_hand_type.Two_handed,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createPlayerWithInitialRanking({
          first_name: 'Test',
          last_name: 'Player',
          country_code: 'UKR',
          date_of_birth: '2000-01-01',
          birth_place: 'Kyiv',
          plays_hand: plays_hand_type.Right,
          back_hand: back_hand_type.Two_handed,
          initial_points: -10,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(service.findOne(randomUUID())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maps P2002 during ranking creation to ConflictException without leaving extra rows', async () => {
      const playersBefore = await prisma.players.count();
      const rankingsBefore = await prisma.playerrankinghistory.count();

      const txSpy = jest
        .spyOn(prisma, '$transaction')
        .mockImplementationOnce(async (callback: any) => {
          return prisma.$transaction(async (tx) => {
            const proxiedTx = new Proxy(tx, {
              get(target, prop, receiver) {
                if (prop === 'playerrankinghistory') {
                  return new Proxy(target.playerrankinghistory, {
                    get(rankingTarget, rankingProp) {
                      if (rankingProp === 'create') {
                        return async () => {
                          throw { code: 'P2002' };
                        };
                      }
                      return Reflect.get(rankingTarget, rankingProp);
                    },
                  });
                }
                const value = Reflect.get(target, prop, receiver);
                return typeof value === 'function' ? value.bind(target) : value;
              },
            });

            return callback(proxiedTx);
          });
        });

      try {
        await expect(
          service.createPlayerWithInitialRanking({
            first_name: 'Duplicate',
            last_name: 'Player',
            country_code: 'UKR',
            date_of_birth: '2000-01-01',
            birth_place: 'Kyiv',
            plays_hand: plays_hand_type.Right,
            back_hand: back_hand_type.Two_handed,
          }),
        ).rejects.toThrow(ConflictException);
      } finally {
        txSpy.mockRestore();
      }

      expect(await prisma.players.count()).toBe(playersBefore);
      expect(await prisma.playerrankinghistory.count()).toBe(rankingsBefore);
    });
  });

  describe('findAll, findOne, and findPlayersByHand', () => {
    it('filters players by country, hand, backhand, and career status with pagination', async () => {
      const target = await seedPlayer({
        first_name: 'Elina',
        last_name: 'Svitolina',
        country_code: 'UKR',
        plays_hand: plays_hand_type.Right,
        back_hand: back_hand_type.Two_handed,
        career_status: career_status_type.Active,
      });

      await seedPlayer({
        first_name: 'Other',
        last_name: 'Player',
        country_code: 'USA',
        plays_hand: plays_hand_type.Left,
        back_hand: back_hand_type.One_handed,
        career_status: career_status_type.Retired,
      });

      const result = await service.findAll({
        country: ' ukr ',
        plays_hand: 'Right',
        back_hand: 'Two_handed',
        career_status: 'Active',
        page: 1,
        limit: 10,
      } as any);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].player_id).toBe(target.player_id);
      expect(result.meta.total).toBe(1);
    });

    it('finds an existing player by id and returns players by playing hand', async () => {
      const leftPlayer = await seedPlayer({
        first_name: 'Lefty',
        plays_hand: plays_hand_type.Left,
      });
      await seedPlayer({
        first_name: 'Righty',
        plays_hand: plays_hand_type.Right,
      });

      const found = await service.findOne(leftPlayer.player_id);
      expect(found.first_name).toBe('Lefty');

      const lefties = await service.findPlayersByHand(plays_hand_type.Left);
      expect(lefties).toHaveLength(1);
      expect(lefties[0].player_id).toBe(leftPlayer.player_id);
    });
  });

  describe('ranking history, titles, and coaches', () => {
    it('returns paginated ranking history ordered by ranking_date descending and throws when empty', async () => {
      const player = await seedPlayer();
      const emptyPlayer = await seedPlayer();

      await prisma.playerrankinghistory.createMany({
        data: [
          {
            ranking_id: randomUUID(),
            player_id: player.player_id,
            rank: 30,
            points: 1400,
            ranking_date: new Date('2026-01-10'),
          },
          {
            ranking_id: randomUUID(),
            player_id: player.player_id,
            rank: 18,
            points: 2100,
            ranking_date: new Date('2026-06-10'),
          },
        ],
      });

      const history = await service.findPlayerRankingHistory(player.player_id, {
        page: 1,
        limit: 10,
      });
      expect(history.data).toHaveLength(2);
      expect(history.data[0].rank).toBe(18);
      expect(history.data[1].rank).toBe(30);

      await expect(
        service.findPlayerRankingHistory(emptyPlayer.player_id, {
          page: 1,
          limit: 10,
        }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.findPlayerRankingHistory(randomUUID(), {
          page: 1,
          limit: 10,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns paginated titles and coaches for a player and throws NotFoundException for missing player', async () => {
      const player = await seedPlayer();
      const { edition } = await seedTournamentAndEdition({
        tournament_name: 'Kyiv Open',
        year: 2026,
      });

      await prisma.playertitles.create({
        data: {
          title_id: randomUUID(),
          player_id: player.player_id,
          edition_id: edition.edition_id,
        },
      });

      await prisma.coaches.create({
        data: {
          coach_id: randomUUID(),
          player_id: player.player_id,
          first_name: 'Coach',
          last_name: 'Test',
          country_code: 'GBR',
        },
      });

      const titles = await service.findPlayerTitles(player.player_id, {
        page: 1,
        limit: 10,
      });
      expect(titles.data).toHaveLength(1);
      expect(
        titles.data[0].tournamenteditions?.tournaments?.tournament_name,
      ).toBe('Kyiv Open');

      const coaches = await service.findPlayerCoaches(player.player_id, {
        page: 1,
        limit: 10,
      });
      expect(coaches.data).toHaveLength(1);
      expect(coaches.data[0].last_name).toBe('Test');

      await expect(
        service.findPlayerTitles(randomUUID(), { page: 1, limit: 10 }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.findPlayerCoaches(randomUUID(), { page: 1, limit: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
