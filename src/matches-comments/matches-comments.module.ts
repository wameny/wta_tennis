import { Module } from '@nestjs/common';
import { MatchesCommentsService } from './matches-comments.service';
import { MatchesCommentsController } from './matches-comments.controller';

@Module({
  controllers: [MatchesCommentsController],
  providers: [MatchesCommentsService],
})
export class MatchesCommentsModule {}
