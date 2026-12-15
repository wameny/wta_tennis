import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterRankingsDto } from './dto/filter-rankings.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';

@Injectable()
export class RankingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findRanking(filters: FilterRankingsDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {};

    if (filters.ranking_date) {
      where.ranking_date = new Date(filters.ranking_date);
    }

    if (filters.country_code?.trim()) {
      where.players = {
        country_code: filters.country_code.trim().toUpperCase(),
      };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.playerrankinghistory.findMany({
        where,
        skip,
        take,
        orderBy: [
          { ranking_date: 'desc' },
          { rank: 'asc' },
          { player_id: 'asc' },
        ],
        select: {
          rank: true,
          points: true,
          ranking_date: true,
          players: {
            select: {
              player_id: true,
              first_name: true,
              last_name: true,
              country_code: true,
            },
          },
        },
      }),
      this.prisma.playerrankinghistory.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }
}
