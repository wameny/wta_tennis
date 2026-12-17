import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterTournamentsDto } from './dto/filter-tournaments.dto';
import { FilterTournamentsEditionDto } from './dto/filter-tournaments-editions.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { PaginationDto } from 'src/common/dto/pagination.dto';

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
}
