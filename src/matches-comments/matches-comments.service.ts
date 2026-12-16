import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilterCommentsDto } from './dto/filter-comments.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
} from '../common/utils/pagination.helper';
import { randomUUID } from 'crypto';
import { CreateMatchCommentDto } from './dto/create-comment.dto';

@Injectable()
export class MatchesCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllComments(filters: FilterCommentsDto) {
    const { page, limit, skip, take } = getPaginationParams(filters);
    const where: any = {};

    if (filters.match_id) {
      where.match_id = filters.match_id;
    }

    if (filters.user_id) {
      where.user_id = filters.user_id;
    }

    if (filters.createdFrom || filters.createdTo) {
      where.created_at = {};

      if (filters.createdFrom) {
        where.created_at.gte = new Date(filters.createdFrom);
      }

      if (filters.createdTo) {
        where.created_at.lte = new Date(filters.createdTo);
      }
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.match_comments.findMany({
        where,
        skip,
        take,
        orderBy: [{ created_at: 'desc' }, { comment_id: 'asc' }],
        include: {
          user: {
            select: {
              user_id: true,
              username: true,
              deleted_at: true,
            },
          },
        },
      }),
      this.prisma.match_comments.count({ where }),
    ]);

    const items = rows.map((comment) => {
      const isDeletedUser = !comment.user || comment.user.deleted_at !== null;

      return {
        comment_id: comment.comment_id,
        match_id: comment.match_id,
        content: comment.content,
        created_at: comment.created_at,
        author: isDeletedUser
          ? {
              user_id: null,
              username: 'Deleted user',
            }
          : {
              user_id: comment.user!.user_id,
              username: comment.user!.username,
            },
      };
    });

    return buildPaginatedResponse(items, total, page, limit);
  }

  async createComment(dto: CreateMatchCommentDto) {
    if (!dto.user_id) {
      throw new BadRequestException('user_id is required');
    }

    const user = await this.prisma.users.findUnique({
      where: { user_id: dto.user_id },
      select: {
        user_id: true,
        username: true,
        deleted_at: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID "${dto.user_id}" not found`);
    }

    if (user.deleted_at !== null) {
      throw new BadRequestException(
        'Cannot create comment for a deleted user account',
      );
    }

    const match = await this.prisma.matches.findUnique({
      where: { match_id: dto.match_id },
      select: { match_id: true },
    });

    if (!match) {
      throw new NotFoundException(`Match with ID "${dto.match_id}" not found`);
    }

    const created = await this.prisma.match_comments.create({
      data: {
        comment_id: randomUUID(),
        match_id: dto.match_id,
        user_id: dto.user_id,
        content: dto.content.trim(),
      },
    });

    return {
      comment_id: created.comment_id,
      match_id: created.match_id,
      content: created.content,
      created_at: created.created_at,
      author: {
        user_id: user.user_id,
        username: user.username,
      },
    };
  }
}
