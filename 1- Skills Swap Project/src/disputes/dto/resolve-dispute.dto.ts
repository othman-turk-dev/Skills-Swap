import { Type } from 'class-transformer';
import {
  IsDefined,
  IsEnum,
  IsNumber,
  IsPositive,
  Max,
  ValidateIf,
} from 'class-validator';

export enum DisputeDecision {
  Learner = 'Learner',
  Teacher = 'Teacher',
  Shared = 'Shared',
}

export class ResolveDisputeDto {
  @IsEnum(DisputeDecision)
  decision: DisputeDecision;

  @ValidateIf((dto: ResolveDisputeDto) => dto.decision === DisputeDecision.Shared)
  @Type(() => Number)
  @IsDefined()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(9999999999.99)
  teacherAmount?: number;
}
