import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { IsNull, Repository } from 'typeorm';
import { UserBadge } from './entity/user-badges.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Badge } from '../badges/entity/badges.entity';
import { User } from '../users/entity/users.entity';
import { CreateUserBadgeDto } from './dto/create-user-badge.dto';

@Injectable()
export class UserBadgesService {
    constructor(
        @InjectRepository(UserBadge)
        private readonly userBadgeRepository: Repository<UserBadge>,
        @InjectRepository(User)
        private readonly users: Repository<User>,
        @InjectRepository(Badge)
        private readonly badgeRepository: Repository<Badge>,
    ) { }
    async getMyBadges(userId: number) {
        const userBadges = await this.userBadgeRepository.find({
            where: {
                user: { id: userId },
            },
            relations: {
                badge: true,
                awardedBy: true,
                revokedBy: true,
            },
            order: {
                awardedAt: 'DESC',
            },
        });

        return {
            items: userBadges.map((userBadge) => ({
                userBadgeId: userBadge.id,
                badgeId: userBadge.badge.id,
                badgeName: userBadge.badge.name,
                badgeDescription: userBadge.badge.description,

                awardedByUserId: userBadge.awardedBy?.id ?? null,
                awardedAt: userBadge.awardedAt,

                revokedByUserId: userBadge.revokedBy?.id ?? null,
                revokedAt: userBadge.revokedAt,
            })),

            totalCount: userBadges.length,
        };
    }

    async awardBadge(
        adminId: number,
        userId: number,
        dto: CreateUserBadgeDto,
    ) {
        const admin = await this.users.findOne({
            where: {
                id: adminId,
                isAdmin: true,
                deletedAt: IsNull(),
            },
        });

        if (!admin) {
            throw new ForbiddenException('Admin access required');
        }

        const user = await this.users.findOne({
            where: {
                id: userId,
                deletedAt: IsNull(),
            },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        const badge = await this.badgeRepository.findOne({
            where: {
                id: dto.badgeId,
            },
        });

        if (!badge) {
            throw new NotFoundException('Badge not found');
        }

        const existingUserBadge = await this.userBadgeRepository.findOne({
            where: {
                user: { id: userId },
                badge: { id: dto.badgeId },
                revokedAt: IsNull(),
            },
        });

        if (existingUserBadge) {
            throw new ConflictException(
                'User already has this badge',
            );
        }

        const userBadge = this.userBadgeRepository.create({
            user: { id: userId } as User,
            badge: { id: badge.id } as Badge,
            awardedBy: { id: adminId } as User,
            awardedAt: new Date(),
            revokedBy: null,
            revokedAt: null,
        });

        const savedUserBadge =
            await this.userBadgeRepository.save(userBadge);

        return {
            userBadgeId: savedUserBadge.id,
            userId,
            badgeId: badge.id,
            badgeName: badge.name,
            badgeDescription: badge.description,
            awardedByUserId: adminId,
            awardedAt: savedUserBadge.awardedAt,
            revokedByUserId: null,
            revokedAt: null,
        };
    }
    
    async revokeBadge(
        adminId: number,
        userBadgeId: number,
    ) {
        const admin = await this.users.findOne({
            where: {
                id: adminId,
                isAdmin: true,
                deletedAt: IsNull(),
            },
        });

        if (!admin) {
            throw new ForbiddenException('Admin access required');
        }

        const userBadge = await this.userBadgeRepository.findOne({
            where: {
                id: userBadgeId,
            },
            relations: {
                user: true,
                badge: true,
                awardedBy: true,
                revokedBy: true,
            },
        });

        if (!userBadge) {
            throw new NotFoundException('User badge not found');
        }

        if (userBadge.revokedAt !== null) {
            throw new ConflictException(
                'This badge has already been revoked',
            );
        }

        userBadge.revokedBy = { id: adminId } as User;
        userBadge.revokedAt = new Date();

        const savedUserBadge =
            await this.userBadgeRepository.save(userBadge);

        return {
            userBadgeId: savedUserBadge.id,
            userId: savedUserBadge.user.id,
            badgeId: savedUserBadge.badge.id,
            badgeName: savedUserBadge.badge.name,
            badgeDescription: savedUserBadge.badge.description,

            awardedByUserId: savedUserBadge.awardedBy?.id ?? null,
            awardedAt: savedUserBadge.awardedAt,

            revokedByUserId: savedUserBadge.revokedBy?.id ?? null,
            revokedAt: savedUserBadge.revokedAt,
        };
    }
}
