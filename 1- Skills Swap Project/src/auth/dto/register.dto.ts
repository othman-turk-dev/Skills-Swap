import {
  plainToInstance,
  Transform,
  Type,
  type ClassConstructor,
} from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ExperienceLevel } from '../../tools/enums/enums';

export class SocialLinkDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  Platform: string;

  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  Url: string;
}

function parseJsonField(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function parseJsonArray<T extends object>(
  value: unknown,
  itemType: ClassConstructor<T>,
): unknown {
  const parsed = parseJsonField(value);
  return Array.isArray(parsed) ? plainToInstance(itemType, parsed) : parsed;
}

export class SkillSelectionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  SkillId: number;

  @Type(() => Number)
  @IsInt()
  @Min(ExperienceLevel.Beginner)
  @Max(ExperienceLevel.Expert)
  ExperienceLevel: ExperienceLevel;
}

export class OfferSkillSelectionDto extends SkillSelectionDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  HourlyRate: number;
}

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  FullName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  PhoneNumber: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  Password: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  GovernorateId: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((skill: SkillSelectionDto) => skill?.SkillId)
  @ValidateNested({ each: true })
  @Transform(({ value }) => parseJsonArray(value, SkillSelectionDto))
  @Type(() => SkillSelectionDto)
  SeekSkills: SkillSelectionDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  Bio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  Address?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique((skill: OfferSkillSelectionDto) => skill?.SkillId)
  @ValidateNested({ each: true })
  @Transform(({ value }) => parseJsonArray(value, OfferSkillSelectionDto))
  @Type(() => OfferSkillSelectionDto)
  OfferSkills?: OfferSkillSelectionDto[];

  @IsOptional()
  @IsArray()
  @Transform(({ value }) => {
    const parsed = parseJsonField(value);
    return Array.isArray(parsed) ? parsed.map(Number) : parsed;
  })
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  LanguageIds?: number[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Transform(({ value }) => parseJsonArray(value, SocialLinkDto))
  @Type(() => SocialLinkDto)
  SocialLinks?: SocialLinkDto[];
}
