import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateConnectRequestDto {
    @IsInt()
    @Min(1)
    teacherUserId: number;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    message?: string;
}