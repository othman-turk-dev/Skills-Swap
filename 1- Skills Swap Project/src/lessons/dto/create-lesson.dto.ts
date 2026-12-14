
import {
    IsDateString,
    IsInt,
    IsNumber,
    IsPositive,
    Min,
} from 'class-validator';

export class CreateLessonDto {
    @IsInt()
    @Min(1)
    connectRequestId: number;
    
    @IsInt()
    @Min(1)
    skillId: number;

    @IsDateString()
    lessonDate: string;

    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    durationHours: number;
}
