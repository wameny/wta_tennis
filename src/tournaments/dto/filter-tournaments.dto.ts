import { IsOptional, IsString, IsEnum, IsNumber } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { tournament_category, court_surface } from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';

export class FilterTournamentsDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: tournament_category,
  })
  @IsOptional()
  @IsEnum(tournament_category)
  category?: tournament_category;

  @ApiPropertyOptional({
    enum: court_surface,
  })
  @IsOptional()
  @IsEnum(court_surface)
  surface?: court_surface;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country_code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;
}
