import { Controller } from '@nestjs/common';
import { MatchesCommentsService } from './matches-comments.service';

@Controller('matches-comments')
export class MatchesCommentsController {
  constructor(private readonly matchesCommentsService: MatchesCommentsService) {}
}
