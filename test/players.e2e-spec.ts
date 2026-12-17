import { BadRequestException, NotFoundException } from '@nestjs/common';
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

  describe('createPlayerWithInitialRanking', () => {
    it('створює гравця та початковий рейтинг в одній транзакції', async () => {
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

    it('кидає BadRequestException при невалідних даних та NotFoundException для неіснуючого гравця', async () => {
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
  });
});
