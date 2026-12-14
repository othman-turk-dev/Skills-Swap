import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export type MyLessonsRole = 'Learner' | 'Teacher';
export type MyLessonsCategory =
  | 'pending'
  | 'upcoming'
  | 'awaiting_completion'
  | 'completed'
  | 'disputed_or_cancelled';

export class GetMyLessonsQueryDto {
  @IsIn(['Learner', 'Teacher'])
  role: MyLessonsRole;

  @IsOptional()
  @IsIn([
    'pending',
    'upcoming',
    'awaiting_completion',
    'completed',
    'disputed_or_cancelled',
  ])
  category?: MyLessonsCategory;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;
}
