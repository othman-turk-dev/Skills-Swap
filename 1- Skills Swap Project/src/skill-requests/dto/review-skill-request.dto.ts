
import { IsIn, IsInt } from 'class-validator';

export class ReviewSkillRequestDto {
    @IsInt()
    @IsIn([2, 3])
    status: number;
}
