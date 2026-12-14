
import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
    ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';

import { User } from '../users/entity/users.entity';
import { ConnectRequest } from './entity/connect-requests.entity';
import { CreateConnectRequestDto } from './dto/create-connect-request.dto';
import { ConnectRequestStatus, LessonStatus, SkillType, UserStatus } from '../tools/enums/enums';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { RespondConnectRequestDto } from './dto/respond-connect-request.dto';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';

@Injectable()
export class ConnectRequestsService {
    constructor(
        @InjectRepository(User)
        private readonly userRepository: Repository<User>,

        @InjectRepository(ConnectRequest)
        private readonly connectRequestRepository: Repository<ConnectRequest>,

        @InjectRepository(UserSocialLink)
        private readonly userSocialLinksRepository: Repository<UserSocialLink>,

        private readonly dataSource: DataSource,
    ) { }

    private async getSocialLinksByUserIds(
        userIds: number[],
        repository: Repository<UserSocialLink> = this.userSocialLinksRepository,
    ): Promise<Map<number, Array<{ platform: string; url: string }>>> {
        const rows = await repository
            .createQueryBuilder('socialLink')
            .innerJoin('socialLink.user', 'user')
            .select('user.id', 'userId')
            .addSelect('socialLink.platform', 'platform')
            .addSelect('socialLink.url', 'url')
            .where('user.id IN (:...userIds)', { userIds })
            .orderBy('socialLink.id', 'ASC')
            .getRawMany<{
                userId: number | string;
                platform: string;
                url: string;
            }>();

        const linksByUserId = new Map<
            number,
            Array<{ platform: string; url: string }>
        >();

        for (const row of rows) {
            const userId = Number(row.userId);
            const links = linksByUserId.get(userId) ?? [];
            links.push({ platform: row.platform, url: row.url });
            linksByUserId.set(userId, links);
        }

        return linksByUserId;
    }

    async createConnectRequest(
        learnerUserId: number,
        dto: CreateConnectRequestDto,
    ) {
        if (learnerUserId === dto.teacherUserId) {
            throw new BadRequestException(
                'You cannot send a connect request to yourself',
            );
        }

        return this.dataSource.transaction(async (manager) => {
            const userRepository = manager.getRepository(User);
            const requestRepository = manager.getRepository(ConnectRequest);
            const userSkillRepository = manager.getRepository(UserSkill);
            const participantIds = [
                learnerUserId,
                dto.teacherUserId,
            ].sort((a, b) => a - b);

            for (const participantId of participantIds) {
                await userRepository.findOne({
                    where: { id: participantId },
                    lock: { mode: 'pessimistic_write' },
                });
            }

            const learner = await userRepository.findOne({
                where: {
                    id: learnerUserId,
                    deletedAt: IsNull(),
                    userStatus: UserStatus.Active,
                },
                select: { id: true },
            });

            if (!learner) {
                throw new NotFoundException(
                    'Learner account not found or inactive',
                );
            }

            const teacher = await userRepository.findOne({
                where: {
                    id: dto.teacherUserId,
                    deletedAt: IsNull(),
                    userStatus: UserStatus.Active,
                },
                select: { id: true },
            });

            if (!teacher) {
                throw new NotFoundException(
                    'Teacher account not found or inactive',
                );
            }

            const hasOffer = await userSkillRepository.findOne({
                where: {
                    user: { id: dto.teacherUserId },
                    skillType: SkillType.OFFER,
                },
                select: { id: true },
            });

            if (!hasOffer) {
                throw new BadRequestException(
                    'Teacher does not offer any skill',
                );
            }

            const existingRequest = await requestRepository
                .createQueryBuilder('connectRequest')
                .innerJoin('connectRequest.learner', 'learner')
                .innerJoin('connectRequest.teacher', 'teacher')
                .where('learner.id = :learnerUserId', { learnerUserId })
                .andWhere('teacher.id = :teacherUserId', {
                    teacherUserId: dto.teacherUserId,
                })
                .andWhere('connectRequest.status IN (:...activeStatuses)', {
                    activeStatuses: [
                        ConnectRequestStatus.Pending,
                        ConnectRequestStatus.Accepted,
                        ConnectRequestStatus.InProgress,
                    ],
                })
                .getOne();

            if (existingRequest) {
                throw new ConflictException(
                    'An active connect request already exists',
                );
            }

            const connectRequest = requestRepository.create({
                learner,
                teacher,
                message: dto.message ?? null,
                status: ConnectRequestStatus.Pending,
            });

            return requestRepository.save(connectRequest);
        });
    }

