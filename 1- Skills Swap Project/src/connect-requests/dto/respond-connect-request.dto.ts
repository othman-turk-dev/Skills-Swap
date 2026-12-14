import { IsIn } from 'class-validator';

export type ConnectRequestAction = 'Accept' | 'Reject' | 'Cancel';

export class RespondConnectRequestDto {
  @IsIn(['Accept', 'Reject', 'Cancel'])
  action: ConnectRequestAction;
}
