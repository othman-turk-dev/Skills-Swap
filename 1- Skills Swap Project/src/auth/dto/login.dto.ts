import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  PhoneNumber: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  Password: string;
}
