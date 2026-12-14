import { IsIn } from 'class-validator';
import { UserStatus } from '../../tools/enums/enums';

const userStatusNames = Object.keys(UserStatus).filter((key) =>
  Number.isNaN(Number(key)),
);

export class UpdateAdminUserStatusDto {
  @IsIn(userStatusNames)
  status: keyof typeof UserStatus;
}
