import {
    IsInt,
    Min,
} from 'class-validator';

export class CreateUserBadgeDto {
    @IsInt()
    @Min(1)
    badgeId: number;
}