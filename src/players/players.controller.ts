import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { PlayersService } from './players.service';
import { FilterPlayersDto } from './dto/filter-players.dto';
import { ApiTags } from '@nestjs/swagger';
import { PaginationDto } from 'src/common/dto/pagination.dto';

@ApiTags('Players')
@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  findAll(@Query() filters: FilterPlayersDto) {
    return this.playersService.findAll(filters);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.playersService.findOne(id);
  }

  @Get(':id/rankings')
  findPlayerRankingHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.playersService.findPlayerRankingHistory(id, pagination);
  }

  @Get(':id/titles')
  findPlayerTitles(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.playersService.findPlayerTitles(id, pagination);
  }

  @Get(':id/coaches')
  findPlayerCoaches(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.playersService.findPlayerCoaches(id, pagination);
  }

  @Get('by-hand/:playsHand')
  findPlayersByHand(@Param('playsHand') playsHand: string) {
    return this.playersService.findPlayersByHand(playsHand as any);
  }
}
