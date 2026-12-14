import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class RecentActivitiesQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;
}
