import { Controller, Get, Query } from '@nestjs/common';
import { CourtsService } from './courts.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Courts')
@Controller('courts')
export class CourtsController {
  constructor(private readonly courtsService: CourtsService) {}

  @Get()
  findAllCourts() {
    return this.courtsService.findAllCourts();
  }

  @Get('search')
  searchCourts(
    @Query('q') q?: string,
    @Query('tournament_id') tournamentId?: string,
    @Query('surface') surface?: 'Hard' | 'Clay' | 'Grass' | 'Carpet',
    @Query('limit') limit?: string,
  ) {
    return this.courtsService.searchCourts({
      q,
      tournament_id: tournamentId,
      surface,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
