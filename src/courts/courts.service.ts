import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from 'src/common/utils/pagination.helper';

@Injectable()
export class CourtsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCourts(pagination: PaginationDto) {
    const { page, limit, skip, take } = getPaginationParams(pagination);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.courts.findMany({
        skip,
        take,
        orderBy: { court_name: 'asc' },
      }),
      this.prisma.courts.count(),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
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
  async deleteCourt(courtId: string) {
    const id = courtId.trim();

    return await this.prisma.$transaction(async (tx) => {
      let courts: Array<{ court_id: string }>;

      try {
        courts = await tx.$queryRaw<Array<{ court_id: string }>>`
        SELECT court_id
        FROM courts
        WHERE court_id = ${id}::uuid
        FOR UPDATE
      `;
      } catch (e: any) {
        const msg = JSON.stringify(e) + (e?.message ?? '');
        if (
          msg.includes('22P02') ||
          msg.includes('invalid input syntax for type uuid')
        ) {
          throw new BadRequestException('Invalid court ID format');
        }
        throw e;
      }

      if (!courts.length) {
        throw new NotFoundException('Court not found');
      }

      const matchesCount = await tx.matches.count({
        where: { court_id: id },
      });

      if (matchesCount > 0) {
        throw new ConflictException(
          'Cannot delete court with existing matches',
        );
      }

      await tx.courts.delete({
        where: { court_id: id },
      });

      return {
        deleted: true,
        court_id: id,
      };
    });
  }
  async getCourtsSummaryCompact() {
    const stats = await this.prisma.matches.groupBy({
      by: ['court_id'],
      where: { court_id: { not: null } },
      _count: { match_id: true },
      _avg: { duration_minutes: true },
      _min: { duration_minutes: true },
      _max: { duration_minutes: true },
    });

    const courts = await this.prisma.courts.findMany({
      where: {
        court_id: { in: stats.map((s) => s.court_id!).filter(Boolean) },
      },
      include: {
        tournaments: { select: { tournament_name: true, surface: true } },
      },
    });

    const byCourtId = new Map(courts.map((c) => [c.court_id, c]));
    const ranks = new Map<string, number>();

    return stats
      .filter(
        (s) =>
          s.court_id && byCourtId.has(s.court_id) && s._count.match_id >= 1,
      )
      .map((s) => {
        const c = byCourtId.get(s.court_id!)!;
        return {
          court_id: c.court_id,
          court_name: c.court_name,
          surface: c.tournaments.surface,
          tournament_name: c.tournaments.tournament_name,
          matches_count: s._count.match_id,
          avg_duration_min: s._avg.duration_minutes ?? 0,
          min_duration_min: s._min.duration_minutes ?? 0,
          max_duration_min: s._max.duration_minutes ?? 0,
        };
      })
      .sort((a, b) => b.matches_count - a.matches_count)
      .map((row) => ({
        ...row,
        rank_in_surface:
          (ranks.set(row.surface, (ranks.get(row.surface) ?? 0) + 1),
          ranks.get(row.surface)!),
      }));
  }
}
