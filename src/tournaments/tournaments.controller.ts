import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import { TournamentsService } from './tournaments.service';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  findAllTournaments() {
    return this.tournamentsService.findAllTournaments();
  }

  @Get(':id/editions')
  findTournamentEditions(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournamentsService.findTournamentEditions(id);
  }

  @Get(':id')
  findTournamentInfo(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournamentsService.findTournamentInfo(id);
  }

  @Get(':id/courts')
  findTournamentCourts(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournamentsService.findTournamentCourts(id);
  }

  @Get('year/:year')
  findAllTournamentsByYear(@Param('year', ParseIntPipe) year: number) {
    return this.tournamentsService.findAllTournamentsByYear(year);
  }
}
