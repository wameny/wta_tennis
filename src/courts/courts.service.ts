import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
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
      } catch (error: any) {
        if (error?.code === '22P02' || error?.meta?.code === '22P02') {
          throw new BadRequestException('Invalid court ID format');
        }
        throw error;
      }

      if (courts.length === 0) {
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
}
