import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CoachesService } from './coaches.service';
import { ApiTags } from '@nestjs/swagger';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('Coaches')
@Controller('coaches')
export class CoachesController {
  constructor(private readonly coachesService: CoachesService) {}

  @Get()
  findAllCoaches(@Query() pagination: PaginationDto) {
    return this.coachesService.findAllCoaches(pagination);
  }
}
