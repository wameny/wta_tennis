import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MatchesCommentsService } from './matches-comments.service';
import { FilterCommentsDto } from './dto/filter-comments.dto';
import { CreateMatchCommentDto } from './dto/create-comment.dto';

@ApiTags('Match Comments')
@Controller('match-comments')
export class MatchesCommentsController {
  constructor(private readonly matchCommentsService: MatchesCommentsService) {}

  @Get()
  findAll(@Query() filters: FilterCommentsDto) {
    return this.matchCommentsService.findAllComments(filters);
  }

  @Post()
  create(@Body() dto: CreateMatchCommentDto) {
    return this.matchCommentsService.createComment(dto);
  }
}
