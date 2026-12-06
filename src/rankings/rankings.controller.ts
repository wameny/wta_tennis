import { Controller, Get, Param } from '@nestjs/common';
import { RankingsService } from './rankings.service';

@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get()
  findCurrentRanking() {
    return this.rankingsService.findCurrentRanking();
  }
}