    async respondToConnectRequest(
        userId: number,
        requestId: number,
        dto: RespondConnectRequestDto,
    ) {
        return this.dataSource.transaction(async (manager) => {
            const requestRepository = manager.getRepository(ConnectRequest);
            const request = await requestRepository
                .createQueryBuilder('request')
                .innerJoin('request.learner', 'learner')
                .addSelect('learner.id')
                .innerJoin('request.teacher', 'teacher')
                .addSelect('teacher.id')
                .where('request.id = :requestId', { requestId })
                .setLock('pessimistic_write')
                .getOne();

            if (!request) {
                throw new NotFoundException('Connect request not found');
            }

            if (request.status !== ConnectRequestStatus.Pending) {
                throw new BadRequestException(
                    'Only pending connect requests can be answered',
                );
            }

            const isAuthorized =
                dto.action === 'Cancel'
                    ? request.learner.id === userId
                    : request.teacher.id === userId;

            if (!isAuthorized) {
                throw new ForbiddenException(
                    'You are not allowed to perform this action',
                );
            }

            const statusByAction = {
                Accept: ConnectRequestStatus.Accepted,
                Reject: ConnectRequestStatus.Rejected,
                Cancel: ConnectRequestStatus.Cancelled,
            } satisfies Record<
                RespondConnectRequestDto['action'],
                ConnectRequestStatus
            >;

            request.status = statusByAction[dto.action];
            const updatedRequest = await requestRepository.save(request);

            const response = {
                id: updatedRequest.id,
                status: ConnectRequestStatus[updatedRequest.status],
                message: updatedRequest.message,
                createdAt: updatedRequest.createdAt,
            };

            if (dto.action !== 'Accept') {
                return response;
            }

            const socialLinksRepository = manager.getRepository(UserSocialLink);
            const linksByUserId = await this.getSocialLinksByUserIds(
                [request.learner.id, request.teacher.id],
                socialLinksRepository,
            );

            return {
                ...response,
                contacts: {
                    learner: linksByUserId.get(request.learner.id) ?? [],
                    teacher: linksByUserId.get(request.teacher.id) ?? [],
                },
            };
        });
    }

