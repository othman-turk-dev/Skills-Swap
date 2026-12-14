import { IsEnum, IsInt, IsNumber, Min, ValidateIf } from 'class-validator';
import { ExperienceLevel, SkillType } from '../../tools/enums/enums';

export class CreateUserSkillDto {
    @IsInt()
    @Min(1)
    skillId: number;

    @IsEnum(SkillType)
    @IsInt()
    type: SkillType;

  @ValidateIf((dto: CreateUserSkillDto) => dto.type === SkillType.OFFER)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  hourlyRate?: number | null;

  @IsEnum(ExperienceLevel)
  @IsInt()
  experienceLevel: ExperienceLevel;
}
