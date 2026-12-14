import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ExperienceLevel } from '../../tools/enums/enums';


const EXPERIENCE_LEVEL_MAP: Record<string, ExperienceLevel> = {
  '1': 1 as ExperienceLevel,
  '2': 2 as ExperienceLevel,
  '3': 3 as ExperienceLevel,
  '4': 4 as ExperienceLevel,
  beginner: ExperienceLevel.Beginner ?? (1 as ExperienceLevel),
  intermediate: ExperienceLevel.Intermediate ?? (2 as ExperienceLevel),
  advanced: ExperienceLevel.Advanced ?? (3 as ExperienceLevel),
  expert: ExperienceLevel.Expert ?? (4 as ExperienceLevel),
};

export class SearchTeachersQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  skillId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  governorateId?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'number') return value;

    const normalized = String(value).trim().toLowerCase();
    return EXPERIENCE_LEVEL_MAP[normalized] ?? value;
  })
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minHourlyRate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxHourlyRate?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value !== 'false' && value !== false)
  @IsBoolean()
  matchUserSkills: boolean = true;

  @IsOptional()
  @Transform(({ value }) => value !== 'false' && value !== false)
  @IsBoolean()
  matchUserGovernorate: boolean = true;
}