import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { User } from '../users/entity/users.entity';
import {
  BalanceHoldStatus,
  DisputeAIPriority,
  DisputeStatus,
  LessonStatus,
  TransactionType,
} from '../tools/enums/enums';
import { EvidenceFileStorageService } from '../Files/evidence-file-storage.service';
import type { StoredEvidenceFile } from '../Files/evidence-file-storage.service';
import type { UploadedEvidenceFile } from '../Files/uploaded-evidence-file';
import {
  DisputeAIPrioritizationService,
  type DisputeAIPrioritizationResult,
  type PreparedDisputeForAIPrioritization,
} from '../ai/dispute-ai-prioritization.service';
import { DisputeEvidence } from './entity/dispute-evidence.entity';
import { DisputeSubmission } from './entity/dispute-submission.entity';
import { Dispute } from './entity/disputes.entity';
import { CreateDisputeDto } from './dto/create-dispute.dto';
import { GetMyDisputesQueryDto } from './dto/get-my-disputes-query.dto';
import { GetAdminDisputesQueryDto } from './dto/get-admin-disputes-query.dto';
import { CreateDisputeSubmissionDto } from './dto/create-dispute-submission.dto';
import {
  DisputeDecision,
  ResolveDisputeDto,
} from './dto/resolve-dispute.dto';

const decimalToCents = (value: string | number): bigint => {
  const amount = String(value);
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(amount);

  if (!match) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }

  const cents =
    BigInt(match[2]) * 100n +
    BigInt((match[3] ?? '').padEnd(2, '0').slice(0, 2));
  return match[1] === '-' ? -cents : cents;
};

