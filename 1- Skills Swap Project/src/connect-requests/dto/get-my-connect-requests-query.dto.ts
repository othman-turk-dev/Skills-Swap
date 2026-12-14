import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ConnectRequestStatus } from '../../tools/enums/enums';

export type ConnectRequestDirection = 'sent' | 'received';

export class GetMyConnectRequestsQueryDto {
  @IsOptional()
  @IsIn(['sent', 'received'])
  direction?: ConnectRequestDirection;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      if (/^\d+$/.test(value)) {
        return Number(value);
      }

      const statusName = value as keyof typeof ConnectRequestStatus;
      return Object.prototype.hasOwnProperty.call(
        ConnectRequestStatus,
        statusName,
      )
        ? ConnectRequestStatus[statusName]
        : value;
    }

    return value;
  })
  @IsIn([
    ConnectRequestStatus.Pending,
    ConnectRequestStatus.Accepted,
    ConnectRequestStatus.Rejected,
    ConnectRequestStatus.Cancelled,
    ConnectRequestStatus.Expired,
    ConnectRequestStatus.InProgress,
    ConnectRequestStatus.Completed,
  ])
  status?: ConnectRequestStatus;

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
