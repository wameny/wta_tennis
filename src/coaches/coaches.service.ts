import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CoachesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllCoaches() {
    return this.prisma.coaches.findMany();
  }
}
