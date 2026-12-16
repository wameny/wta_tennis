import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { PlayersModule } from './players/players.module';
import { TournamentsModule } from './tournaments/tournaments.module';
import { CoachesModule } from './coaches/coaches.module';
import { CourtsModule } from './courts/courts.module';
import { RankingsModule } from './rankings/rankings.module';
import { UsersModule } from './users/users.module';
import { MatchesModule } from './matches/matches.module';
import { MatchesCommentsModule } from './matches-comments/matches-comments.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    PlayersModule,
    TournamentsModule,
    CoachesModule,
    CourtsModule,
    RankingsModule,
    UsersModule,
    MatchesModule,
    MatchesCommentsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
