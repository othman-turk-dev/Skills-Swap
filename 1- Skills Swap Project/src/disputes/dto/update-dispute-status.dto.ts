import { Type } from 'class-transformer';
import { IsEnum, IsInt } from 'class-validator';
import { DisputeStatus } from '../../tools/enums/enums';

export class UpdateDisputeStatusDto {
  @Type(() => Number)
  @IsInt()
  @IsEnum(DisputeStatus)
  status: DisputeStatus;
}
