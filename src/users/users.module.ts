import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  imports: [ScheduleModule],
})
export class UsersModule {}
