import {
  Controller,
  Get,
  Param,
  Post,
  HttpCode,
  HttpStatus,
  Body,
} from '@nestjs/common';
import { MatchesService } from './matches.service';
import { CreateMatchWithResultsDto } from './dto/create-match-with-results.dto';

@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  findAllMatches() {
    return this.matchesService.findAllMatches();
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
}
