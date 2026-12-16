import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { match_status } from '../../../generated/prisma/enums';

export class UpdateMatchSetDto {
  @IsInt()
  @Min(1)
  set_number!: number;

  @IsInt()
  @Min(0)
  player1_games!: number;

  @IsInt()
  @Min(0)
  player2_games!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  player1_tiebreak?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  player2_tiebreak?: number;
}

export class UpdateMatchStatDto {
  @IsUUID()
  player_id!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  aces?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  double_faults?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  first_serves_in?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  first_serve_points_won?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  first_serves_total?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  second_serve_points_won?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  second_serve_points_total?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_points_converted?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_points_saved?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_points_opportunities?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_points_faced?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  total_points_won?: number;
}

export class UpdateMatchDto {
  @IsEnum(match_status)
  status!: match_status;

  @IsOptional()
  @IsUUID()
  winner_id?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  duration_minutes?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateMatchSetDto)
  sets?: UpdateMatchSetDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateMatchStatDto)
  statistics?: UpdateMatchStatDto[];
}
