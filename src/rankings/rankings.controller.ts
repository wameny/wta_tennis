import { Controller, Get, Query } from '@nestjs/common';
import { RankingsService } from './rankings.service';
import { ApiTags } from '@nestjs/swagger';
import { FilterRankingsDto } from './dto/filter-rankings.dto';

@ApiTags('Rankings')
@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get()
  findCurrentRanking(@Query() query: FilterRankingsDto) {
    return this.rankingsService.findRanking(query);
  }
}
