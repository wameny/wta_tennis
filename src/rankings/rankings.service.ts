import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RankingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findCurrentRanking() {
    const latestDate = await this.prisma.playerrankinghistory.findFirst({
      orderBy: { ranking_date: 'desc' },
      select: { ranking_date: true },
    });

    if (!latestDate) {
      return [];
    }

    return this.prisma.playerrankinghistory.findMany({
      where: { ranking_date: latestDate.ranking_date },
      select: {
        rank: true,
        points: true,
        players: {
          select: {
            player_id: true,
            first_name: true,
            last_name: true,
            country_code: true,
          },
        },
      },
      orderBy: { rank: 'asc' },
    });
  }
}
