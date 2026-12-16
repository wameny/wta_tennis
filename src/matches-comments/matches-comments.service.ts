import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterCommentsDto } from './dto/filter-comments.dto';

@Injectable()
export class MatchesCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllComments(filters: FilterCommentsDto) {}
}
