import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateDisputeDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  description: string;
}
