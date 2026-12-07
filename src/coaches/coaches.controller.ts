import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CoachesService } from './coaches.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Coaches')
@Controller('coaches')
export class CoachesController {
  constructor(private readonly coachesService: CoachesService) {}

  @Get()
  findAllCoaches() {
    return this.coachesService.findAllCoaches();
  }
}
