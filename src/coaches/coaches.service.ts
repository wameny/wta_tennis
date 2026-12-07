import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto } from '../common/dto/pagination.dto';
import {
  buildPaginatedResponse,
  getPaginationParams,
} from '../common/utils/pagination.helper';

@Injectable()
export class CoachesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCoaches(pagination: PaginationDto) {
    const { page, limit, skip, take } = getPaginationParams(pagination);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.coaches.findMany({
        skip,
        take,
        orderBy: { coach_id: 'asc' },
      }),
      this.prisma.coaches.count(),
    ]);

    return buildPaginatedResponse(items, total, page, limit);
  }
}
