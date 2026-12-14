import { Type } from 'class-transformer';
import {
    IsNotEmpty,
    IsNumber,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

export class CreatePaymentDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    phoneNumber: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    amount: number;
}