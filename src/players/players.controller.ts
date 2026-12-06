import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { PlayersService } from './players.service';

@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  findAll() {
    return this.playersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.playersService.findOne(id);
  }

  @Get(':id/rankings')
  findPlayerRankingHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.playersService.findPlayerRankingHistory(id);
  }

  @Get(':id/titles')
  findPlayerTitles(@Param('id', ParseUUIDPipe) id: string) {
    return this.playersService.findPlayerTitles(id);
  }

  @Get(':id/coaches')
  findPlayerCoaches(@Param('id', ParseUUIDPipe) id: string) {
    return this.playersService.findPlayerCoaches(id);
  }
}
