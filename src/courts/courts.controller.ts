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
}
