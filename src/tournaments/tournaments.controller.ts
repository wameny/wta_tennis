import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { FilterTournamentsDto } from './dto/filter-tournaments.dto';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  findAllTournaments(@Query() query: FilterTournamentsDto) {
    return this.tournamentsService.findAllTournaments(query);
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
