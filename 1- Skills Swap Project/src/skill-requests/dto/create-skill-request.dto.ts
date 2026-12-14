import {
    IsIn,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSkillRequestDto {
    @IsString()
    @MaxLength(100)
    name: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string | null;

    @Type(() => Number)
    @IsIn([1, 2])
    type: number;

    @IsOptional()
    @Type(() => Number)
    @IsIn([1, 2, 3, 4])
    experienceLevel?: number | null;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    @Max(9999999999.99)
    hourlyRate?: number | null;
}