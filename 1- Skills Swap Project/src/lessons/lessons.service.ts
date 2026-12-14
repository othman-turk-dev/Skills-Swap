
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository, SelectQueryBuilder } from 'typeorm';

import { Lesson } from './entity/lessons.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';

import {
    BalanceHoldStatus,
    ConnectRequestStatus,
    LessonStatus,
    SkillType,
    TransactionType,
} from '../tools/enums/enums';

import { CreateLessonDto } from './dto/create-lesson.dto';
import { User } from '../users/entity/users.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';
import { RescheduleLessonDto } from './dto/reschedule-lesson.dto';
import {
    GetMyLessonsQueryDto,
    MyLessonsCategory,
    MyLessonsRole,
} from './dto/get-my-lessons-query.dto';

interface MyLessonCountsRaw {
    pending: string | number | null;
    upcoming: string | number | null;
    awaitingCompletion: string | number | null;
    completed: string | number | null;
    disputedOrCancelled: string | number | null;
}

@Injectable()
export class LessonsService {
    constructor(
        @InjectRepository(Lesson)
        private readonly lessonRepository: Repository<Lesson>,

        @InjectRepository(ConnectRequest)
        private readonly connectRequestRepository: Repository<ConnectRequest>,

        @InjectRepository(Skill)
        private readonly skillRepository: Repository<Skill>,

        @InjectRepository(UserSkill)
        private readonly userSkillRepository: Repository<UserSkill>,
        private readonly dataSource: DataSource,

    ) { }

async getMyLessons(userId: number, query: GetMyLessonsQueryDto) {
        const baseQuery = this.createMyLessonsQuery(userId, query.role);
        const countRow = await baseQuery
            .clone()
            .select(
                'SUM(CASE WHEN lesson.status = :pendingStatus THEN 1 ELSE 0 END)',
                'pending',
            )
            .addSelect(
                `SUM(CASE WHEN lesson.status = :confirmedStatus
                    AND lesson.learnerConfirmedAt IS NULL
                    AND lesson.teacherConfirmedAt IS NULL
                    THEN 1 ELSE 0 END)`,
                'upcoming',
            )
            .addSelect(
                `SUM(CASE WHEN lesson.status = :confirmedStatus
                    AND (lesson.learnerConfirmedAt IS NOT NULL
                    OR lesson.teacherConfirmedAt IS NOT NULL)
                    THEN 1 ELSE 0 END)`,
                'awaitingCompletion',
            )
            .addSelect(
                'SUM(CASE WHEN lesson.status = :completedStatus THEN 1 ELSE 0 END)',
                'completed',
            )
            .addSelect(
                `SUM(CASE WHEN lesson.status IN (:...disputedOrCancelledStatuses)
                    THEN 1 ELSE 0 END)`,
                'disputedOrCancelled',
            )
            .setParameters({
                pendingStatus: LessonStatus.Pending,
                confirmedStatus: LessonStatus.Confirmed,
                completedStatus: LessonStatus.Completed,
                disputedOrCancelledStatuses: [
                    LessonStatus.Disputed,
                    LessonStatus.Cancelled,
                ],
            })
            .getRawOne<MyLessonCountsRaw>();

        const finalStatuses = [
            LessonStatus.Completed,
            LessonStatus.Cancelled,
            LessonStatus.Disputed,
        ];
        const totalQuery = this.createMyLessonsQuery(userId, query.role);
        this.applyMyLessonsCategory(totalQuery, query.category);

        const lessonIdsQuery = this.createMyLessonsQuery(userId, query.role);
        this.applyMyLessonsCategory(lessonIdsQuery, query.category);

        const [total, pagedLessonIds] = await Promise.all([
            totalQuery.getCount(),
            lessonIdsQuery
                .select('lesson.id', 'lessonId')
                .orderBy(
                    'CASE WHEN lesson.status IN (:...finalStatuses) THEN 1 ELSE 0 END',
                    'ASC',
                )
                .addOrderBy(
                    'CASE WHEN lesson.status IN (:...finalStatuses) THEN NULL ELSE lesson.lessonDate END',
                    'ASC',
                )
                .addOrderBy(
                    'CASE WHEN lesson.status IN (:...finalStatuses) THEN lesson.lessonDate ELSE NULL END',
                    'DESC',
                )
                .addOrderBy('lesson.id', 'ASC')
                .setParameter('finalStatuses', finalStatuses)
                .offset((query.page - 1) * query.limit)
                .limit(query.limit)
                .getRawMany<{ lessonId: number }>(),
        ]);
        const lessonIds = pagedLessonIds.map(({ lessonId }) =>
            Number(lessonId),
        );

        let lessons: Lesson[] = [];
        if (lessonIds.length > 0) {
            lessons = await this.createMyLessonsQuery(userId, query.role)
                .andWhere('lesson.id IN (:...lessonIds)', { lessonIds })
                .addSelect('connectRequest.id')
                .leftJoin('connectRequest.teacher', 'teacher')
                .addSelect(['teacher.id', 'teacher.fullName'])
                .leftJoin('connectRequest.learner', 'learner')
                .addSelect(['learner.id', 'learner.fullName'])
                .leftJoin('lesson.skill', 'skill')
                .addSelect(['skill.id', 'skill.name'])
                .leftJoin('lesson.balanceHold', 'balanceHold')
                .addSelect(['balanceHold.id', 'balanceHold.amount'])
                .getMany();

            const lessonPositionById = new Map(
                lessonIds.map((lessonId, index) => [lessonId, index]),
            );
            lessons.sort(
                (left, right) =>
                    lessonPositionById.get(left.id)! -
                    lessonPositionById.get(right.id)!,
            );
        }

        return {
            counts: {
                pending: Number(countRow?.pending ?? 0),
                upcoming: Number(countRow?.upcoming ?? 0),
                awaitingCompletion: Number(countRow?.awaitingCompletion ?? 0),
                completed: Number(countRow?.completed ?? 0),
                disputedOrCancelled: Number(countRow?.disputedOrCancelled ?? 0),
            },
            items: lessons.map((lesson) => {
                const hourlyRate = Number(lesson.hourlyRateSnapshot);
                const durationHours = Number(lesson.durationHours);
                const totalCost = lesson.balanceHold
                    ? Number(lesson.balanceHold.amount)
                    : Number((hourlyRate * durationHours).toFixed(2));

                return {
                    id: lesson.id,
                    role: query.role,
                    skill: {
                        id: lesson.skill.id,
                        name: lesson.skill.name,
                    },
                    teacher: {
                        id: lesson.connectRequest.teacher.id,
                        fullName: lesson.connectRequest.teacher.fullName,
                    },
                    learner: {
                        id: lesson.connectRequest.learner.id,
                        fullName: lesson.connectRequest.learner.fullName,
                    },
                    lessonDate: lesson.lessonDate,
                    durationHours,
                    hourlyRate,
                    totalCost,
                    status: LessonStatus[lesson.status],
                    learnerConfirmedAt: lesson.learnerConfirmedAt,
                    teacherConfirmedAt: lesson.teacherConfirmedAt,
                    createdAt: lesson.createdAt,
                };
            }),
            pagination: {
                page: query.page,
                limit: query.limit,
                total,
                totalPages: Math.ceil(total / query.limit),
            },
        };
    }

