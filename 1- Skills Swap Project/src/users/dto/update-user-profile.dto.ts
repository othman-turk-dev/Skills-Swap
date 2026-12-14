import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpdateUserProfileDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  FullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  Bio?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  GovernorateId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  Address?: string | null;
}
