import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterPlayersDto } from './dto/filter-players.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { plays_hand_type } from 'generated/prisma/enums';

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

  async findPlayerRankingHistory(playerId: string) {
    const history = await this.prisma.playerrankinghistory.findMany({
      where: { player_id: playerId },
      select: {
        ranking_id: true,
        player_id: true,
        rank: true,
        points: true,
        players: {
          select: {
            first_name: true,
            last_name: true,
            country_code: true,
          },
        },
      },
    });

    if (!history) {
      throw new NotFoundException(
        `History with player id ${playerId} not found`,
      );
    }

    return history;
  }

  async findPlayerTitles(playerId: string) {
    const titles = await this.prisma.playertitles.findMany({
      where: { player_id: playerId },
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
    });

    if (!titles) {
      throw new NotFoundException(`Titles for player id ${playerId} not found`);
    }

    return titles;
  }

  async findPlayerCoaches(playerId: string) {
    const coaches = await this.prisma.coaches.findMany({
      where: { player_id: playerId },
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
    });

    if (!coaches) {
      throw new NotFoundException(
        `Coaches for player id ${playerId} not found`,
      );
    }

    return coaches;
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
}
