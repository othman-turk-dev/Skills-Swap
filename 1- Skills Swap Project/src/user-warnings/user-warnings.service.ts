import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { User } from '../users/entity/users.entity';
import { UserWarning } from './entity/user-warnings.entity';
import { WarningType } from '../tools/enums/enums';
import { CreateUserWarningDto } from './dto/create-user-warning.dto';
import { GetAdminWarningsQueryDto } from './dto/get-admin-warnings-query.dto';
@Injectable()
export class UserWarningsService {
    constructor(
        @InjectRepository(User)
        private readonly users: Repository<User>,
        @InjectRepository(UserWarning)
        private readonly userWarningRepository: Repository<UserWarning>,
    ) { }
    async getAdminWarnings(
        adminId: number,
        query: GetAdminWarningsQueryDto,
    ) {
        const admin = await this.users.findOne({
            where: {
                id: adminId,
                isAdmin: true,
                deletedAt: IsNull(),
            },
            select: { id: true },
        });

        if (!admin) {
            throw new ForbiddenException('Admin access required');
        }

        const baseQuery = this.userWarningRepository
            .createQueryBuilder('warning')
            .innerJoin('warning.user', 'user');

        const totalRow = await baseQuery
            .clone()
            .select('COUNT(warning.id)', 'total')
            .getRawOne<{ total: string | number }>();
        const total = Number(totalRow?.total ?? 0);

        const rows = await baseQuery
            .clone()
            .select('warning.id', 'id')
            .addSelect('warning.warningType', 'warningType')
            .addSelect('warning.reason', 'reason')
            .addSelect('warning.createdAt', 'createdAt')
            .addSelect('user.id', 'userId')
            .addSelect('user.fullName', 'fullName')
            .orderBy('warning.createdAt', 'DESC')
            .addOrderBy('warning.id', 'DESC')
            .offset((query.page - 1) * query.pageSize)
            .limit(query.pageSize)
            .getRawMany<{
                id: number | string;
                warningType: WarningType | number | string;
                reason: string;
                createdAt: Date;
                userId: number | string;
                fullName: string;
            }>();

        const pageUserIds = [...new Set(rows.map((row) => Number(row.userId)))];
        const pageUserWarningCounts = pageUserIds.length
            ? await this.userWarningRepository
                .createQueryBuilder('warning')
                .innerJoin('warning.user', 'user')
                .select('user.id', 'userId')
                .addSelect('COUNT(warning.id)', 'warningsCount')
                .where('user.id IN (:...userIds)', { userIds: pageUserIds })
                .groupBy('user.id')
                .getRawMany<{
                    userId: number | string;
                    warningsCount: number | string;
                }>()
            : [];
        const warningCountsByUserId = new Map(
            pageUserWarningCounts.map((row) => [
                Number(row.userId),
                Number(row.warningsCount),
            ]),
        );

        const frequentWarningsUsers = await this.userWarningRepository
            .createQueryBuilder('warning')
            .innerJoin('warning.user', 'user')
            .select('user.id', 'userId')
            .addSelect('user.fullName', 'fullName')
            .addSelect('COUNT(warning.id)', 'warningsCount')
            .groupBy('user.id')
            .addGroupBy('user.fullName')
            .having('COUNT(warning.id) > :minimumWarnings', {
                minimumWarnings: 1,
            })
            .orderBy('COUNT(warning.id)', 'DESC')
            .addOrderBy('user.id', 'ASC')
            .getRawMany<{
                userId: number | string;
                fullName: string;
                warningsCount: number | string;
            }>();

        return {
            warnings: {
                data: rows.map((row) => ({
                    id: Number(row.id),
                    user: {
                        id: Number(row.userId),
                        fullName: row.fullName,
                    },
                    warningType: WarningType[Number(row.warningType)],
                    reason: row.reason,
                    createdAt: row.createdAt,
                    userWarningsCount:
                        warningCountsByUserId.get(Number(row.userId)) ?? 0,
                })),
                page: query.page,
                pageSize: query.pageSize,
                total,
                totalPages: Math.ceil(total / query.pageSize),
            },
            frequentWarningsUsers: frequentWarningsUsers.map((row) => ({
                userId: Number(row.userId),
                fullName: row.fullName,
                warningsCount: Number(row.warningsCount),
            })),
        };
    }

    async createUserWarning(
        adminId: number,
        userId: number,
        dto: CreateUserWarningDto,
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

        if (adminId === userId) {
            throw new BadRequestException(
                'You cannot issue a warning to yourself',
            );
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

        const warning = this.userWarningRepository.create({
            warningType: dto.warningType,
            reason: dto.reason,
            notes: dto.notes ?? null,
            user: { id: userId } as User,
            admin: { id: adminId } as User,
        });

        const savedWarning =
            await this.userWarningRepository.save(warning);

        return {
            id: savedWarning.id,
            userId,
            adminId,
            warningType: savedWarning.warningType,
            reason: savedWarning.reason,
            notes: savedWarning.notes,
            createdAt: savedWarning.createdAt,
        };
    }
}
