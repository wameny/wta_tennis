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

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllMatches() {
    return this.prisma.matches.findMany();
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
    if (sets.length > 0) {
      const seenSetNumbers = new Set<number>();
      for (const set of sets) {
        if (seenSetNumbers.has(set.set_number)) {
          throw new BadRequestException(
            `Duplicate set_number ${set.set_number}`,
          );
        }
        seenSetNumbers.add(set.set_number);
      }
    }

    const incomingStats = dto.stats ?? [];
    if (incomingStats.length > 0) {
      const allowedPlayers = new Set([dto.player1_id, dto.player2_id]);
      const seenStatPlayers = new Set<string>();

      for (const item of incomingStats) {
        if (!allowedPlayers.has(item.player_id)) {
          throw new BadRequestException(
            `Player ${item.player_id} does not participate in this match`,
          );
        }
        if (seenStatPlayers.has(item.player_id)) {
          throw new BadRequestException(
            `Duplicate statistics for player ${item.player_id}`,
          );
        }

        if (
          item.first_serves_in != null &&
          item.first_serves_total != null &&
          item.first_serves_in > item.first_serves_total
        ) {
          throw new BadRequestException(
            'first_serves_in cannot be greater than first_serves_total',
          );
        }

        if (
          item.break_points_converted != null &&
          item.break_points_opportunities != null &&
          item.break_points_converted > item.break_points_opportunities
        ) {
          throw new BadRequestException(
            'break_points_converted cannot be greater than break_points_opportunities',
          );
        }
        seenStatPlayers.add(item.player_id);
      }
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

          const buildPlayerStat = (playerId: string) => {
            const s = statsByPlayer.get(playerId);

            return {
              stat_id: randomUUID(),
              match_id: createdMatch.match_id,
              player_id: playerId,
              aces: s?.aces ?? 0,
              double_faults: s?.double_faults ?? 0,
              first_serves_in: s?.first_serves_in ?? 0,
              first_serve_points_won: s?.first_serve_points_won ?? 0,
              first_serves_total: s?.first_serves_total ?? 0,
              second_serve_points_won: s?.second_serve_points_won ?? 0,
              second_serve_points_total: s?.second_serve_points_total ?? 0,
              break_points_converted: s?.break_points_converted ?? 0,
              break_points_saved: s?.break_points_saved ?? 0,
              break_points_opportunities: s?.break_points_opportunities ?? 0,
              break_points_faced: s?.break_points_faced ?? 0,
              total_points_won: s?.total_points_won ?? 0,
            };
          };

          await tx.playermatchstatistics.createMany({
            data: [
              buildPlayerStat(dto.player1_id),
              buildPlayerStat(dto.player2_id),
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
}