    private createMyLessonsQuery(
        userId: number,
        role: MyLessonsRole,
    ): SelectQueryBuilder<Lesson> {
        const participantRelation =
            role === 'Learner'
                ? 'connectRequest.learner'
                : 'connectRequest.teacher';

        return this.lessonRepository
            .createQueryBuilder('lesson')
            .innerJoin('lesson.connectRequest', 'connectRequest')
            .innerJoin(participantRelation, 'currentParticipant')
            .where('currentParticipant.id = :userId', { userId });
    }

    private applyMyLessonsCategory(
        queryBuilder: SelectQueryBuilder<Lesson>,
        category?: MyLessonsCategory,
    ): void {
        switch (category) {
            case 'pending':
                queryBuilder.andWhere('lesson.status = :categoryStatus', {
                    categoryStatus: LessonStatus.Pending,
                });
                break;
            case 'upcoming':
                queryBuilder
                    .andWhere('lesson.status = :categoryStatus', {
                        categoryStatus: LessonStatus.Confirmed,
                    })
                    .andWhere('lesson.learnerConfirmedAt IS NULL')
                    .andWhere('lesson.teacherConfirmedAt IS NULL');
                break;
            case 'awaiting_completion':
                queryBuilder
                    .andWhere('lesson.status = :categoryStatus', {
                        categoryStatus: LessonStatus.Confirmed,
                    })
                    .andWhere(
                        '(lesson.learnerConfirmedAt IS NOT NULL OR lesson.teacherConfirmedAt IS NOT NULL)',
                    );
                break;
            case 'completed':
                queryBuilder.andWhere('lesson.status = :categoryStatus', {
                    categoryStatus: LessonStatus.Completed,
                });
                break;
            case 'disputed_or_cancelled':
                queryBuilder.andWhere(
                    'lesson.status IN (:...categoryStatuses)',
                    {
                        categoryStatuses: [
                            LessonStatus.Disputed,
                            LessonStatus.Cancelled,
                        ],
                    },
                );
                break;
            default:
                break;
        }
    }

