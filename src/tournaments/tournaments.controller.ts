import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { FilterTournamentsDto } from './dto/filter-tournaments.dto';
import { FilterTournamentsEditionDto } from './dto/filter-tournaments-editions.dto';
import { ApiTags } from '@nestjs/swagger';
import { PaginationDto } from 'src/common/dto/pagination.dto';

@ApiTags('Tournaments')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  findAllTournaments(@Query() query: FilterTournamentsDto) {
    return this.tournamentsService.findAllTournaments(query);
  }

  @Get('/editions')
  findAllTournamentsEditions(@Query() query: FilterTournamentsEditionDto) {
    return this.tournamentsService.findAllTournamentsEditions(query);
  }

  @Get(':id/editions')
  findTournamentEditions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.tournamentsService.findTournamentEditions(id, pagination);
  }

  @Get(':id')
  findTournamentInfo(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournamentsService.findTournamentInfo(id);
  }

  @Get(':id/courts')
  findTournamentCourts(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.tournamentsService.findTournamentCourts(id, pagination);
  }
}
