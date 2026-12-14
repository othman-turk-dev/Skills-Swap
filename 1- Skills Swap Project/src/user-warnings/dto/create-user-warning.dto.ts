import {
    IsEnum,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

import { WarningType } from '../../tools/enums/enums';

export class CreateUserWarningDto {
    @IsEnum(WarningType)
    warningType: WarningType;

    @IsString()
    @MaxLength(500)
    reason: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;
}