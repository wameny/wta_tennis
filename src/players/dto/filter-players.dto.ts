import { IsOptional, IsString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  plays_hand_type,
  career_status_type,
  back_hand_type,
} from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';

export class FilterPlayersDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({
    enum: plays_hand_type,
  })
  @IsOptional()
  @IsEnum(plays_hand_type)
  plays_hand?: plays_hand_type;

  @ApiPropertyOptional({
    enum: back_hand_type,
  })
  @IsOptional()
  @IsEnum(back_hand_type)
  back_hand?: back_hand_type;

  @ApiPropertyOptional({
    enum: career_status_type,
  })
  @IsOptional()
  @IsEnum(career_status_type)
  career_status?: career_status_type;
}
