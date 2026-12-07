import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CourtsService } from './courts.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Courts')
@Controller('courts')
export class CourtsController {
  constructor(private readonly courtsService: CourtsService) {}

  @Get()
  findAllCourts() {
    return this.courtsService.findAllCourts();
  }
}
