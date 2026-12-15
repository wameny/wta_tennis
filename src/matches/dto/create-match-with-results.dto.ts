import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
  IsDefined,
} from 'class-validator';
import { match_round, match_status } from 'generated/prisma/enums';

const HEX_UUID_LIKE_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export class CreateMatchSetDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  set_number!: number;

  @ApiProperty({ example: 6, minimum: 0 })
  @IsInt()
  @Min(0)
  player1_games!: number;

  @ApiProperty({ example: 4, minimum: 0 })
  @IsInt()
  @Min(0)
  player2_games!: number;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  player1_tiebreak?: number | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  player2_tiebreak?: number | null;
}

export class CreateMatchWithResultsDto {
  @ApiProperty({
    format: 'uuid',
    example: 'uuid',
  })
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'player1_id must be a valid ID' })
  player1_id!: string;

  @ApiProperty({
    format: 'uuid',
    example: 'uuid',
  })
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'player2_id must be a valid ID' })
  player2_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: 'uuid (optional)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'winner_id must be a valid ID' })
  winner_id?: string | null;

  @ApiProperty({
    format: 'uuid',
    example: 'uuid',
  })
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'edition_id must be a valid ID' })
  edition_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'court_id must be a valid ID' })
  court_id?: string | null;

  @ApiProperty({ enum: match_round, example: match_round.Final })
  @IsEnum(match_round)
  round!: match_round;

  @ApiPropertyOptional({ enum: match_status, example: match_status.Finished })
  @IsOptional()
  @IsEnum(match_status)
  status?: match_status;

  @ApiPropertyOptional({ example: '2026-01-15', nullable: true })
  @IsOptional()
  @IsDateString()
  match_date?: string | null;

  @ApiPropertyOptional({ example: 100, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  duration_minutes?: number | null;

  @ApiPropertyOptional({ type: () => [CreateMatchSetDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMatchSetDto)
  sets?: CreateMatchSetDto[];

  @ApiPropertyOptional({ type: () => [CreateMatchStatDto], nullable: true })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMatchStatDto)
  stats?: CreateMatchStatDto[];
}

export class CreateMatchStatDto {
  @ApiProperty({ example: 'uuid' })
  @IsDefined()
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'player_id must be a valid ID' })
  player_id!: string;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  aces!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  double_faults!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  first_serves_in!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  first_serve_points_won!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  first_serves_total!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  second_serve_points_won!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  second_serve_points_total!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  break_points_converted!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  break_points_saved!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  break_points_opportunities!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  break_points_faced!: number;

  @ApiProperty({ example: 0 })
  @IsDefined()
  @IsInt()
  @Min(0)
  total_points_won!: number;
}
