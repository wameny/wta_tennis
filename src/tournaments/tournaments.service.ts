import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllTournaments() {
    return this.prisma.tournaments.findMany();
  }

  async findTournamentEditions(tournamentId: string) {
    const editions = this.prisma.tournamenteditions.findMany({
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
    const tournament = this.prisma.tournaments.findUnique({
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
    const courts = this.prisma.courts.findMany({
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
}
