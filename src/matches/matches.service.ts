import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '../../generated/prisma/client';
import { match_round, match_status } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMatchWithResultsDto } from './dto/create-match-with-results.dto';

const fullMatchInclude = {
  matchsets: {
    orderBy: { set_number: 'asc' as const },
  },
  courts: true,
  tournamenteditions: {
    include: {
      tournaments: true,
      playertitles: true,
    },
  },
  players_matches_player1_idToplayers: true,
  players_matches_player2_idToplayers: true,
  players_matches_winner_idToplayers: true,
};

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
    const status = dto.status ?? match_status.Scheduled;
    const sets = dto.sets ?? [];

    if (dto.player1_id === dto.player2_id) {
      throw new BadRequestException(
        'player1_id and player2_id must be different',
      );
    }

    if (
      dto.winner_id &&
      dto.winner_id !== dto.player1_id &&
      dto.winner_id !== dto.player2_id
    ) {
      throw new BadRequestException(
        'winner_id must match either player1_id or player2_id',
      );
    }

    if (status === match_status.Finished) {
      if (!dto.winner_id) {
        throw new BadRequestException(
          'winner_id is required when match status is Finished',
        );
      }

      if (sets.length < 2) {
        throw new BadRequestException(
          'At least 2 sets are required when match status is Finished',
        );
      }
    }

    const setNumbers = sets.map((s) => s.set_number);
    if (new Set(setNumbers).size !== setNumbers.length) {
      throw new BadRequestException(
        'Duplicate set_number values are not allowed',
      );
    }

    const [player1, player2, edition, court] = await Promise.all([
      this.prisma.players.findUnique({
        where: { player_id: dto.player1_id },
        select: { player_id: true },
      }),
      this.prisma.players.findUnique({
        where: { player_id: dto.player2_id },
        select: { player_id: true },
      }),
      this.prisma.tournamenteditions.findUnique({
        where: { edition_id: dto.edition_id },
        select: { edition_id: true },
      }),
      dto.court_id
        ? this.prisma.courts.findUnique({
            where: { court_id: dto.court_id },
            select: { court_id: true },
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

    try {
      const createdMatchId = await this.prisma.$transaction(async (tx) => {
        const matchId = randomUUID();

        await tx.matches.create({
          data: {
            match_id: matchId,
            player1_id: dto.player1_id,
            player2_id: dto.player2_id,
            winner_id: dto.winner_id ?? null,
            round: dto.round,
            status,
            match_date: dto.match_date ? new Date(dto.match_date) : null,
            duration_minutes: dto.duration_minutes ?? null,
            court_id: dto.court_id ?? null,
            edition_id: dto.edition_id,
          },
        });

        if (status === match_status.Finished && sets.length > 0) {
          await tx.matchsets.createMany({
            data: sets.map((set) => ({
              set_id: randomUUID(),
              match_id: matchId,
              set_number: set.set_number,
              player1_games: set.player1_games,
              player2_games: set.player2_games,
              player1_tiebreak: set.player1_tiebreak ?? null,
              player2_tiebreak: set.player2_tiebreak ?? null,
            })),
          });
        }

        if (
          status === match_status.Finished &&
          dto.round === match_round.Final &&
          dto.winner_id
        ) {
          await tx.playertitles.create({
            data: {
              title_id: randomUUID(),
              player_id: dto.winner_id,
              edition_id: dto.edition_id,
            },
          });
        }

        return matchId;
      });

      return this.prisma.matches.findUnique({
        where: { match_id: createdMatchId },
        include: fullMatchInclude,
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target)
          ? error.meta.target.join(', ')
          : 'unique constraint';
        throw new ConflictException(
          `Unique constraint violation (${target}). Transaction rolled back.`,
        );
      }

      if (error.code === 'P2003') {
        throw new BadRequestException(
          'Foreign key constraint failed. Transaction rolled back.',
        );
      }
    }

    throw error;
  }
}