    async getLessonById(userId: number, lessonId: number) {
        if (lessonId < 1) {
            throw new BadRequestException('Invalid lesson ID');
        }

        const lesson = await this.lessonRepository
            .createQueryBuilder('lesson')
            .innerJoin('lesson.connectRequest', 'connectRequest')
            .addSelect('connectRequest.id')
            .innerJoin('connectRequest.teacher', 'teacher')
            .addSelect(['teacher.id', 'teacher.fullName'])
            .innerJoin('connectRequest.learner', 'learner')
            .addSelect(['learner.id', 'learner.fullName'])
            .innerJoin('lesson.skill', 'skill')
            .addSelect(['skill.id', 'skill.name'])
            .leftJoin('lesson.balanceHold', 'balanceHold')
            .addSelect(['balanceHold.id', 'balanceHold.amount'])
            .where('lesson.id = :lessonId', { lessonId })
            .getOne();

        if (!lesson) {
            throw new NotFoundException('Lesson not found');
        }

        const { teacher, learner } = lesson.connectRequest;
        if (teacher.id !== userId && learner.id !== userId) {
            throw new ForbiddenException('You are not a participant in this lesson');
        }

        const hourlyRate = Number(lesson.hourlyRateSnapshot);
        const durationHours = Number(lesson.durationHours);
        const totalCost = lesson.balanceHold
            ? Number(lesson.balanceHold.amount)
            : Number((hourlyRate * durationHours).toFixed(2));

        return {
            id: lesson.id,
            connectRequestId: lesson.connectRequest.id,
            status: LessonStatus[lesson.status],
            teacher: {
                id: teacher.id,
                fullName: teacher.fullName,
            },
            learner: {
                id: learner.id,
                fullName: learner.fullName,
            },
            skill: {
                id: lesson.skill.id,
                name: lesson.skill.name,
            },
            appointment: {
                lessonDate: lesson.lessonDate,
                durationHours,
                note: lesson.connectRequest.message,
            },
            pricing: {
                hourlyRate,
                totalCost,
            },
            confirmations: {
                learnerConfirmedAt: lesson.learnerConfirmedAt,
                teacherConfirmedAt: lesson.teacherConfirmedAt,
            },
            createdAt: lesson.createdAt,
        };
    }

    private async completeConnectRequestIfAllLessonsCompleted(
        manager: EntityManager,
        connectRequestId: number,
    ): Promise<void> {
        const lessonRepository = manager.getRepository(Lesson);
        const connectRequestRepository = manager.getRepository(ConnectRequest);

        const lessons = await lessonRepository
            .createQueryBuilder('lesson')
            .innerJoin('lesson.connectRequest', 'connectRequest')
            .select(['lesson.id', 'lesson.status'])
            .where('connectRequest.id = :connectRequestId', {
                connectRequestId,
            })
            .getMany();

        if (
            lessons.length === 0 ||
            lessons.some((lesson: Lesson) =>
                lesson.status !== LessonStatus.Completed
            )
        ) {
            return;
        }

        const connectRequest = await connectRequestRepository.findOne({
            where: { id: connectRequestId },
            lock: { mode: 'pessimistic_write' },
        });

        if (
            connectRequest &&
            connectRequest.status !== ConnectRequestStatus.Completed
        ) {
            connectRequest.status = ConnectRequestStatus.Completed;
            await connectRequestRepository.save(connectRequest);
        }
    }