    async getMyConnectRequests(
        userId: number,
        page = 1,
        limit = 10,
        direction?: 'sent' | 'received',
        status?: ConnectRequestStatus,
    ) {
        if (page < 1 || limit < 1 || limit > 100) {
            throw new BadRequestException(
                'Invalid pagination parameters',
            );
        }

        const user = await this.userRepository.findOne({
            where: {
                id: userId,
                deletedAt: IsNull(),
                userStatus: UserStatus.Active,
            },
            select: { id: true },
        });

        if (!user) {
            throw new NotFoundException('User not found or inactive');
        }

        const baseQuery = this.connectRequestRepository
            .createQueryBuilder('request')
            .innerJoin('request.learner', 'learner')
            .innerJoin('request.teacher', 'teacher')
            .where(direction === 'sent'
                ? 'learner.id = :userId'
                : direction === 'received'
                    ? 'teacher.id = :userId'
                    : '(learner.id = :userId OR teacher.id = :userId)',
                { userId },
            );

        const countRow = await baseQuery
            .clone()
            .select(
                'SUM(CASE WHEN request.status = :pendingStatus THEN 1 ELSE 0 END)',
                'Pending',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :acceptedStatus THEN 1 ELSE 0 END)',
                'Accepted',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :rejectedStatus THEN 1 ELSE 0 END)',
                'Rejected',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :cancelledStatus THEN 1 ELSE 0 END)',
                'Cancelled',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :expiredStatus THEN 1 ELSE 0 END)',
                'Expired',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :inProgressStatus THEN 1 ELSE 0 END)',
                'InProgress',
            )
            .addSelect(
                'SUM(CASE WHEN request.status = :completedStatus THEN 1 ELSE 0 END)',
                'Completed',
            )

            .setParameters({
                pendingStatus: ConnectRequestStatus.Pending,
                acceptedStatus: ConnectRequestStatus.Accepted,
                rejectedStatus: ConnectRequestStatus.Rejected,
                cancelledStatus: ConnectRequestStatus.Cancelled,
                expiredStatus: ConnectRequestStatus.Expired,
                inProgressStatus: ConnectRequestStatus.InProgress,
                completedStatus: ConnectRequestStatus.Completed,
            })
            .getRawOne<Record<string, string | number | null>>();

        const resultsQuery = baseQuery
            .clone()
            .select('request.id', 'id')
            .addSelect('request.message', 'message')
            .addSelect('request.status', 'status')
            .addSelect('request.createdAt', 'createdAt')
            .addSelect('learner.id', 'learnerId')
            .addSelect('learner.fullName', 'learnerFullName')
            .addSelect('learner.profileImage', 'learnerProfileImage')
            .addSelect('teacher.id', 'teacherId')
            .addSelect('teacher.fullName', 'teacherFullName')
            .addSelect('teacher.profileImage', 'teacherProfileImage');

        if (status !== undefined) {
            resultsQuery.andWhere('request.status = :status', { status });
        }
          
        const totalRow = await resultsQuery
            .clone()
            .select('COUNT(request.id)', 'total')
            .getRawOne<{ total: string | number }>();

        const requests = await resultsQuery
            .orderBy('request.createdAt', 'DESC')
            .addOrderBy('request.id', 'DESC')
            .offset((page - 1) * limit)
            .limit(limit)
            .getRawMany<{
                id: number;
                message: string | null;
                status: ConnectRequestStatus;
                createdAt: Date;
                learnerId: number;
                learnerFullName: string;
                learnerProfileImage: string | null;
                teacherId: number;
                teacherFullName: string;
                teacherProfileImage: string | null;
            }>();

        const total = Number(totalRow?.total ?? 0);

        const data = requests.map((request) => {
            const isSent = Number(request.learnerId) === userId;
            const otherUser = isSent
                ? {
                    id: Number(request.teacherId),
                    fullName: request.teacherFullName,
                    profileImage: request.teacherProfileImage,
                }
                : {
                    id: Number(request.learnerId),
                    fullName: request.learnerFullName,
                    profileImage: request.learnerProfileImage,
                };

            return {
                id: request.id,
                direction: isSent ? 'Sent' : 'Received',
                message: request.message,
                status: Number(request.status),
                createdAt: request.createdAt,
                otherUser: {
                    id: otherUser.id,
                    fullName: otherUser.fullName,
                    profileImage: otherUser.profileImage,
                },
            };
        });

        return {
            data,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
            statusCounts: {
                Pending: Number(countRow?.Pending ?? 0),
                Accepted: Number(countRow?.Accepted ?? 0),
                Rejected: Number(countRow?.Rejected ?? 0),
                Cancelled: Number(countRow?.Cancelled ?? 0),
                Expired: Number(countRow?.Expired ?? 0),
                InProgress: Number(countRow?.InProgress ?? 0),
                Completed: Number(countRow?.Completed ?? 0),
            },
        };
    }

    async getConnectRequestById(
        userId: number,
        requestId: number,
    ) {
        const request = await this.connectRequestRepository
            .createQueryBuilder('request')
            .innerJoin('request.learner', 'learner')
            .innerJoin('request.teacher', 'teacher')
            .leftJoin('request.lessons', 'lessons')
            .leftJoin('lessons.skill', 'lessonSkill')
            .leftJoin('lessons.balanceHold', 'balanceHold')
            .addSelect([
                'request.id',
                'request.message',
                'request.status',
                'request.createdAt',
                'learner.id',
                'learner.fullName',
                'learner.profileImage',
                'teacher.id',
                'teacher.fullName',
                'teacher.profileImage',
                'lessons.id',
                'lessons.lessonDate',
                'lessons.durationHours',
                'lessons.hourlyRateSnapshot',
                'lessons.status',
                'lessons.learnerConfirmedAt',
                'lessons.teacherConfirmedAt',
                'lessons.createdAt',
                'lessonSkill.id',
                'lessonSkill.name',
                'balanceHold.id',
                'balanceHold.amount',
            ])
            .where('request.id = :requestId', { requestId })
            .orderBy('lessons.lessonDate', 'DESC')
            .getOne();

        if (!request) {
            throw new NotFoundException('Connect request not found');
        }

        if (
            request.learner.id !== userId &&
            request.teacher.id !== userId
        ) {
            throw new ForbiddenException(
                'You are not a participant in this connect request',
            );
        }

        const contactsAvailable = [
            ConnectRequestStatus.Accepted,
            ConnectRequestStatus.InProgress,
            ConnectRequestStatus.Completed,
        ].includes(request.status);
        const linksByUserId = contactsAvailable
            ? await this.getSocialLinksByUserIds([
                request.learner.id,
                request.teacher.id,
            ])
            : new Map<number, Array<{ platform: string; url: string }>>();

        return {
            id: request.id,
            message: request.message,
            status: request.status,
            createdAt: request.createdAt,

            learner: {
                id: request.learner.id,
                fullName: request.learner.fullName,
                profileImage: request.learner.profileImage,
                socialLinks: linksByUserId.get(request.learner.id) ?? [],
            },

            teacher: {
                id: request.teacher.id,
                fullName: request.teacher.fullName,
                profileImage: request.teacher.profileImage,
                socialLinks: linksByUserId.get(request.teacher.id) ?? [],
            },
            lessons: (request.lessons ?? []).map((lesson) => {
                const hourlyRate = Number(lesson.hourlyRateSnapshot);
                const durationHours = Number(lesson.durationHours);
                const totalCost = lesson.balanceHold
                    ? Number(lesson.balanceHold.amount)
                    : Number((hourlyRate * durationHours).toFixed(2));

                return {
                    id: lesson.id,
                    skill: {
                        id: lesson.skill.id,
                        name: lesson.skill.name,
                    },
                    lessonDate: lesson.lessonDate,
                    durationHours,
                    hourlyRateSnapshot: hourlyRate,
                    totalCost,
                    status: LessonStatus[lesson.status],
                    learnerConfirmedAt: lesson.learnerConfirmedAt,
                    teacherConfirmedAt: lesson.teacherConfirmedAt,
                    createdAt: lesson.createdAt,
                };
            }),
        };
    }
}
