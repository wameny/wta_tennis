import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.players.findMany();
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
}
