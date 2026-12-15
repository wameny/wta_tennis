import {
  IsOptional,
  IsString,
  IsDateString,
  IsNotEmpty,
} from 'class-validator';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { PaginationDto } from 'src/common/dto/pagination.dto';

export class FilterRankingsDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country_code?: string;

  @ApiProperty({ default: '2026-12-14' })
  @IsNotEmpty({ message: 'ranking_date is required' })
  @IsDateString()
  ranking_date?: string;
}
