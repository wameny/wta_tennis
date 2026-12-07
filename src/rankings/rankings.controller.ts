import { Controller, Get, Param } from '@nestjs/common';
import { RankingsService } from './rankings.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Rankings')
@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get()
  findCurrentRanking() {
    return this.rankingsService.findCurrentRanking();
  }
}
