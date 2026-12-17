import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CourtsService } from './courts.service';
import { ApiTags } from '@nestjs/swagger';
import { PaginationDto } from 'src/common/dto/pagination.dto';

@ApiTags('Courts')
@Controller('courts')
export class CourtsController {
  constructor(private readonly courtsService: CourtsService) {}

  @Get()
  findAllCourts(@Query() pagination: PaginationDto) {
    return this.courtsService.findAllCourts(pagination);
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