    async createLesson(
        userId: number,
        connectRequestId: number,
        dto: CreateLessonDto,
    ) {

        const connectRequest =
            await this.connectRequestRepository.findOne({
                where: {
                    id: connectRequestId,
                },
                relations: {
                    teacher: true,
                    learner: true,
                },
            });

        if (!connectRequest) {
            throw new NotFoundException('Connect request not found');
        }

        if (connectRequest.teacher.id !== userId) {
            throw new BadRequestException(
                'Only the teacher can create a lesson',
            );
        }

        if (
            connectRequest.status !== ConnectRequestStatus.Accepted &&
            connectRequest.status !== ConnectRequestStatus.InProgress
        ) {
            throw new BadRequestException(
                'Lessons can only be created for accepted or in-progress connect requests',
            );
        }

        const lessonDate = new Date(dto.lessonDate);

        if (Number.isNaN(lessonDate.getTime())) {
            throw new BadRequestException('Invalid lesson date');
        }

        const skill = await this.skillRepository.findOne({
            where: {
                id: dto.skillId,
            },
        });

        if (!skill) {
            throw new NotFoundException('Skill not found');
        }

        const userSkill = await this.userSkillRepository.findOne({
            where: {
                user: {
                    id: connectRequest.teacher.id,
                },
                skill: {
                    id: dto.skillId,
                },
                skillType: SkillType.OFFER,
            },
        });

        if (!userSkill) {
            throw new BadRequestException(
                'Teacher does not offer this skill',
            );
        }

        if (userSkill.hourlyRate === null) {
            throw new BadRequestException(
                'Hourly rate is not available for this skill',
            );
        }

        const hourlyRate = Number(userSkill.hourlyRate);
        const totalCost = (
            dto.durationHours * hourlyRate
        ).toFixed(2);

        const lessonEndDate = new Date(
            lessonDate.getTime() +
            dto.durationHours * 60 * 60 * 1000,
        );

        const participantIds = [
            connectRequest.teacher.id,
            connectRequest.learner.id,
        ];

        const conflictingLesson =
            await this.lessonRepository
                .createQueryBuilder('lesson')
                .innerJoin('lesson.connectRequest', 'existingRequest')
                .innerJoin('existingRequest.teacher', 'existingTeacher')
                .innerJoin('existingRequest.learner', 'existingLearner')
                .where('lesson.status = :status', {
                    status: LessonStatus.Confirmed,
                })
                .andWhere(
                    `(
            existingTeacher.id IN (:...participantIds)
            OR existingLearner.id IN (:...participantIds)
          )`,
                    { participantIds },
                )
                .andWhere(
                    `lesson.lessonDate < :lessonEndDate
           AND TIMESTAMPADD(
             MINUTE,
             lesson.durationHours * 60,
             lesson.lessonDate
           ) > :lessonDate`,
                    {
                        lessonDate,
                        lessonEndDate,
                    },
                )
                .getOne();

        if (conflictingLesson) {
            throw new BadRequestException(
                'Teacher or learner already has a confirmed lesson at this time',
            );
        }

        const lesson = this.lessonRepository.create({
            connectRequest,
            skill,
            lessonDate,
            durationHours: dto.durationHours.toFixed(2),
            hourlyRateSnapshot: userSkill.hourlyRate,
            status: LessonStatus.Pending,
            learnerConfirmedAt: null,
            teacherConfirmedAt: null,
        });

        const savedLesson =
            await this.lessonRepository.save(lesson);

        if (
            connectRequest.status === ConnectRequestStatus.Accepted
        ) {
            connectRequest.status = ConnectRequestStatus.InProgress;

            await this.connectRequestRepository.save(connectRequest);
        }

        return {
            id: savedLesson.id,
            connectRequestId: connectRequest.id,
            teacherUserId: connectRequest.teacher.id,
            learnerUserId: connectRequest.learner.id,
            skill: {
                id: skill.id,
                name: skill.name,
            },
            lessonDate: savedLesson.lessonDate,
            durationHours: savedLesson.durationHours,
            hourlyRateSnapshot: savedLesson.hourlyRateSnapshot,
            totalCost,
            status: savedLesson.status,
            learnerConfirmedAt: savedLesson.learnerConfirmedAt,
            teacherConfirmedAt: savedLesson.teacherConfirmedAt,
            createdAt: savedLesson.createdAt,
        };
    }