const centsToDecimal = (cents: bigint): string =>
  `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;

@Injectable()
export class DisputesService {
  constructor(
    @InjectRepository(Dispute)
    private readonly disputeRepository: Repository<Dispute>,
    private readonly dataSource: DataSource,
    private readonly evidenceFileStorage: EvidenceFileStorageService,
    private readonly disputeAIPrioritizationService: DisputeAIPrioritizationService,
  ) {}

  async getMyDisputes(userId: number, query: GetMyDisputesQueryDto) {
    const page = query.page;
    const limit = query.limit;
    const [disputes, totalCount] = await this.disputeRepository
      .createQueryBuilder('dispute')
      .innerJoinAndSelect('dispute.lesson', 'lesson')
      .innerJoin('lesson.connectRequest', 'connectRequest')
      .innerJoin('connectRequest.teacher', 'teacher')
      .innerJoin('connectRequest.learner', 'learner')
      .where('(teacher.id = :userId OR learner.id = :userId)', { userId })
      .orderBy('dispute.createdAt', 'DESC')
      .addOrderBy('dispute.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: disputes.map((dispute) => ({
        id: dispute.id,
        lessonId: dispute.lesson.id,
        status: dispute.status,
        createdAt: dispute.createdAt,
      })),
      totalCount,
      page,
      limit,
    };
  }

  async getAllDisputes(query: GetAdminDisputesQueryDto) {
    const fromDateValue = query.fromDate;
    const toDateValue = query.toDate;
    const fromDate = fromDateValue ? new Date(fromDateValue) : undefined;
    const toDate = toDateValue ? new Date(toDateValue) : undefined;

    if (toDate && toDateValue && /^\d{4}-\d{2}-\d{2}$/.test(toDateValue)) {
      toDate.setUTCHours(23, 59, 59, 999);
    }

    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException('fromDate must not be after toDate');
    }

    const queryBuilder = this.disputeRepository
      .createQueryBuilder('dispute')
      .innerJoinAndSelect('dispute.lesson', 'lesson')
      .innerJoinAndSelect('lesson.connectRequest', 'connectRequest')
      .innerJoinAndSelect('connectRequest.teacher', 'teacher')
      .innerJoinAndSelect('connectRequest.learner', 'learner')
      .select([
        'dispute.id',
        'dispute.status',
        'dispute.createdAt',
        'dispute.aiPriority',
        'dispute.aiPriorityReason',
        'dispute.aiPriorityUpdatedAt',
        'lesson.id',
        'connectRequest.id',
        'teacher.id',
        'teacher.fullName',
        'learner.id',
        'learner.fullName',
      ]);

    if (query.status !== undefined) {
      queryBuilder.andWhere('dispute.status = :status', {
        status: query.status,
      });
    }
    if (query.AIPriority !== undefined) {
      queryBuilder.andWhere('dispute.aiPriority = :aiPriority', {
        aiPriority: query.AIPriority,
      });
    }
    if (query.lessonId !== undefined) {
      queryBuilder.andWhere('lesson.id = :lessonId', {
        lessonId: query.lessonId,
      });
    }
    if (query.teacherUserId !== undefined) {
      queryBuilder.andWhere('teacher.id = :teacherUserId', {
        teacherUserId: query.teacherUserId,
      });
    }
    if (query.learnerUserId !== undefined) {
      queryBuilder.andWhere('learner.id = :learnerUserId', {
        learnerUserId: query.learnerUserId,
      });
    }
    if (fromDate) {
      queryBuilder.andWhere('dispute.createdAt >= :fromDate', { fromDate });
    }
    if (toDate) {
      queryBuilder.andWhere('dispute.createdAt <= :toDate', { toDate });
    }

    const [disputes, totalCount] = await queryBuilder
      .addSelect(
        'CASE WHEN dispute.aiPriority IS NULL THEN 1 ELSE 0 END',
        'priorityNullOrder',
      )
      .addSelect(
        `CASE dispute.aiPriority
          WHEN '${DisputeAIPriority.Critical}' THEN 0
          WHEN '${DisputeAIPriority.High}' THEN 1
          WHEN '${DisputeAIPriority.Medium}' THEN 2
          WHEN '${DisputeAIPriority.Low}' THEN 3
          ELSE 4
        END`,
        'priorityOrder',
      )
      .orderBy('priorityNullOrder', 'ASC')
      .addOrderBy('priorityOrder', 'ASC')
      .addOrderBy('dispute.createdAt', 'DESC')
      .addOrderBy('dispute.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return {
      items: disputes.map((dispute) => ({
        id: dispute.id,
        lessonId: dispute.lesson.id,
        status: dispute.status,
        aiPriority: dispute.aiPriority,
        aiPriorityReason: dispute.aiPriorityReason,
        aiPriorityUpdatedAt: dispute.aiPriorityUpdatedAt,
        teacher: {
          id: dispute.lesson.connectRequest.teacher.id,
          fullName: dispute.lesson.connectRequest.teacher.fullName,
        },
        learner: {
          id: dispute.lesson.connectRequest.learner.id,
          fullName: dispute.lesson.connectRequest.learner.fullName,
        },
        createdAt: dispute.createdAt,
      })),
      totalCount,
      page: query.page,
      limit: query.limit,
    };
  }

  async getAdminDisputeDetails(disputeId: number) {
    const dispute = await this.disputeRepository.findOne({
      where: { id: disputeId },
      relations: {
        lesson: {
          skill: true,
          connectRequest: {
            teacher: true,
            learner: true,
          },
          balanceHold: true,
        },
        submissions: {
          submittedByUser: true,
        },
        evidences: {
          submittedByUser: true,
        },
      },
    });

    if (!dispute) {
      throw new NotFoundException('Dispute not found');
    }

    const { lesson } = dispute;
    const { teacher, learner } = lesson.connectRequest;
    const balanceHold = lesson.balanceHold;
    const totalCost = balanceHold
      ? Number(balanceHold.amount)
      : Number(
          (
            Math.round(
              Number(lesson.hourlyRateSnapshot) *
                Number(lesson.durationHours) *
                100,
            ) / 100
          ).toFixed(2),
        );
    const orderedSubmissions = [...dispute.submissions].sort(
      (left, right) =>
        left.createdAt.getTime() - right.createdAt.getTime() ||
        left.id - right.id,
    );
    const evidenceBySubmissionId = new Map<number, DisputeEvidence[]>();

    for (const evidence of dispute.evidences) {
      const authorSubmissions = orderedSubmissions.filter(
        (submission) =>
          submission.submittedByUser.id === evidence.submittedByUser.id,
      );
      const priorSubmissions = authorSubmissions.filter(
        (submission) => submission.createdAt <= evidence.createdAt,
      );
      const submission =
        priorSubmissions[priorSubmissions.length - 1] ??
        authorSubmissions[0];

      if (submission) {
        const submissionEvidence =
          evidenceBySubmissionId.get(submission.id) ?? [];
        submissionEvidence.push(evidence);
        evidenceBySubmissionId.set(submission.id, submissionEvidence);
      }
    }

    return {
      id: dispute.id,
      status: dispute.status,
      reason: dispute.reason,
      aiPriority: dispute.aiPriority,
      aiPriorityReason: dispute.aiPriorityReason,
      aiPriorityUpdatedAt: dispute.aiPriorityUpdatedAt,
      createdAt: dispute.createdAt,
      lesson: {
        id: lesson.id,
        skill: lesson.skill.name,
        lessonDate: lesson.lessonDate,
        durationHours: Number(lesson.durationHours),
        totalCost,
        status: lesson.status,
      },
      teacher: {
        id: teacher.id,
        fullName: teacher.fullName,
      },
      learner: {
        id: learner.id,
        fullName: learner.fullName,
      },
      balanceHold: balanceHold
        ? {
            id: balanceHold.id,
            amount: Number(balanceHold.amount),
            status: balanceHold.status,
          }
        : null,
      submissions: orderedSubmissions.map((submission) => ({
        id: submission.id,
        userId: submission.submittedByUser.id,
        userRole:
          submission.submittedByUser.id === learner.id
            ? 'Learner'
            : 'Teacher',
        content: submission.description,
        createdAt: submission.createdAt,
        evidence: (evidenceBySubmissionId.get(submission.id) ?? []).map(
          (evidence) => ({
            id: evidence.id,
            fileUrl: evidence.fileUrl,
            fileName: evidence.fileName,
          }),
        ),
      })),
    };
  }

  async prioritizeActiveDisputes() {
    const activeStatuses = [
      DisputeStatus.Open,
      DisputeStatus.UnderReview,
    ];
    const disputes = await this.disputeRepository
      .createQueryBuilder('dispute')
      .innerJoinAndSelect('dispute.lesson', 'lesson')
      .innerJoinAndSelect('lesson.connectRequest', 'connectRequest')
      .innerJoinAndSelect('connectRequest.teacher', 'teacher')
      .innerJoinAndSelect('connectRequest.learner', 'learner')
      .leftJoinAndSelect('dispute.submissions', 'submission')
      .leftJoinAndSelect('submission.submittedByUser', 'submitter')
      .leftJoinAndSelect('dispute.evidences', 'evidence')
      .leftJoinAndSelect('evidence.submittedByUser', 'evidenceSubmitter')
      .select([
        'dispute.id',
        'dispute.reason',
        'dispute.status',
        'lesson.id',
        'connectRequest.id',
        'teacher.id',
        'learner.id',
        'submission.id',
        'submission.description',
        'submission.createdAt',
        'submitter.id',
        'evidence.id',
        'evidence.fileName',
        'evidenceSubmitter.id',
      ])
      .where('dispute.status IN (:...activeStatuses)', { activeStatuses })
      .orderBy('dispute.id', 'ASC')
      .addOrderBy('submission.createdAt', 'ASC')
      .addOrderBy('submission.id', 'ASC')
      .getMany();

    if (disputes.length === 0) {
      return [];
    }

    const preparedDisputes: PreparedDisputeForAIPrioritization[] =
      await Promise.all(
        disputes.map(async (dispute) => {
          const { teacher, learner } = dispute.lesson.connectRequest;
          let teacherClaims = '';
          let learnerClaims = '';

          const orderedSubmissions = [...dispute.submissions].sort(
            (left, right) =>
              left.createdAt.getTime() - right.createdAt.getTime() ||
              left.id - right.id,
          );

          for (const submission of orderedSubmissions) {
            const submitterId = submission.submittedByUser.id;
            if (submitterId === teacher.id) {
              teacherClaims = this.appendClaim(
                teacherClaims,
                submission.description,
              );
            } else if (submitterId === learner.id) {
              learnerClaims = this.appendClaim(
                learnerClaims,
                submission.description,
              );
            } else {
              throw new InternalServerErrorException(
                `Dispute ${dispute.id} has a submission from a non-participant`,
              );
            }
          }

          const evidence = await Promise.all(
            dispute.evidences.map(async (item) => {
              const file =
                await this.evidenceFileStorage.readFile(item.fileName);
              return {
                name: item.fileName,
                submittedBy: this.getParticipantRole(
                  dispute.id,
                  item.submittedByUser.id,
                  teacher.id,
                  learner.id,
                ),
                mimeType: file.mimeType,
                data: file.data.toString('base64'),
              };
            }),
          );

          return {
            disputeId: dispute.id,
            description: dispute.reason,
            partyClaims: {
              teacherClaims,
              learnerClaims,
            },
            evidence,
          };
        }),
      );

    const classifications =
      await this.disputeAIPrioritizationService.prioritizeDisputes(
        preparedDisputes,
      );
    this.validatePrioritizationResults(disputes, classifications);

    const updatedAt = new Date();
    const sortedClassifications = [...classifications].sort(
      (left, right) =>
        this.getPriorityRank(left.priority) -
        this.getPriorityRank(right.priority),
    );

    await this.dataSource.transaction(async (manager) => {
      const currentDisputes = await manager.find(Dispute, {
        where: {
          id: In(disputes.map((dispute) => dispute.id)),
          status: In(activeStatuses),
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (currentDisputes.length !== disputes.length) {
        throw new ConflictException(
          'One or more disputes are no longer active; prioritization was not saved',
        );
      }

      const currentDisputesWithInputs = await manager.find(Dispute, {
        where: { id: In(disputes.map((dispute) => dispute.id)) },
        relations: {
          lesson: {
            connectRequest: {
              teacher: true,
              learner: true,
            },
          },
          submissions: {
            submittedByUser: true,
          },
          evidences: {
            submittedByUser: true,
          },
        },
      });
      const initialSnapshots = new Map(
        disputes.map((dispute) => [
          dispute.id,
          this.createPrioritizationSnapshot(dispute),
        ]),
      );
      const currentSnapshots = new Map(
        currentDisputesWithInputs.map((dispute) => [
          dispute.id,
          this.createPrioritizationSnapshot(dispute),
        ]),
      );

      if (
        disputes.some(
          (dispute) =>
            initialSnapshots.get(dispute.id) !==
            currentSnapshots.get(dispute.id),
        )
      ) {
        throw new ConflictException(
          'Dispute data changed during prioritization; results were not saved',
        );
      }

      const disputesById = new Map(
        currentDisputes.map((dispute) => [dispute.id, dispute]),
      );
      for (const classification of classifications) {
        const dispute = disputesById.get(classification.disputeId);
        if (!dispute) {
          throw new ConflictException(
            'The active dispute set changed; prioritization was not saved',
          );
        }

        dispute.aiPriority = classification.priority;
        dispute.aiPriorityReason = classification.reason;
        dispute.aiPriorityUpdatedAt = updatedAt;
      }

      await manager.save(Dispute, currentDisputes);
    });

    return sortedClassifications.map((classification) => ({
      disputeId: classification.disputeId,
      priority: classification.priority,
      reason: classification.reason,
      updatedAt,
    }));
  }

  private appendClaim(current: string, claim: string): string {
    return current ? `${current}\n${claim}` : claim;
  }

  private createPrioritizationSnapshot(dispute: Dispute): string {
    const { teacher, learner } = dispute.lesson.connectRequest;

    return JSON.stringify({
      id: dispute.id,
      reason: dispute.reason,
      status: dispute.status,
      teacherId: teacher.id,
      learnerId: learner.id,
      submissions: [...dispute.submissions]
        .sort(
          (left, right) =>
            left.createdAt.getTime() - right.createdAt.getTime() ||
            left.id - right.id,
        )
        .map((submission) => ({
          id: submission.id,
          submittedByUserId: submission.submittedByUser.id,
          description: submission.description,
          createdAt: submission.createdAt,
        })),
      evidences: [...dispute.evidences]
        .sort((left, right) => left.id - right.id)
        .map((evidence) => ({
          id: evidence.id,
          submittedByUserId: evidence.submittedByUser.id,
          fileName: evidence.fileName,
        })),
    });
  }

  private getParticipantRole(
    disputeId: number,
    submitterId: number,
    teacherId: number,
    learnerId: number,
  ): 'Teacher' | 'Learner' {
    if (submitterId === learnerId) {
      return 'Learner';
    }
    if (submitterId === teacherId) {
      return 'Teacher';
    }
    throw new InternalServerErrorException(
      `Dispute ${disputeId} has evidence from a non-participant`,
    );
  }

  private validatePrioritizationResults(
    disputes: readonly Dispute[],
    results: readonly DisputeAIPrioritizationResult[],
  ): void {
    const expectedIds = new Set(disputes.map((dispute) => dispute.id));
    const receivedIds = new Set<number>();

    for (const result of results) {
      if (
        !expectedIds.has(result.disputeId) ||
        receivedIds.has(result.disputeId) ||
        !this.isDisputeAIPriority(result.priority) ||
        typeof result.reason !== 'string' ||
        result.reason.trim().length === 0 ||
        result.reason.length > 1000
      ) {
        throw new InternalServerErrorException(
          'AI returned incomplete or invalid dispute prioritization results',
        );
      }

      receivedIds.add(result.disputeId);
    }

    if (receivedIds.size !== expectedIds.size) {
      throw new InternalServerErrorException(
        'AI did not return a prioritization result for every active dispute',
      );
    }
  }

  private isDisputeAIPriority(value: unknown): value is DisputeAIPriority {
    return (
      value === DisputeAIPriority.Critical ||
      value === DisputeAIPriority.High ||
      value === DisputeAIPriority.Medium ||
      value === DisputeAIPriority.Low
    );
  }

  private getPriorityRank(priority: DisputeAIPriority): number {
    const rank: Record<DisputeAIPriority, number> = {
      [DisputeAIPriority.Critical]: 0,
      [DisputeAIPriority.High]: 1,
      [DisputeAIPriority.Medium]: 2,
      [DisputeAIPriority.Low]: 3,
    };

    return rank[priority];
  }

  async updateAdminDisputeStatus(
    disputeId: number,
    status: DisputeStatus,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const dispute = await manager.findOne(Dispute, {
        where: { id: disputeId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!dispute) {
        throw new NotFoundException('Dispute not found');
      }

      if (dispute.status === DisputeStatus.Resolved) {
        throw new ConflictException('A resolved dispute cannot be updated');
      }

      if (status === DisputeStatus.Resolved) {
        throw new BadRequestException(
          'A dispute cannot be resolved through the status review endpoint',
        );
      }

      if (
        status !== DisputeStatus.UnderReview ||
        (dispute.status !== DisputeStatus.Open &&
          dispute.status !== DisputeStatus.UnderReview)
      ) {
        throw new ConflictException('Invalid dispute status transition');
      }

      dispute.status = status;
      const updatedDispute = await manager.save(dispute);

      return {
        id: updatedDispute.id,
        status: updatedDispute.status,
      };
    });
  }

  async resolveAdminDispute(
    adminId: number,
    disputeId: number,
    dto: ResolveDisputeDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const dispute = await manager.findOne(Dispute, {
        where: { id: disputeId },
        relations: {
          lesson: {
            connectRequest: {
              teacher: true,
              learner: true,
            },
          },
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!dispute) {
        throw new NotFoundException('Dispute not found');
      }

      if (dispute.status === DisputeStatus.Resolved) {
        throw new ConflictException('Dispute has already been resolved');
      }

      if (
        dispute.status !== DisputeStatus.Open &&
        dispute.status !== DisputeStatus.UnderReview
      ) {
        throw new ConflictException('Dispute cannot be resolved in its current state');
      }

      const admin = await manager.findOne(User, {
        where: { id: adminId, isAdmin: true, deletedAt: IsNull() },
      });

      if (!admin) {
        throw new ForbiddenException('Admin access required');
      }

      if (
        dto.decision !== DisputeDecision.Shared &&
        dto.teacherAmount !== undefined
      ) {
        throw new BadRequestException(
          'teacherAmount is only allowed for a Shared decision',
        );
      }

      const { lesson } = dispute;
      const { teacher, learner } = lesson.connectRequest;
      const balanceHold = await manager.findOne(BalanceHold, {
        where: { lesson: { id: lesson.id } },
        relations: { user: true },
        lock: { mode: 'pessimistic_write' },
      });

      if (!balanceHold || balanceHold.status !== BalanceHoldStatus.Active) {
        throw new ConflictException('An active balance hold is required');
      }

      if (balanceHold.user.id !== learner.id) {
        throw new ConflictException(
          'The balance hold does not belong to the lesson learner',
        );
      }

      const heldAmountCents = decimalToCents(balanceHold.amount);
      if (heldAmountCents <= 0n) {
        throw new ConflictException('The balance hold amount is invalid');
      }

      let teacherAmountCents = 0n;
      let learnerAmountCents = 0n;

      if (dto.decision === DisputeDecision.Learner) {
        learnerAmountCents = heldAmountCents;
      } else if (dto.decision === DisputeDecision.Teacher) {
        teacherAmountCents = heldAmountCents;
      } else {
        if (dto.teacherAmount === undefined) {
          throw new BadRequestException(
            'teacherAmount is required for a Shared decision',
          );
        }

        teacherAmountCents = decimalToCents(dto.teacherAmount);
        if (
          teacherAmountCents <= 0n ||
          teacherAmountCents > heldAmountCents
        ) {
          throw new BadRequestException(
            'teacherAmount must be greater than zero and no more than the balance hold',
          );
        }

        learnerAmountCents = heldAmountCents - teacherAmountCents;
      }

      const settlementTypes = [
        TransactionType.Release,
        TransactionType.LessonEarn,
      ];
      const existingSettlement = await manager
        .createQueryBuilder(BalanceTransaction, 'transaction')
        .leftJoin('transaction.balanceHold', 'balanceHold')
        .leftJoin('transaction.lesson', 'lesson')
        .where('(balanceHold.id = :holdId OR lesson.id = :lessonId)', {
          holdId: balanceHold.id,
          lessonId: lesson.id,
        })
        .andWhere('transaction.type IN (:...settlementTypes)', {
          settlementTypes,
        })
        .getOne();

      if (existingSettlement) {
        throw new ConflictException(
          'A settlement transaction already exists for this lesson',
        );
      }

      const settlementTransactions: BalanceTransaction[] = [];

      if (teacherAmountCents > 0n) {
        settlementTransactions.push(
          manager.create(BalanceTransaction, {
            user: teacher,
            amount: centsToDecimal(teacherAmountCents),
            type: TransactionType.LessonEarn,
            lesson,
            balanceHold,
            description: `Dispute #${dispute.id} settlement for lesson #${lesson.id}`,
          }),
        );
      }

      if (learnerAmountCents > 0n) {
        settlementTransactions.push(
          manager.create(BalanceTransaction, {
            user: learner,
            amount: centsToDecimal(learnerAmountCents),
            type: TransactionType.Release,
            lesson,
            balanceHold,
            description: `Dispute #${dispute.id} refund for lesson #${lesson.id}`,
          }),
        );
      }

      await manager.save(BalanceTransaction, settlementTransactions);

      const balanceRows = await manager
        .createQueryBuilder(BalanceTransaction, 'transaction')
        .innerJoin('transaction.user', 'user')
        .select('user.id', 'userId')
        .addSelect(
          `COALESCE(SUM(CASE
            WHEN transaction.type IN (:...creditTypes) THEN ABS(transaction.amount)
            WHEN transaction.type = :holdType THEN -ABS(transaction.amount)
            WHEN transaction.type = :adjustmentType THEN transaction.amount
            ELSE 0
          END), 0)`,
          'availableBalance',
        )
        .where('user.id IN (:...userIds)', {
          userIds: [
            ...new Set(settlementTransactions.map((transaction) => transaction.user.id)),
          ],
        })
        .setParameters({
          creditTypes: [
            TransactionType.Purchase,
            TransactionType.Release,
            TransactionType.LessonEarn,
            TransactionType.SignupBonus,
          ],
          holdType: TransactionType.Hold,
          adjustmentType: TransactionType.AdminAdjustment,
        })
        .groupBy('user.id')
        .getRawMany<{
          userId: number | string;
          availableBalance: number | string;
        }>();

      if (balanceRows.some((row) => decimalToCents(row.availableBalance) < 0n)) {
        throw new ConflictException(
          'Settlement would leave a user with a negative balance',
        );
      }

      const resolvedAt = new Date();
      balanceHold.status = BalanceHoldStatus.Consumed;
      balanceHold.consumedAt = resolvedAt;
      balanceHold.releasedAt = null;
      await manager.save(balanceHold);

      dispute.status = DisputeStatus.Resolved;
      dispute.resolvedByAdmin = admin;
      dispute.resolvedAt = resolvedAt;
      dispute.adminDecision =
        dto.decision === DisputeDecision.Shared
          ? `Shared; teacher=${centsToDecimal(teacherAmountCents)} SYP; learner=${centsToDecimal(learnerAmountCents)} SYP`
          : dto.decision;
      await manager.save(dispute);

      return {
        id: dispute.id,
        status: dispute.status,
        decision: dto.decision,
        settlement: {
          teacherAmount: Number(teacherAmountCents) / 100,
          learnerAmount: Number(learnerAmountCents) / 100,
        },
        balanceHold: {
          id: balanceHold.id,
          status: balanceHold.status,
        },
      };
    });
  }

  async getDisputeDetails(userId: number, disputeId: number) {
    const dispute = await this.disputeRepository.findOne({
      where: { id: disputeId },
      relations: {
        lesson: {
          connectRequest: {
            teacher: true,
            learner: true,
          },
        },
        openedByUser: true,
        submissions: {
          submittedByUser: true,
        },
        evidences: {
          submittedByUser: true,
        },
      },
    });

    if (!dispute) {
      throw new NotFoundException('Dispute not found');
    }

    const { teacher, learner } = dispute.lesson.connectRequest;
    if (teacher.id !== userId && learner.id !== userId) {
      throw new ForbiddenException(
        'Only lesson participants can view this dispute',
      );
    }

    return {
      id: dispute.id,
      lessonId: dispute.lesson.id,
      status: dispute.status,
      reason: dispute.reason,
      openedByUserId: dispute.openedByUser.id,
      adminDecision: dispute.adminDecision,
      resolvedAt: dispute.resolvedAt,
      createdAt: dispute.createdAt,
      submissions: dispute.submissions
        .filter((submission) => submission.submittedByUser.id === userId)
        .map((submission) => ({
          id: submission.id,
          userId,
          content: submission.description,
          createdAt: submission.createdAt,
        })),
      evidence: dispute.evidences
        .filter((evidence) => evidence.submittedByUser.id === userId)
        .map((evidence) => ({
          id: evidence.id,
          submittedByUserId: userId,
          fileUrl: evidence.fileUrl,
          fileName: evidence.fileName,
          createdAt: evidence.createdAt,
        })),
    };
  }

  async openLessonDispute(
    userId: number,
    lessonId: number,
    dto: CreateDisputeDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const lesson = await manager.findOne(Lesson, {
        where: { id: lessonId },
        relations: {
          connectRequest: {
            teacher: true,
            learner: true,
          },
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      if (
        lesson.connectRequest.teacher.id !== userId &&
        lesson.connectRequest.learner.id !== userId
      ) {
        throw new ForbiddenException(
          'Only lesson participants can open a dispute',
        );
      }

      if (lesson.status !== LessonStatus.Confirmed) {
        throw new UnprocessableEntityException(
          'Disputes can only be opened for confirmed lessons',
        );
      }

      const existingDispute = await manager.findOne(Dispute, {
        where: {
          lesson: { id: lessonId },
          status: In([DisputeStatus.Open, DisputeStatus.UnderReview]),
        },
      });

      if (existingDispute) {
        throw new ConflictException(
          'An open dispute already exists for this lesson',
        );
      }

      const dispute = manager.create(Dispute, {
        lesson,
        openedByUser: { id: userId },
        reason: dto.description,
        status: DisputeStatus.Open,
      });
      await manager.save(dispute);

      lesson.status = LessonStatus.Disputed;
      await manager.save(lesson);

      return {
        id: dispute.id,
        lessonId,
        status: dispute.status,
        createdAt: dispute.createdAt,
      };
    });
  }

  async addEvidence(
    userId: number,
    disputeId: number,
    dto: CreateDisputeSubmissionDto,
    files: UploadedEvidenceFile[],
  ) {
    const storedFiles: StoredEvidenceFile[] = [];

    try {
      return await this.dataSource.transaction(async (manager) => {
        const dispute = await manager.findOne(Dispute, {
          where: { id: disputeId },
          relations: {
            lesson: {
              connectRequest: {
                teacher: true,
                learner: true,
              },
            },
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!dispute) {
          throw new NotFoundException('Dispute not found');
        }

        if (
          dispute.lesson.connectRequest.teacher.id !== userId &&
          dispute.lesson.connectRequest.learner.id !== userId
        ) {
          throw new ForbiddenException(
            'Only lesson participants can submit dispute evidence',
          );
        }

        if (
          dispute.status !== DisputeStatus.Open &&
          dispute.status !== DisputeStatus.UnderReview
        ) {
          throw new ConflictException(
            'Evidence cannot be added to a resolved dispute',
          );
        }

        for (const file of files) {
          storedFiles.push(await this.evidenceFileStorage.saveFile(file));
        }

        const submission = manager.create(DisputeSubmission, {
          dispute,
          submittedByUser: { id: userId },
          description: dto.description,
        });
        const savedSubmission = await manager.save(submission);

        const evidenceRecords = storedFiles.map((file) =>
          manager.create(DisputeEvidence, {
            dispute,
            submittedByUser: { id: userId },
            fileUrl: file.fileUrl,
            fileName: file.fileName,
          }),
        );
        const savedEvidence =
          evidenceRecords.length > 0 ? await manager.save(evidenceRecords) : [];

        dispute.aiPriority = null;
        dispute.aiPriorityReason = null;
        dispute.aiPriorityUpdatedAt = null;
        await manager.save(dispute);

        return {
          submission: {
            id: savedSubmission.id,
            userId,
            content: savedSubmission.description,
            createdAt: savedSubmission.createdAt,
          },
          evidence: savedEvidence.map((evidence) => ({
            id: evidence.id,
            submittedByUserId: userId,
            fileUrl: evidence.fileUrl,
            fileName: evidence.fileName,
            createdAt: evidence.createdAt,
          })),
        };
      });
    } catch (error) {
      const cleanupResults = await Promise.allSettled(
        storedFiles.map((file) =>
          this.evidenceFileStorage.deleteFile(file.fileName),
        ),
      );
      const cleanupErrors = cleanupResults
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason);

      if (cleanupErrors.length > 0) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          'Failed to save dispute evidence and clean up uploaded files',
        );
      }

      throw error;
    }
  }
}
