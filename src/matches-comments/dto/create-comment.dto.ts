import {
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const HEX_UUID_LIKE_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export class CreateMatchCommentDto {
  @ApiProperty()
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'player1_id must be a valid ID' })
  match_id!: string;

  @ApiProperty()
  @IsString()
  @Matches(HEX_UUID_LIKE_REGEX, { message: 'player1_id must be a valid ID' })
  user_id!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content!: string;
}
