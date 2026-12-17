import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterTournamentsDto } from './dto/filter-tournaments.dto';
import { FilterTournamentsEditionDto } from './dto/filter-tournaments-editions.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { match_status } from '../../generated/prisma/enums';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllTournaments(filters: FilterTournamentsDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {};

    if (filters.category) {
      where.category = filters.category.trim();
    }

    if (filters.surface) {
      where.surface = filters.surface.trim();
    }

    if (filters.country_code) {
      where.country_code = filters.country_code.trim().toUpperCase();
    }

    if (filters.city) {
      where.city = filters.city.trim();
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.tournaments.findMany({
        where,
        skip,
        take,
      }),
      this.prisma.tournaments.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findAllTournamentsEditions(filters: FilterTournamentsEditionDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {};

    if (filters.year) {
      where.year = filters.year;
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.tournamenteditions.findMany({
        where,
        skip,
        take,
        orderBy: { year: 'desc' },
        select: {
          tournaments: {
            select: { tournament_name: true, country_code: true },
          },
          edition_id: true,
          tournament_id: true,
          year: true,
          start_date: true,
          end_date: true,
        },
      }),
      this.prisma.tournamenteditions.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findTournamentEditions(
    tournamentId: string,
    pagination: PaginationDto,
  ) {
    const { page, limit, skip, take } = getPaginationParams(pagination);
    const where = { tournament_id: tournamentId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.tournamenteditions.findMany({
        where,
        skip,
        take,
        select: {
          edition_id: true,
          tournament_id: true,
          tournaments: {
            select: {
              tournament_name: true,
            },
          },
          year: true,
        },
      }),
      this.prisma.tournamenteditions.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }

  async findTournamentInfo(tournamentId: string) {
    const tournament = await this.prisma.tournaments.findUnique({
      where: { tournament_id: tournamentId },
    });

    if (!tournament) {
      throw new NotFoundException(
        `Tournament with id ${tournamentId} not found`,
      );
    }

    return tournament;
  }

  async findTournamentCourts(tournamentId: string, pagination: PaginationDto) {
    const { page, limit, skip, take } = getPaginationParams(pagination);
    const where = { tournament_id: tournamentId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.courts.findMany({
        where,
        skip,
        take,
        select: {
          court_id: true,
          tournament_id: true,
          tournaments: { select: { tournament_name: true, city: true } },
          court_name: true,
        },
      }),
      this.prisma.courts.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }
  async rescheduleEdition(
    editionId: string,
    input: {
      start_date: string | Date;
      end_date: string | Date;
    },
  ) {
    const trimmedEditionId = editionId?.trim();
    if (!trimmedEditionId) {
      throw new BadRequestException('editionId is required');
    }

    const startDate = new Date(input.start_date);
    const endDate = new Date(input.end_date);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException(
        'start_date and end_date must be valid dates',
      );
    }

    if (startDate > endDate) {
      throw new BadRequestException('start_date cannot be later than end_date');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // песимістичне блокування рядка видання на час транзакції
        const lockedEditions = await tx.$queryRaw<
          Array<{
            edition_id: string;
            tournament_id: string;
            start_date: Date;
            end_date: Date;
            year: number;
          }>
        >`
          SELECT edition_id, tournament_id, start_date, end_date, year
          FROM tournamenteditions
          WHERE edition_id = ${trimmedEditionId}::uuid
          FOR UPDATE
        `;

        const currentEdition = lockedEditions[0];
        if (!currentEdition) {
          throw new NotFoundException(
            `Tournament edition with id ${trimmedEditionId} not found`,
          );
        }

        // перевірка поточного стану/дат
        const sameStart =
          new Date(currentEdition.start_date).getTime() === startDate.getTime();
        const sameEnd =
          new Date(currentEdition.end_date).getTime() === endDate.getTime();
        if (sameStart && sameEnd) {
          throw new ConflictException(
            'Edition already has the requested start_date and end_date',
          );
        }

        // не можна зсунути дати так, щоб випали активні або зіграні матчі
        const conflictingMatchesCount = await tx.matches.count({
          where: {
            edition_id: trimmedEditionId,
            status: {
              in: [
                match_status.Live,
                match_status.Finished,
                match_status.Retired,
                match_status.Walkover,
              ],
            },
            OR: [
              { match_date: { lt: startDate } },
              { match_date: { gt: endDate } },
            ],
          },
        });

        if (conflictingMatchesCount > 0) {
          throw new ConflictException(
            `Cannot reschedule edition outside ${conflictingMatchesCount} active or completed match(es)`,
          );
        }

        // UPDATE з умовою WHERE усередині транзакції
        const updatedResult = await tx.tournamenteditions.updateMany({
          where: {
            edition_id: trimmedEditionId,
            year: currentEdition.year,
          },
          data: {
            start_date: startDate,
            end_date: endDate,
          },
        });

        if (updatedResult.count === 0) {
          throw new ConflictException(
            'Tournament edition was concurrently modified; please retry',
          );
        }

        const updatedEdition = await tx.tournamenteditions.findUnique({
          where: { edition_id: trimmedEditionId },
          include: {
            tournaments: true,
          },
        });

        if (!updatedEdition) {
          throw new NotFoundException(
            `Tournament edition with id ${trimmedEditionId} not found`,
          );
        }

        return updatedEdition;
      });
    } catch (error: unknown) {
      const errAny = error as any;
      const code = errAny?.code ?? errAny?.cause?.code;
      const msg =
        (typeof error === 'object' && error !== null
          ? JSON.stringify(error)
          : '') + (errAny?.message ?? '');

      if (
        code === '22P02' ||
        msg.includes('22P02') ||
        msg.includes('invalid input syntax for type uuid')
      ) {
        throw new BadRequestException('Invalid UUID format for editionId');
      }

      if (code === 'P2025' || errAny?.cause?.code === 'P2025') {
        throw new NotFoundException(
          `Tournament edition with id ${trimmedEditionId} not found`,
        );
      }

      throw error;
    }
  }
}
