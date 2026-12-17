import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from 'src/common/utils/pagination.helper';

@Injectable()
export class CourtsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCourts(pagination: PaginationDto) {
    const { page, limit, skip, take } = getPaginationParams(pagination);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.courts.findMany({
        skip,
        take,
        orderBy: { court_name: 'asc' },
      }),
      this.prisma.courts.count(),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }
}
