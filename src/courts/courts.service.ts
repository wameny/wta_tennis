import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CourtsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCourts() {
    return this.prisma.courts.findMany();
  }

  async searchCourts(filters: {
    q?: string;
    tournament_id?: string;
    surface?: 'Hard' | 'Clay' | 'Grass' | 'Carpet';
    limit?: number;
  }) {
    const take = filters.limit && filters.limit > 0 ? filters.limit : 20;
    const where: any = {};

    if (filters.q?.trim()) {
      where.court_name = {
        contains: filters.q.trim(),
        mode: 'insensitive',
      };
    }

    if (filters.tournament_id?.trim()) {
      where.tournament_id = filters.tournament_id.trim();
    }

    if (filters.surface) {
      where.tournaments = {
        surface: filters.surface,
      };
    }

    return this.prisma.courts.findMany({
      where,
      take,
      orderBy: { court_name: 'asc' },
      include: {
        tournaments: {
          select: {
            tournament_id: true,
            tournament_name: true,
            surface: true,
            country_code: true,
            city: true,
          },
        },
      },
    });
  }
}
