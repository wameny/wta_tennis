import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { match_round, match_status } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMatchWithResultsDto } from './dto/create-match-with-results.dto';
import { UpdateMatchDto, UpdateMatchStatDto } from './dto/update-match.dto';
import { validateMatchResults } from './match-results.validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from 'src/common/utils/pagination.helper';

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllMatches(pagination: PaginationDto) {
    const { page, limit, skip, take } = getPaginationParams(pagination);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.matches.findMany({
        skip,
        take,
      }),
      this.prisma.matches.count(),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findMatchSets(matchId: string) {
    const match = await this.prisma.matches.findUnique({
      where: {
        match_id: matchId,
      },
      include: {
        matchsets: {
          orderBy: {
            set_number: 'asc',
          },
        },
      },
    });

    if (!match) {
      throw new NotFoundException(`Match with id "${matchId}" not found`);
    }

    return match;
  }

  private buildPlayerStatRecord(
    matchId: string,
    playerId: string,
    stat?: UpdateMatchStatDto,
  ) {
    return {
      stat_id: randomUUID(),
      match_id: matchId,
      player_id: playerId,
      aces: stat?.aces ?? 0,
      double_faults: stat?.double_faults ?? 0,
      first_serves_in: stat?.first_serves_in ?? 0,
      first_serve_points_won: stat?.first_serve_points_won ?? 0,
      first_serves_total: stat?.first_serves_total ?? 0,
      second_serve_points_won: stat?.second_serve_points_won ?? 0,
      second_serve_points_total: stat?.second_serve_points_total ?? 0,
      break_points_converted: stat?.break_points_converted ?? 0,
      break_points_saved: stat?.break_points_saved ?? 0,
      break_points_opportunities: stat?.break_points_opportunities ?? 0,
      break_points_faced: stat?.break_points_faced ?? 0,
      total_points_won: stat?.total_points_won ?? 0,
    };
  }

  async createMatchWithResults(dto: CreateMatchWithResultsDto) {
    if (dto.player1_id === dto.player2_id) {
      throw new BadRequestException(
        'player1_id and player2_id must be different',
      );
    }

    const status = dto.status ?? match_status.Scheduled;
    const isFinished = status === match_status.Finished;

    if (
      dto.winner_id &&
      dto.winner_id !== dto.player1_id &&
      dto.winner_id !== dto.player2_id
    ) {
      throw new BadRequestException(
        'winner_id must be either player1_id or player2_id',
      );
    }

    if (isFinished && !dto.winner_id) {
      throw new BadRequestException(
        'winner_id is required when match status is Finished',
      );
    }

    if (!isFinished && (dto.sets?.length || dto.stats?.length)) {
      throw new BadRequestException(
        'Sets and statistics can only be recorded when match status is Finished',
      );
    }

    if (dto.round === match_round.Final) {
      const existingFinal = await this.prisma.matches.findFirst({
        where: {
          edition_id: dto.edition_id,
          round: match_round.Final,
        },
        select: { match_id: true },
      });

      if (existingFinal) {
        throw new ConflictException(
          `Final match for edition "${dto.edition_id}" already exists`,
        );
      }
    }

    const [player1, player2, edition, court, winner] = await Promise.all([
      this.prisma.players.findUnique({ where: { player_id: dto.player1_id } }),
      this.prisma.players.findUnique({ where: { player_id: dto.player2_id } }),
      this.prisma.tournamenteditions.findUnique({
        where: { edition_id: dto.edition_id },
      }),
      dto.court_id
        ? this.prisma.courts.findUnique({ where: { court_id: dto.court_id } })
        : Promise.resolve(null),
      dto.winner_id
        ? this.prisma.players.findUnique({
            where: { player_id: dto.winner_id },
          })
        : Promise.resolve(null),
    ]);

    if (!player1) {
      throw new NotFoundException(
        `Player 1 with ID "${dto.player1_id}" not found`,
      );
    }
    if (!player2) {
      throw new NotFoundException(
        `Player 2 with ID "${dto.player2_id}" not found`,
      );
    }
    if (!edition) {
      throw new NotFoundException(
        `Tournament edition with ID "${dto.edition_id}" not found`,
      );
    }
    if (dto.court_id && !court) {
      throw new NotFoundException(`Court with ID "${dto.court_id}" not found`);
    }

    if (court && court.tournament_id !== edition.tournament_id) {
      throw new BadRequestException(
        `Court "${dto.court_id}" does not belong to tournament "${edition.tournament_id}"`,
      );
    }

    if (dto.match_date) {
      const matchDate = new Date(dto.match_date);
      const startOfEdition = new Date(edition.start_date);
      const endOfEdition = new Date(edition.end_date);
      endOfEdition.setHours(23, 59, 59, 999);

      if (matchDate < startOfEdition || matchDate > endOfEdition) {
        throw new BadRequestException(
          'match_date must be within tournament edition dates',
        );
      }
    }

    if (dto.winner_id && !winner) {
      throw new NotFoundException(
        `Winner with id "${dto.winner_id}" not found`,
      );
    }

    const sets = dto.sets ?? [];
    const incomingStats = dto.stats ?? [];

    if (isFinished) {
      validateMatchResults(sets, incomingStats, dto.player1_id, dto.player2_id);
    }

    const matchId = randomUUID();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const createdMatch = await tx.matches.create({
          data: {
            match_id: matchId,
            player1_id: dto.player1_id,
            player2_id: dto.player2_id,
            winner_id: dto.winner_id ?? null,
            edition_id: dto.edition_id,
            court_id: dto.court_id ?? null,
            round: dto.round,
            status,
            match_date: dto.match_date ? new Date(dto.match_date) : null,
            duration_minutes: dto.duration_minutes ?? null,
          },
        });

        if (isFinished && sets.length > 0) {
          await tx.matchsets.createMany({
            data: sets.map((set) => ({
              set_id: randomUUID(),
              match_id: createdMatch.match_id,
              set_number: set.set_number,
              player1_games: set.player1_games,
              player2_games: set.player2_games,
              player1_tiebreak: set.player1_tiebreak ?? null,
              player2_tiebreak: set.player2_tiebreak ?? null,
            })),
          });
        }

        if (isFinished) {
          const statsByPlayer = new Map(
            incomingStats.map((item) => [item.player_id, item]),
          );

          await tx.playermatchstatistics.createMany({
            data: [
              this.buildPlayerStatRecord(
                createdMatch.match_id,
                dto.player1_id,
                statsByPlayer.get(dto.player1_id),
              ),
              this.buildPlayerStatRecord(
                createdMatch.match_id,
                dto.player2_id,
                statsByPlayer.get(dto.player2_id),
              ),
            ],
          });
        }

        if (isFinished && dto.round === match_round.Final && dto.winner_id) {
          await tx.playertitles.create({
            data: {
              title_id: randomUUID(),
              player_id: dto.winner_id,
              edition_id: dto.edition_id,
            },
          });
        }

        return tx.matches.findUnique({
          where: { match_id: createdMatch.match_id },
          include: {
            matchsets: {
              orderBy: { set_number: 'asc' },
            },
            playermatchstatistics: true,
          },
        });
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException(
          'Unique constraint violation (for example, champion for this edition already exists)',
        );
      }
      throw error;
    }
  }

  async updateScheduledMatch(matchId: string, dto: UpdateMatchDto) {
    if (dto.status === match_status.Scheduled) {
      throw new BadRequestException(
        'Cannot update a Scheduled match to Scheduled status',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const match = await tx.matches.findUnique({
          where: { match_id: matchId },
        });

        if (!match) {
          throw new NotFoundException(`Match with id ${matchId} not found`);
        }

        if (match.status !== match_status.Scheduled) {
          throw new BadRequestException(
            `Only Scheduled matches can be updated. Current status: ${match.status}`,
          );
        }

        if (dto.status === match_status.Finished) {
          if (!dto.winner_id) {
            throw new BadRequestException(
              'winner_id is required when status is Finished',
            );
          }

          if (
            dto.winner_id !== match.player1_id &&
            dto.winner_id !== match.player2_id
          ) {
            throw new BadRequestException(
              'winner_id must match player1_id or player2_id',
            );
          }

          if (!dto.sets?.length || !dto.statistics?.length) {
            throw new BadRequestException(
              'sets and statistics are required when status is Finished',
            );
          }

          validateMatchResults(
            dto.sets,
            dto.statistics,
            match.player1_id,
            match.player2_id,
          );

          await tx.matches.update({
            where: { match_id: matchId },
            data: {
              status: match_status.Finished,
              winner_id: dto.winner_id,
              ...(dto.duration_minutes !== undefined && {
                duration_minutes: dto.duration_minutes,
              }),
            },
          });

          await tx.matchsets.createMany({
            data: dto.sets.map((set) => ({
              set_id: randomUUID(),
              match_id: matchId,
              set_number: set.set_number,
              player1_games: set.player1_games,
              player2_games: set.player2_games,
              player1_tiebreak: set.player1_tiebreak ?? null,
              player2_tiebreak: set.player2_tiebreak ?? null,
            })),
          });

          const statsByPlayer = new Map(
            dto.statistics.map((stat) => [stat.player_id, stat]),
          );

          await tx.playermatchstatistics.createMany({
            data: [
              this.buildPlayerStatRecord(
                matchId,
                match.player1_id,
                statsByPlayer.get(match.player1_id),
              ),
              this.buildPlayerStatRecord(
                matchId,
                match.player2_id,
                statsByPlayer.get(match.player2_id),
              ),
            ],
          });

          if (match.round === match_round.Final) {
            await tx.playertitles.create({
              data: {
                title_id: randomUUID(),
                player_id: dto.winner_id,
                edition_id: match.edition_id,
              },
            });
          }

          return tx.matches.findUnique({
            where: { match_id: matchId },
            include: {
              matchsets: {
                orderBy: { set_number: 'asc' },
              },
              playermatchstatistics: true,
            },
          });
        }

        return tx.matches.update({
          where: { match_id: matchId },
          data: {
            status: dto.status,
            ...(dto.duration_minutes !== undefined && {
              duration_minutes: dto.duration_minutes,
            }),
          },
        });
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException(
          'Unique constraint violation (for example, champion for this edition already exists)',
        );
      }
      throw error;
    }
  }

  async getThreeSetAnalytics(groupBy = 'surface') {
    const matches = await this.prisma.matches.findMany({
      where: { status: 'Finished' },
      select: {
        match_id: true,
        round: true,
        tournamenteditions: {
          select: {
            tournaments: {
              select: {
                surface: true,
              },
            },
          },
        },
        matchsets: {
          select: {
            set_id: true,
          },
        },
      },
    });

    const grouped = new Map();

    for (const match of matches) {
      const key =
        groupBy === 'round'
          ? match.round
          : match.tournamenteditions.tournaments.surface;

      const setsCount = match.matchsets.length;

      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          totalMatches: 0,
          threeSetMatches: 0,
          totalSets: 0,
        });
      }

      const item = grouped.get(key);
      item.totalMatches += 1;
      item.totalSets += setsCount;
      if (setsCount === 3) {
        item.threeSetMatches += 1;
      }
    }

    return Array.from(grouped.values())
      .map((item) => ({
        ...item,
        threeSetRatePct: item.totalMatches
          ? Number(
              ((item.threeSetMatches / item.totalMatches) * 100).toFixed(2),
            )
          : 0,
        avgSetsPerMatch: item.totalMatches
          ? Number((item.totalSets / item.totalMatches).toFixed(2))
          : 0,
      }))
      .sort((a, b) => b.avgSetsPerMatch - a.avgSetsPerMatch)
      .map((item, index) => ({
        rank: index + 1,
        ...item,
      }));
  }
}
