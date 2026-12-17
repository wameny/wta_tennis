import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterPlayersDto } from './dto/filter-players.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { PaginationDto } from 'src/common/dto/pagination.dto';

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
}