    async acceptLesson(userId: number, lessonId: number) {
        return this.dataSource.transaction(async (manager) => {

            const learner = await manager.findOne(User, {
                where: {
                    id: userId,
                },
                lock: {
                    mode: 'pessimistic_write',
                },
            });

            if (!learner || learner.deletedAt !== null) {
                throw new NotFoundException('User not found');
            }

            const lesson = await manager.findOne(Lesson, {
                where: {
                    id: lessonId,
                },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                    skill: true,
                },
            });

            if (!lesson) {
                throw new NotFoundException('Lesson not found');
            }

            if (lesson.connectRequest.learner.id !== userId) {
                throw new BadRequestException(
                    'Only the learner can accept this lesson',
                );
            }

            if (lesson.status !== LessonStatus.Pending) {
                throw new BadRequestException(
                    'Only pending lessons can be accepted',
                );
            }

            const durationHundredths = Math.round(
                Number(lesson.durationHours) * 100,
            );

            const hourlyRateCents = Math.round(
                Number(lesson.hourlyRateSnapshot) * 100,
            );

            const totalCostCents = Math.round(
                (durationHundredths * hourlyRateCents) / 100,
            );

            const totalCost = (totalCostCents / 100).toFixed(2);

            if (totalCostCents <= 0) {
                throw new BadRequestException(
                    'Invalid lesson cost',
                );
            }

            const balanceResult = await manager
                .createQueryBuilder(BalanceTransaction, 'transaction')
                .select(
                    `
        COALESCE(
          SUM(
            CASE
              WHEN transaction.Type IN (:...positiveTypes)
                THEN transaction.Amount

              WHEN transaction.Type = :holdType
                THEN -transaction.Amount

              WHEN transaction.Type = :adjustmentType
                THEN transaction.Amount

              ELSE 0
            END
          ),
          0
        )
        `,
                    'balance',
                )
                .where('transaction.UserId = :userId', { userId })
                .setParameters({
                    positiveTypes: [
                        TransactionType.Purchase,
                        TransactionType.Release,
                        TransactionType.LessonEarn,
                        TransactionType.SignupBonus,
                    ],
                    holdType: TransactionType.Hold,
                    adjustmentType: TransactionType.AdminAdjustment,
                })
                .getRawOne();

            const availableBalanceCents = Math.round(
                Number(balanceResult.balance) * 100,
            );

            if (availableBalanceCents < totalCostCents) {
                throw new BadRequestException(
                    'Insufficient balance',
                );
            }

            const existingHold = await manager.findOne(BalanceHold, {
                where: {
                    lesson: {
                        id: lessonId,
                    },
                },
            });

            if (existingHold) {
                throw new BadRequestException(
                    'A balance hold already exists for this lesson',
                );
            }

            const balanceHold = manager.create(BalanceHold, {
                lesson,
                user: learner,
                amount: totalCost,
                status: BalanceHoldStatus.Active,
                releasedAt: null,
                consumedAt: null,
            });

            const savedHold = await manager.save(
                BalanceHold,
                balanceHold,
            );

            const balanceTransaction = manager.create(
                BalanceTransaction,
                {
                    user: learner,
                    amount: totalCost,
                    type: TransactionType.Hold,
                    lesson,
                    balanceHold: savedHold,
                    description: `Balance hold for lesson #${lessonId}`,
                },
            );

            await manager.save(
                BalanceTransaction,
                balanceTransaction,
            );

            lesson.status = LessonStatus.Confirmed;
            lesson.acceptedAt = new Date();

            const savedLesson = await manager.save(
                Lesson,
                lesson,
            );

            const remainingBalance = (
                (availableBalanceCents - totalCostCents) / 100
            ).toFixed(2);

            return {
                message: 'Lesson accepted and balance held successfully',
                lesson: {
                    id: savedLesson.id,
                    connectRequestId: lesson.connectRequest.id,
                    teacherUserId: lesson.connectRequest.teacher.id,
                    learnerUserId: lesson.connectRequest.learner.id,
                    skillId: lesson.skill.id,
                    lessonDate: lesson.lessonDate,
                    durationHours: lesson.durationHours,
                    hourlyRateSnapshot: lesson.hourlyRateSnapshot,
                    totalCost,
                    status: savedLesson.status,
                    createdAt: savedLesson.createdAt,
                },
                balance: {
                    previousBalance: (
                        availableBalanceCents / 100
                    ).toFixed(2),
                    heldAmount: totalCost,
                    availableBalance: remainingBalance,
                },
            };
        });
    }

    async rescheduleLesson(
        userId: number,
        lessonId: number,
        dto: RescheduleLessonDto,
    ) {
        const newLessonDate = new Date(dto.lessonDate);

        if (
            Number.isNaN(newLessonDate.getTime()) ||
            newLessonDate.getTime() <= Date.now()
        ) {
            throw new BadRequestException(
                'Lesson date must be in the future',
            );
        }

        return this.dataSource.transaction(async (manager) => {
            const lessonRepository = manager.getRepository(Lesson);
            const userRepository = manager.getRepository(User);

            const initialLesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                },
            });

            if (!initialLesson) {
                throw new NotFoundException('Lesson not found');
            }

            const teacherId = initialLesson.connectRequest.teacher.id;
            const learnerId = initialLesson.connectRequest.learner.id;

            if (teacherId !== userId) {
                throw new ForbiddenException(
                    'Only the teacher can reschedule this lesson',
                );
            }

            const participantIds = [teacherId, learnerId].sort(
                (a, b) => a - b,
            );

            for (const participantId of participantIds) {
                await userRepository.findOne({
                    where: { id: participantId },
                    lock: { mode: 'pessimistic_write' },
                });
            }

            const lesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                    skill: true,
                },
                lock: { mode: 'pessimistic_write' },
            });

            if (!lesson) {
                throw new NotFoundException('Lesson not found');
            }

            if (
                lesson.status !== LessonStatus.Pending &&
                lesson.status !== LessonStatus.Confirmed
            ) {
                throw new BadRequestException(
                    'This lesson cannot be rescheduled',
                );
            }

            const durationHours = Number(lesson.durationHours);

            const newLessonEnd = new Date(
                newLessonDate.getTime() + durationHours * 60 * 60 * 1000,
            );

            const conflictingLesson = await manager
                .createQueryBuilder(Lesson, 'lesson')
                .innerJoin('lesson.connectRequest', 'connectRequest')
                .innerJoin('connectRequest.learner', 'learner')
                .innerJoin('connectRequest.teacher', 'teacher')
                .where('lesson.status = :confirmedStatus', {
                    confirmedStatus: LessonStatus.Confirmed,
                })
                .andWhere('lesson.id != :lessonId', { lessonId })
                .andWhere(
                    '(learner.id IN (:...participantIds) OR teacher.id IN (:...participantIds))',
                    { participantIds },
                )
                .andWhere('lesson.lessonDate < :newLessonEnd', {
                    newLessonEnd,
                })
                .andWhere(
                    'TIMESTAMPADD(MINUTE, lesson.durationHours * 60, lesson.lessonDate) > :newLessonDate',
                    { newLessonDate },
                )
                .getOne();

            if (conflictingLesson) {
                throw new ConflictException(
                    'The selected time conflicts with another confirmed lesson',
                );
            }

            lesson.lessonDate = newLessonDate;

            const updatedLesson = await lessonRepository.save(lesson);

            const totalCostCents = Math.round(
                (Math.round(Number(updatedLesson.durationHours) * 100) *
                    Math.round(Number(updatedLesson.hourlyRateSnapshot) * 100)) /
                100,
            );

            return {
                id: updatedLesson.id,
                connectRequestId: initialLesson.connectRequest.id,
                teacherUserId: teacherId,
                learnerUserId: learnerId,
                skill: updatedLesson.skill,
                lessonDate: updatedLesson.lessonDate,
                durationHours: updatedLesson.durationHours,
                hourlyRateSnapshot: updatedLesson.hourlyRateSnapshot,
                totalCost: (totalCostCents / 100).toFixed(2),
                status: updatedLesson.status,
                createdAt: updatedLesson.createdAt,
            };
        });
    }

    async cancelLesson(userId: number, lessonId: number) {
        return this.dataSource.transaction(async (manager) => {
            const lessonRepository = manager.getRepository(Lesson);
            const userRepository = manager.getRepository(User);
            const holdRepository = manager.getRepository(BalanceHold);

            const initialLesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                },
            });

            if (!initialLesson) {
                throw new NotFoundException('Lesson not found');
            }

            const teacherId = initialLesson.connectRequest.teacher.id;
            const learnerId = initialLesson.connectRequest.learner.id;

            if (teacherId !== userId) {
                throw new ForbiddenException(
                    'Only the teacher can cancel this lesson',
                );
            }

            const participantIds = [teacherId, learnerId].sort(
                (a, b) => a - b,
            );

            for (const participantId of participantIds) {
                await userRepository.findOne({
                    where: { id: participantId },
                    lock: { mode: 'pessimistic_write' },
                });
            }

            const lesson = await lessonRepository
                .createQueryBuilder('lesson')
                .setLock('pessimistic_write')
                .where('lesson.id = :lessonId', { lessonId })
                .getOne();

            if (!lesson) {
                throw new NotFoundException('Lesson not found');
            }

            const fullLesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                    skill: true,
                },
            });

            if (!fullLesson) {
                throw new NotFoundException('Lesson not found');
            }

           if (
                fullLesson.status !== LessonStatus.Pending &&
                fullLesson.status !== LessonStatus.Confirmed
            ) {
                throw new BadRequestException(
                    'This lesson cannot be cancelled',
                );
            }

            const balanceHold = await holdRepository
                .createQueryBuilder('hold')
                .innerJoin('hold.lesson', 'lesson')
                .where('lesson.id = :lessonId', { lessonId })
                .setLock('pessimistic_write')
                .getOne();

            if (
                fullLesson.status === LessonStatus.Confirmed &&
                !balanceHold
            ) {
                throw new BadRequestException(
                    'Confirmed lesson has no balance hold',
                );
            }

            let releasedAmount = '0.00';

            if (balanceHold?.status === BalanceHoldStatus.Active) {
                balanceHold.status = BalanceHoldStatus.Released;
                balanceHold.releasedAt = new Date();
                balanceHold.consumedAt = null;

                await holdRepository.save(balanceHold);

                const releaseTransaction = manager.create(
                    BalanceTransaction,
                    {
                        user: fullLesson.connectRequest.learner,
                        amount: balanceHold.amount,
                        type: TransactionType.Release,
                        lesson: fullLesson,
                        balanceHold,
                        description: `Full balance refund for cancelled lesson #${lessonId}`,
                    },
                );

                await manager.save(
                    BalanceTransaction,
                    releaseTransaction,
                );

                releasedAmount = balanceHold.amount;
            } else if (
                balanceHold?.status === BalanceHoldStatus.Consumed
            ) {
                throw new BadRequestException(
                    'Cannot cancel a lesson with a consumed balance hold',
                );
            }

            fullLesson.status = LessonStatus.Cancelled;

            await lessonRepository.save(fullLesson);

            const balanceResult = await manager
                .createQueryBuilder(BalanceTransaction, 'transaction')
                .select(
                    `COALESCE(
          SUM(
            CASE
              WHEN transaction.Type IN (:...positiveTypes)
                THEN transaction.Amount
              WHEN transaction.Type = :holdType
                THEN -transaction.Amount
              WHEN transaction.Type = :adjustmentType
                THEN transaction.Amount
              ELSE 0
            END
          ), 0
        )`,
                    'balance',
                )
                .where('transaction.UserId = :learnerId', {
                    learnerId,
                })
                .setParameters({
                    positiveTypes: [
                        TransactionType.Purchase,
                        TransactionType.Release,
                        TransactionType.LessonEarn,
                        TransactionType.SignupBonus,
                    ],
                    holdType: TransactionType.Hold,
                    adjustmentType: TransactionType.AdminAdjustment,
                })
                .getRawOne();

            const availableBalance = Number(
                balanceResult?.balance ?? 0,
            );

            return {
                message: 'Lesson cancelled successfully',
                lesson: {
                    id: fullLesson.id,
                    status: fullLesson.status,
                    lessonDate: fullLesson.lessonDate,
                    durationHours: fullLesson.durationHours,
                    hourlyRateSnapshot: fullLesson.hourlyRateSnapshot,
                    totalCost: (
                        Number(fullLesson.durationHours) *
                        Number(fullLesson.hourlyRateSnapshot)
                    ).toFixed(2),
                },
                refund: {
                    released: releasedAmount !== '0.00',
                    amount: releasedAmount,
                },
                learner: {
                    userId: learnerId,
                    availableBalance: availableBalance.toFixed(2),
                },
            };
        });
    }

    async confirmCompletion(userId: number, lessonId: number) {
        return this.dataSource.transaction(async (manager) => {
            const lessonRepository = manager.getRepository(Lesson);
            const userRepository = manager.getRepository(User);
            const holdRepository = manager.getRepository(BalanceHold);

            const initialLesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                },
            });

            if (!initialLesson) {
                throw new NotFoundException('Lesson not found');
            }

            const teacherId = initialLesson.connectRequest.teacher.id;
            const learnerId = initialLesson.connectRequest.learner.id;

            if (userId !== teacherId && userId !== learnerId) {
                throw new ForbiddenException(
                    'You are not a participant in this lesson',
                );
            }

            const participantIds = [teacherId, learnerId].sort(
                (a, b) => a - b,
            );

            for (const participantId of participantIds) {
                await userRepository.findOne({
                    where: { id: participantId },
                    lock: { mode: 'pessimistic_write' },
                });
            }

            const lockedLesson = await lessonRepository
                .createQueryBuilder('lesson')
                .setLock('pessimistic_write')
                .where('lesson.id = :lessonId', { lessonId })
                .getOne();

            if (!lockedLesson) {
                throw new NotFoundException('Lesson not found');
            }

            const lesson = await lessonRepository.findOne({
                where: { id: lessonId },
                relations: {
                    connectRequest: {
                        teacher: true,
                        learner: true,
                    },
                    skill: true,
                },
            });

            if (!lesson) {
                throw new NotFoundException('Lesson not found');
            }

            if (lesson.status !== LessonStatus.Confirmed) {
                throw new BadRequestException(
                    'Only confirmed lessons can be completed',
                );
            }

            const isLearner = userId === learnerId;
            const isTeacher = userId === teacherId;

            if (isLearner && lesson.learnerConfirmedAt) {
                throw new BadRequestException(
                    'Learner has already confirmed completion',
                );
            }

            if (isTeacher && lesson.teacherConfirmedAt) {
                throw new BadRequestException(
                    'Teacher has already confirmed completion',
                );
            }

            const balanceHold = await holdRepository
                .createQueryBuilder('hold')
                .innerJoin('hold.lesson', 'lesson')
                .where('lesson.id = :lessonId', { lessonId })
                .setLock('pessimistic_write')
                .getOne();

            if (!balanceHold) {
                throw new BadRequestException(
                    'Balance hold not found for this lesson',
                );
            }

            if (balanceHold.status !== BalanceHoldStatus.Active) {
                throw new BadRequestException(
                    'Balance hold is not active',
                );
            }
            const confirmationTime = new Date();

            if (isLearner) {
                lesson.learnerConfirmedAt = confirmationTime;
            } else {
                lesson.teacherConfirmedAt = confirmationTime;
            }

            const bothConfirmed =
                lesson.learnerConfirmedAt !== null &&
                lesson.teacherConfirmedAt !== null;

            if (!bothConfirmed) {
                await lessonRepository.save(lesson);

                return {
                    message: 'Completion confirmation recorded. Waiting for the other participant',
                    lesson: {
                        id: lesson.id,
                        status: lesson.status,
                        lessonDate: lesson.lessonDate,
                        durationHours: lesson.durationHours,
                        learnerConfirmedAt: lesson.learnerConfirmedAt,
                        teacherConfirmedAt: lesson.teacherConfirmedAt,
                    },
                    completed: false,
                    waitingForOtherParty: true,
                };
            }

            const existingEarn = await manager
                .createQueryBuilder(BalanceTransaction, 'transaction')
                .innerJoin('transaction.lesson', 'lesson')
                .where('lesson.id = :lessonId', { lessonId })
                .andWhere('transaction.type = :earnType', {
                    earnType: TransactionType.LessonEarn,
                })
                .getOne();

            if (existingEarn) {
                throw new BadRequestException(
                    'Lesson earning transaction already exists',
                );
            }

            balanceHold.status = BalanceHoldStatus.Consumed;
            balanceHold.consumedAt = new Date();
            balanceHold.releasedAt = null;

            await holdRepository.save(balanceHold);

            const earnTransaction = manager.create(
                BalanceTransaction,
                {
                    user: lesson.connectRequest.teacher,
                    amount: balanceHold.amount,
                    type: TransactionType.LessonEarn,
                    lesson,
                    balanceHold,
                    description: `Earnings for completed lesson #${lesson.id}`,
                },
            );

            await manager.save(
                BalanceTransaction,
                earnTransaction,
            );

            lesson.status = LessonStatus.Completed;

            await lessonRepository.save(lesson);

            await this.completeConnectRequestIfAllLessonsCompleted(
                manager,
                lesson.connectRequest.id,
            );

            const balanceResult = await manager
                .createQueryBuilder(BalanceTransaction, 'transaction')
                .select(
                    `COALESCE(
          SUM(
            CASE
              WHEN transaction.Type IN (:...positiveTypes)
                THEN transaction.Amount
              WHEN transaction.Type = :holdType
                THEN -transaction.Amount
              WHEN transaction.Type = :adjustmentType
                THEN transaction.Amount
              ELSE 0
            END
          ), 0
        )`,
                    'balance',
                )
                .where('transaction.UserId = :teacherId', {
                    teacherId,
                })
                .setParameters({
                    positiveTypes: [
                        TransactionType.Purchase,
                        TransactionType.Release,
                        TransactionType.LessonEarn,
                        TransactionType.SignupBonus,
                    ],
                    holdType: TransactionType.Hold,
                    adjustmentType: TransactionType.AdminAdjustment,
                })
                .getRawOne();

            const availableBalance = Number(
                balanceResult?.balance ?? 0,
            );

            const hoursResult = await manager
                .createQueryBuilder(Lesson, 'lesson')
                .innerJoin('lesson.connectRequest', 'connectRequest')
                .innerJoin('connectRequest.teacher', 'teacher')
                .select(
                    'COALESCE(SUM(lesson.durationHours), 0)',
                    'totalHours',
                )
                .where('teacher.id = :teacherId', { teacherId })
                .andWhere('lesson.status = :completedStatus', {
                    completedStatus: LessonStatus.Completed,
                })
                .getRawOne();

            const totalTeachingHours = Number(
                hoursResult?.totalHours ?? 0,
            );

            return {
                message: 'Lesson completed successfully',
                completed: true,
                waitingForOtherParty: false,
                lesson: {
                    id: lesson.id,
                    status: lesson.status,
                    lessonDate: lesson.lessonDate,
                    durationHours: lesson.durationHours,
                    hourlyRateSnapshot: lesson.hourlyRateSnapshot,
                    totalCost: balanceHold.amount,
                    learnerConfirmedAt: lesson.learnerConfirmedAt,
                    teacherConfirmedAt: lesson.teacherConfirmedAt,
                },
                balanceHold: {
                    id: balanceHold.id,
                    status: balanceHold.status,
                    consumedAt: balanceHold.consumedAt,
                    amount: balanceHold.amount,
                },
                teacher: {
                    userId: teacherId,
                    earnedAmount: balanceHold.amount,
                    availableBalance: availableBalance.toFixed(2),
                    totalTeachingHours: totalTeachingHours.toFixed(2),
                },
            };
        });
    }

}
