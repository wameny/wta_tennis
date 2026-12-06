import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterTournamentsDto } from './dto/filter-tournaments.dto';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllTournaments(filters: FilterTournamentsDto) {
    const where: any = {};

    if (filters.year) {
      where.tournamenteditions = {
        some: {
          year: filters.year,
        },
      };
    }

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

    return this.prisma.tournaments.findMany({ where });
  }

  async findTournamentEditions(tournamentId: string) {
    const editions = await this.prisma.tournamenteditions.findMany({
      where: { tournament_id: tournamentId },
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
    });

    if (!editions) {
      throw new NotFoundException(
        `Editions with tournament id ${tournamentId} not found`,
      );
    }

    return editions;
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

  async findTournamentCourts(tournamentId: string) {
    const courts = await this.prisma.courts.findMany({
      where: { tournament_id: tournamentId },
      select: {
        court_id: true,
        tournament_id: true,
        tournaments: { select: { tournament_name: true, city: true } },
        court_name: true,
      },
    });

    if (!courts) {
      throw new NotFoundException(
        `Courts for tournament id ${tournamentId} not found`,
      );
    }

    return courts;
  }

  async findAllTournamentsByYear(year: number) {
    const tournaments = await this.prisma.tournamenteditions.findMany({
      where: { year: year },
      select: {
        tournaments: {
          select: { tournament_id: true, tournament_name: true, city: true },
        },
        year: true,
      },
    });

    if (!tournaments) {
      throw new NotFoundException(`Tournaments with year ${year} not found`);
    }

    return tournaments;
  }
}
