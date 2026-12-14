import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateDisputeSubmissionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  description: string;
}
