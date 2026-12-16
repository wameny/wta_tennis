import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  back_hand_type,
  career_status_type,
  court_surface,
  match_round,
  match_status,
  plays_hand_type,
  tournament_category,
} from '../generated/prisma/enums';
import { MatchesService } from '../src/matches/matches.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { cleanTestDatabase, createTestPrisma } from './db-test.helper';

describe('MatchesService (integration)', () => {
  let prisma: PrismaService;
  let matchesService: MatchesService;

  beforeAll(async () => {
    prisma = await createTestPrisma();
    matchesService = new MatchesService(prisma);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanTestDatabase(prisma);
    await prisma.$disconnect();
  });

  async function seedMatchContext(options?: {
    startDate?: Date;
    endDate?: Date;
  }) {
    const player1Id = randomUUID();
    const player2Id = randomUUID();
    const tournamentId = randomUUID();
    const otherTournamentId = randomUUID();
    const editionId = randomUUID();
    const courtId = randomUUID();
    const foreignCourtId = randomUUID();

    await prisma.players.createMany({
      data: [
        {
          player_id: player1Id,
          first_name: 'Marta',
          last_name: 'Kostyuk',
          country_code: 'UKR',
          date_of_birth: new Date('2002-06-28'),
          birth_place: 'Kyiv, Ukraine',
          height_cm: 175,
          plays_hand: plays_hand_type.Right,
          back_hand: back_hand_type.Two_handed,
          turning_pro_year: 2018,
          career_status: career_status_type.Active,
        },
        {
          player_id: player2Id,
          first_name: 'Elina',
          last_name: 'Svitolina',
          country_code: 'UKR',
          date_of_birth: new Date('1994-09-12'),
          birth_place: 'Odesa, Ukraine',
          height_cm: 174,
          plays_hand: plays_hand_type.Right,
          back_hand: back_hand_type.Two_handed,
          turning_pro_year: 2010,
          career_status: career_status_type.Active,
        },
      ],
    });

    await prisma.tournaments.createMany({
      data: [
        {
          tournament_id: tournamentId,
          tournament_name: `Test Open ${randomUUID().slice(0, 8)}`,
          category: tournament_category.WTA_500,
          surface: court_surface.Hard,
          country_code: 'USA',
          city: 'Austin',
        },
        {
          tournament_id: otherTournamentId,
          tournament_name: `Other Open ${randomUUID().slice(0, 8)}`,
          category: tournament_category.WTA_250,
          surface: court_surface.Clay,
          country_code: 'FRA',
          city: 'Paris',
        },
      ],
    });

    await prisma.tournamenteditions.create({
      data: {
        edition_id: editionId,
        tournament_id: tournamentId,
        start_date: options?.startDate ?? new Date('2026-03-01'),
        end_date: options?.endDate ?? new Date('2026-03-10'),
        year: 2026,
      },
    });

    await prisma.courts.createMany({
      data: [
        {
          court_id: courtId,
          court_name: 'Center Court',
          tournament_id: tournamentId,
        },
        {
          court_id: foreignCourtId,
          court_name: 'Foreign Court',
          tournament_id: otherTournamentId,
        },
      ],
    });

    return {
      player1Id,
      player2Id,
      tournamentId,
      editionId,
      courtId,
      foreignCourtId,
    };
  }

  const validTwoSetPayload = (player1Id: string, player2Id: string) => ({
    winner_id: player1Id,
    duration_minutes: 105,
    sets: [
      {
        set_number: 1,
        player1_games: 6,
        player2_games: 4,
      },
      {
        set_number: 2,
        player1_games: 7,
        player2_games: 6,
        player1_tiebreak: 7,
        player2_tiebreak: 4,
      },
    ],
    statistics: [
      {
        player_id: player1Id,
        aces: 6,
        double_faults: 2,
        first_serves_in: 42,
        first_serve_points_won: 31,
        first_serves_total: 65,
        second_serve_points_won: 14,
        second_serve_points_total: 23,
        break_points_converted: 2,
        break_points_saved: 4,
        break_points_opportunities: 5,
        break_points_faced: 5,
        total_points_won: 72,
      },
      {
        player_id: player2Id,
        aces: 3,
        double_faults: 4,
        first_serves_in: 38,
        first_serve_points_won: 26,
        first_serves_total: 62,
        second_serve_points_won: 11,
        second_serve_points_total: 24,
        break_points_converted: 1,
        break_points_saved: 3,
        break_points_opportunities: 5,
        break_points_faced: 5,
        total_points_won: 63,
      },
    ],
  });

  describe('createMatchWithResults', () => {
    it('створює запланований матч без сетів і статистики', async () => {
      const ctx = await seedMatchContext();

      const created = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        court_id: ctx.courtId,
        round: match_round.R32,
        status: match_status.Scheduled,
        match_date: '2026-03-04T15:00:00.000Z',
      });

      expect(created).toBeDefined();
      expect(created?.status).toBe(match_status.Scheduled);
      expect(created?.winner_id).toBeNull();
      expect(created?.matchsets).toHaveLength(0);
      expect(created?.playermatchstatistics).toHaveLength(0);
    });

    it('створює завершений матч із сетами, статистикою для обох гравців та титулом за фінал', async () => {
      const ctx = await seedMatchContext();
      const result = validTwoSetPayload(ctx.player1Id, ctx.player2Id);

      const created = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        court_id: ctx.courtId,
        round: match_round.Final,
        status: match_status.Finished,
        winner_id: result.winner_id,
        duration_minutes: result.duration_minutes,
        sets: result.sets,
        stats: result.statistics,
      });

      expect(created?.status).toBe(match_status.Finished);
      expect(created?.winner_id).toBe(ctx.player1Id);
      expect(created?.matchsets).toHaveLength(2);
      expect(created?.playermatchstatistics).toHaveLength(2);

      const titles = await prisma.playertitles.findMany({
        where: { edition_id: ctx.editionId },
      });
      expect(titles).toHaveLength(1);
      expect(titles[0].player_id).toBe(ctx.player1Id);
    });

    it('кидає BadRequestException, якщо корт належить іншому турніру або дата поза розіграшем', async () => {
      const ctx = await seedMatchContext();

      await expect(
        matchesService.createMatchWithResults({
          player1_id: ctx.player1Id,
          player2_id: ctx.player2Id,
          edition_id: ctx.editionId,
          court_id: ctx.foreignCourtId,
          round: match_round.R16,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        matchesService.createMatchWithResults({
          player1_id: ctx.player1Id,
          player2_id: ctx.player2Id,
          edition_id: ctx.editionId,
          round: match_round.R16,
          match_date: '2026-04-01T12:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('кидає ConflictException при спробі створити другий фінал для того самого розіграшу', async () => {
      const ctx = await seedMatchContext();
      const result = validTwoSetPayload(ctx.player1Id, ctx.player2Id);

      await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Final,
        status: match_status.Finished,
        winner_id: result.winner_id,
        sets: result.sets,
        stats: result.statistics,
      });

      await expect(
        matchesService.createMatchWithResults({
          player1_id: ctx.player1Id,
          player2_id: ctx.player2Id,
          edition_id: ctx.editionId,
          round: match_round.Final,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateScheduledMatch', () => {
    it('завершує запланований матч: оновлює статус, переможця, сети та статистику без видачі титулу не у фіналі', async () => {
      const ctx = await seedMatchContext();
      const scheduled = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Semifinal,
        status: match_status.Scheduled,
      });

      const payload = validTwoSetPayload(ctx.player1Id, ctx.player2Id);
      const updated = await matchesService.updateScheduledMatch(
        scheduled!.match_id,
        {
          status: match_status.Finished,
          ...payload,
        },
      );

      expect(updated?.status).toBe(match_status.Finished);
      expect(updated?.winner_id).toBe(ctx.player1Id);
      expect(updated?.duration_minutes).toBe(105);

      const savedSets = await prisma.matchsets.findMany({
        where: { match_id: scheduled!.match_id },
        orderBy: { set_number: 'asc' },
      });
      const savedStats = await prisma.playermatchstatistics.findMany({
        where: { match_id: scheduled!.match_id },
      });

      expect(savedSets).toHaveLength(2);
      expect(savedStats).toHaveLength(2);

      const titlesCount = await prisma.playertitles.count({
        where: { edition_id: ctx.editionId },
      });
      expect(titlesCount).toBe(0);
    });

    it('при завершенні фінального матчу записує титул переможцю в playertitles', async () => {
      const ctx = await seedMatchContext();
      const finalMatch = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Final,
        status: match_status.Scheduled,
      });

      const payload = validTwoSetPayload(ctx.player2Id, ctx.player1Id);
      const updated = await matchesService.updateScheduledMatch(
        finalMatch!.match_id,
        {
          status: match_status.Finished,
          ...payload,
        },
      );

      expect(updated?.status).toBe(match_status.Finished);
      expect(updated?.winner_id).toBe(ctx.player2Id);

      const savedSets = await prisma.matchsets.findMany({
        where: { match_id: finalMatch!.match_id },
        orderBy: { set_number: 'asc' },
      });
      const savedStats = await prisma.playermatchstatistics.findMany({
        where: { match_id: finalMatch!.match_id },
      });

      expect(savedSets).toHaveLength(2);
      expect(savedStats).toHaveLength(2);

      const titles = await prisma.playertitles.findMany({
        where: { edition_id: ctx.editionId },
      });
      expect(titles).toHaveLength(1);
      expect(titles[0].player_id).toBe(ctx.player2Id);
    });

    it('для статусів на кшталт Live або Walkover лише змінює статус без створення сетів, статистики чи титулу', async () => {
      const ctx = await seedMatchContext();
      const scheduled = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Final,
        status: match_status.Scheduled,
      });

      const updated = await matchesService.updateScheduledMatch(
        scheduled!.match_id,
        {
          status: match_status.Walkover,
        },
      );

      expect(updated?.status).toBe(match_status.Walkover);
      expect(updated?.winner_id).toBeNull();

      const setsCount = await prisma.matchsets.count({
        where: { match_id: scheduled!.match_id },
      });
      const statsCount = await prisma.playermatchstatistics.count({
        where: { match_id: scheduled!.match_id },
      });
      const titlesCount = await prisma.playertitles.count({
        where: { edition_id: ctx.editionId },
      });

      expect(setsCount).toBe(0);
      expect(statsCount).toBe(0);
      expect(titlesCount).toBe(0);
    });

    it('відкочує транзакцію (rollback), якщо передано невалідну статистику, і матч лишається Scheduled', async () => {
      const ctx = await seedMatchContext();
      const scheduled = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Final,
        status: match_status.Scheduled,
      });

      const invalidPayload = validTwoSetPayload(ctx.player1Id, ctx.player2Id);
      invalidPayload.statistics[0].first_serves_in = 999;
      invalidPayload.statistics[0].first_serves_total = 50;

      await expect(
        matchesService.updateScheduledMatch(scheduled!.match_id, {
          status: match_status.Finished,
          ...invalidPayload,
        }),
      ).rejects.toThrow(BadRequestException);

      const dbMatch = await prisma.matches.findUnique({
        where: { match_id: scheduled!.match_id },
        include: {
          matchsets: true,
          playermatchstatistics: true,
        },
      });

      expect(dbMatch?.status).toBe(match_status.Scheduled);
      expect(dbMatch?.winner_id).toBeNull();
      expect(dbMatch?.matchsets).toHaveLength(0);
      expect(dbMatch?.playermatchstatistics).toHaveLength(0);

      const titlesCount = await prisma.playertitles.count({
        where: { edition_id: ctx.editionId },
      });
      expect(titlesCount).toBe(0);
    });

    it('відкочує транзакцію, якщо для цього розіграшу вже видано титул чемпіона (ConflictException)', async () => {
      const ctx = await seedMatchContext();
      const payload = validTwoSetPayload(ctx.player1Id, ctx.player2Id);

      await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.Final,
        status: match_status.Finished,
        ...payload,
      });

      const extraMatchId = randomUUID();
      await prisma.matches.create({
        data: {
          match_id: extraMatchId,
          player1_id: ctx.player1Id,
          player2_id: ctx.player2Id,
          edition_id: ctx.editionId,
          round: match_round.Final,
          status: match_status.Scheduled,
        },
      });

      await expect(
        matchesService.updateScheduledMatch(extraMatchId, {
          status: match_status.Finished,
          ...payload,
        }),
      ).rejects.toThrow(ConflictException);

      const extraMatch = await prisma.matches.findUnique({
        where: { match_id: extraMatchId },
        include: { matchsets: true, playermatchstatistics: true },
      });

      expect(extraMatch?.status).toBe(match_status.Scheduled);
      expect(extraMatch?.winner_id).toBeNull();
      expect(extraMatch?.matchsets).toHaveLength(0);
      expect(extraMatch?.playermatchstatistics).toHaveLength(0);
    });

    it('кидає NotFoundException для неіснуючого матчу та BadRequestException для вже завершеного матчу або статусу Scheduled', async () => {
      const ctx = await seedMatchContext();

      await expect(
        matchesService.updateScheduledMatch(randomUUID(), {
          status: match_status.Live,
        }),
      ).rejects.toThrow(NotFoundException);

      const scheduled = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.R32,
        status: match_status.Scheduled,
      });

      await expect(
        matchesService.updateScheduledMatch(scheduled!.match_id, {
          status: match_status.Scheduled,
        }),
      ).rejects.toThrow(BadRequestException);

      const finished = await matchesService.createMatchWithResults({
        player1_id: ctx.player1Id,
        player2_id: ctx.player2Id,
        edition_id: ctx.editionId,
        round: match_round.R64,
        status: match_status.Finished,
        ...validTwoSetPayload(ctx.player1Id, ctx.player2Id),
      });

      await expect(
        matchesService.updateScheduledMatch(finished!.match_id, {
          status: match_status.Live,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
