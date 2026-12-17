import { randomUUID } from 'crypto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterPlayersDto } from './dto/filter-players.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  back_hand_type,
  career_status_type,
  plays_hand_type,
} from '../../generated/prisma/enums';

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: FilterPlayersDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {};

    if (filters.country) {
      where.country_code = filters.country.trim().toUpperCase();
    }

    if (filters.plays_hand) {
      where.plays_hand = filters.plays_hand.trim();
    }

    if (filters.back_hand) {
      where.back_hand = filters.back_hand.trim();
    }

    if (filters.career_status) {
      where.career_status = filters.career_status.trim();
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.players.findMany({
        where,
        skip,
        take,
      }),
      this.prisma.players.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findOne(playerId: string) {
    const player = await this.prisma.players.findUnique({
      where: { player_id: playerId },
    });

    if (!player) {
      throw new NotFoundException(`Player with id ${playerId} not found`);
    }

    return player;
  }

  async findPlayerRankingHistory(playerId: string, pagination: PaginationDto) {
    await this.findOne(playerId);

    const { page, limit, skip, take } = getPaginationParams(pagination);
    const where = { player_id: playerId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.playerrankinghistory.findMany({
        where,
        skip,
        take,
        orderBy: { ranking_date: 'desc' },
        select: {
          ranking_id: true,
          player_id: true,
          rank: true,
          points: true,
          ranking_date: true,
          players: {
            select: {
              first_name: true,
              last_name: true,
              country_code: true,
            },
          },
        },
      }),
      this.prisma.playerrankinghistory.count({ where }),
    ]);

    if (total === 0) {
      throw new NotFoundException(
        `History with player id ${playerId} not found`,
      );
    }

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findPlayerTitles(playerId: string, pagination: PaginationDto) {
    await this.findOne(playerId);

    const { page, limit, skip, take } = getPaginationParams(pagination);
    const where = { player_id: playerId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.playertitles.findMany({
        where,
        skip,
        take,
        select: {
          title_id: true,
          player_id: true,
          edition_id: true,
          players: {
            select: {
              first_name: true,
              last_name: true,
              country_code: true,
            },
          },
          tournamenteditions: {
            select: {
              year: true,
              tournaments: {
                select: {
                  tournament_name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.playertitles.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findPlayerCoaches(playerId: string, pagination: PaginationDto) {
    await this.findOne(playerId);

    const { page, limit, skip, take } = getPaginationParams(pagination);
    const where = { player_id: playerId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.coaches.findMany({
        where,
        skip,
        take,
        select: {
          coach_id: true,
          player_id: true,
          first_name: true,
          last_name: true,
          country_code: true,
          players: {
            select: {
              first_name: true,
              last_name: true,
              country_code: true,
            },
          },
        },
      }),
      this.prisma.coaches.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findPlayersByHand(playsHand: plays_hand_type) {
    const players = await this.prisma.players.findMany({
      where: { plays_hand: playsHand },
      select: {
        player_id: true,
        first_name: true,
        last_name: true,
        country_code: true,
        plays_hand: true,
        back_hand: true,
        career_status: true,
      },
    });

    if (!players) {
      throw new NotFoundException(
        `Players with plays hand ${playsHand} not found`,
      );
    }

    return players;
  }

  async createPlayerWithInitialRanking(input: {
    first_name: string;
    last_name: string;
    country_code: string;
    date_of_birth: string | Date;
    birth_place: string;
    height_cm?: number | null;
    plays_hand: plays_hand_type;
    back_hand: back_hand_type;
    photo_url?: string | null;
    turning_pro_year?: number | null;
    career_status?: career_status_type;
    initial_points?: number;
    initial_rank?: number;
    ranking_date?: string | Date;
  }) {
    const firstName = input.first_name?.trim();
    const lastName = input.last_name?.trim();
    const countryCode = input.country_code?.trim().toUpperCase();
    const birthPlace = input.birth_place?.trim();
    const initialPoints = input.initial_points ?? 0;
    const initialRank = input.initial_rank ?? 0;
    const careerStatus = input.career_status ?? career_status_type.Active;

    // валідація вхідних даних до транзакції
    if (!firstName || !lastName || !countryCode || !birthPlace) {
      throw new BadRequestException(
        'first_name, last_name, country_code, and birth_place are required',
      );
    }

    if (!/^[A-Z]{2,3}$/.test(countryCode)) {
      throw new BadRequestException(
        'country_code must consist of 2 or 3 letters',
      );
    }

    if (
      !Object.values(plays_hand_type).includes(input.plays_hand) ||
      !Object.values(back_hand_type).includes(input.back_hand) ||
      !Object.values(career_status_type).includes(careerStatus)
    ) {
      throw new BadRequestException(
        'Invalid enum value for plays_hand, back_hand, or career_status',
      );
    }

    const dateOfBirth = new Date(input.date_of_birth);
    if (Number.isNaN(dateOfBirth.getTime())) {
      throw new BadRequestException('Invalid date_of_birth');
    }

    if (!Number.isFinite(initialPoints) || initialPoints < 0) {
      throw new BadRequestException(
        'initial_points must be a non-negative number',
      );
    }

    if (!Number.isInteger(initialRank) || initialRank < 0) {
      throw new BadRequestException(
        'initial_rank must be a non-negative integer',
      );
    }

    const rankingDate = input.ranking_date
      ? new Date(input.ranking_date)
      : new Date();
    if (Number.isNaN(rankingDate.getTime())) {
      throw new BadRequestException('Invalid ranking_date');
    }

    const playerId = randomUUID();
    const rankingId = randomUUID();

    try {
      // при помилці все відкочується (ROLLBACK)
      return await this.prisma.$transaction(async (tx) => {
        const player = await tx.players.create({
          data: {
            player_id: playerId,
            first_name: firstName,
            last_name: lastName,
            country_code: countryCode,
            date_of_birth: dateOfBirth,
            birth_place: birthPlace,
            height_cm: input.height_cm ?? null,
            plays_hand: input.plays_hand,
            back_hand: input.back_hand,
            photo_url: input.photo_url ?? null,
            turning_pro_year: input.turning_pro_year ?? null,
            career_status: careerStatus,
          },
        });

        const initialRanking = await tx.playerrankinghistory.create({
          data: {
            ranking_id: rankingId,
            player_id: player.player_id,
            points: initialPoints,
            rank: initialRank,
            ranking_date: rankingDate,
          },
        });

        return {
          ...player,
          initial_ranking: initialRanking,
        };
      });
    } catch (error: unknown) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? (error as { code?: string }).code
          : undefined;

      if (code === 'P2002') {
        throw new ConflictException(
          'Player or ranking record already exists (unique constraint violation)',
        );
      }

      if (code === 'P2003') {
        throw new BadRequestException(
          'Invalid foreign key or enum/reference value',
        );
      }

      throw error;
    }
  }
}
