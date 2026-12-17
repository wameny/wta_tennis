import {
  Controller,
  Get,
  Param,
  Post,
  HttpCode,
  HttpStatus,
  Body,
  Query,
  ParseEnumPipe,
} from '@nestjs/common';
import { MatchesService } from './matches.service';
import { CreateMatchWithResultsDto } from './dto/create-match-with-results.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ApiParam } from '@nestjs/swagger';

enum MatchAnalyticsGroupBy {
  SURFACE = 'surface',
  ROUND = 'round',
}

@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  findAllMatches(@Query() pagination: PaginationDto) {
    return this.matchesService.findAllMatches(pagination);
  }

  @Get(':matchId/sets')
  findMatchSets(@Param('matchId') matchId: string) {
    return this.matchesService.findMatchSets(matchId);
  }

  @Post('with-results')
  @HttpCode(HttpStatus.CREATED)
  async createWithResults(@Body() dto: CreateMatchWithResultsDto) {
    return this.matchesService.createMatchWithResults(dto);
  }

  @Get('analytics/three-sets-tiebreaks/:groupBy')
  @ApiParam({
    name: 'groupBy',
    enum: MatchAnalyticsGroupBy,
  })
  getThreeSetAnalytics(
    @Param('groupBy', new ParseEnumPipe(MatchAnalyticsGroupBy))
    groupBy: MatchAnalyticsGroupBy,
  ) {
    return this.matchesService.getThreeSetAnalytics(groupBy);
  }
}
