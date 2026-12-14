import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Dispute } from '../disputes/entity/disputes.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { Payment } from '../payments/entities/payment.entity';
import { SkillRequest } from '../skill-requests/entity/skill-requests.entity';
import { UserWarning } from '../user-warnings/entity/user-warnings.entity';
import { UserBadge } from '../user-badges/entity/user-badges.entity';
import {
  DisputeStatus,
  LessonStatus,
  SkillType,
  SkillRequestStatus,
} from '../tools/enums/enums';
import { User } from '../users/entity/users.entity';
import { DashboardPeriod } from './dto/dashboard-summary-query.dto';
import { DashboardChartsResponseDto } from './dto/dashboard-charts-response.dto';
import { DashboardSummaryResponseDto } from './dto/dashboard-summary-response.dto';
import { PendingAdminActionsResponseDto } from './dto/pending-admin-actions-response.dto';
import {
  AdminRecentActivityDto,
  RecentActivitiesResponseDto,
} from './dto/recent-activities-response.dto';
import {
  getDashboardChartPeriods,
  getDashboardChartsPeriodRange,
} from './dashboard-charts-period';

interface UserCounts {
  total: string | null;
  currentPeriodUsers: string | null;
  previousPeriodUsers: string | null;
}

interface CountResult {
  total: string | null;
}

interface PaymentSummaryResult {
  amount: string | null;
  count: string | null;
}

interface ChartCountResult {
  period: string;
  count: string | null;
}

interface UserRoleCountsResult {
  teacherOnly: string | null;
  learnerOnly: string | null;
  bothCount: string | null;
}

interface LessonJourneyResult {
  lessonsCreated: string | null;
  lessonsAccepted: string | null;
  lessonsCompleted: string | null;
}

interface GovernorateTeacherCountResult {
  governorateId: number;
  governorateName: string;
  count: string | null;
}

interface PaymentVolumeResult {
  period: string;
  amount: string | null;
}

interface ScalarCountResult {
  total: string | number | null;
}

@Injectable()
export class AdminDashboardService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(ConnectRequest)
    private readonly connectRequests: Repository<ConnectRequest>,
    @InjectRepository(Dispute)
    private readonly disputes: Repository<Dispute>,
    @InjectRepository(SkillRequest)
    private readonly skillRequests: Repository<SkillRequest>,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    @InjectRepository(UserWarning)
    private readonly userWarnings: Repository<UserWarning>,
    @InjectRepository(UserBadge)
    private readonly userBadges: Repository<UserBadge>,
  ) {}

  async getSummary(
    period: DashboardPeriod,
  ): Promise<DashboardSummaryResponseDto> {
    const endDate = new Date();
    const currentStartDate = subtractPeriod(endDate, period);
    const previousStartDate = subtractPeriod(currentStartDate, period);
    const currentStart = toUtcDateTime(currentStartDate);
    const currentEnd = toUtcDateTime(endDate);
    const previousStart = toUtcDateTime(previousStartDate);

    const [
      userCounts,
      completedLessons,
      connectRequests,
      openDisputes,
      pendingSkillRequests,
      paymentSummary,
    ] = await Promise.all([
      this.users
        .createQueryBuilder('user')
        .select('COUNT(user.id)', 'total')
        .addSelect(
          `SUM(CASE WHEN user.createdAt >= :currentStart AND user.createdAt < :currentEnd THEN 1 ELSE 0 END)`,
          'currentPeriodUsers',
        )
        .addSelect(
          `SUM(CASE WHEN user.createdAt >= :previousStart AND user.createdAt < :currentStart THEN 1 ELSE 0 END)`,
          'previousPeriodUsers',
        )
        .where('user.deletedAt IS NULL')
        .setParameters({ currentStart, currentEnd, previousStart })
        .getRawOne<UserCounts>(),
      this.lessons
        .createQueryBuilder('lesson')
        .select('COUNT(lesson.id)', 'total')
        .where('lesson.status = :completedStatus', {
          completedStatus: LessonStatus.Completed,
        })
        .andWhere('lesson.learnerConfirmedAt IS NOT NULL')
        .andWhere('lesson.teacherConfirmedAt IS NOT NULL')
        .andWhere(
          'GREATEST(lesson.learnerConfirmedAt, lesson.teacherConfirmedAt) >= :currentStart',
          { currentStart },
        )
        .andWhere(
          'GREATEST(lesson.learnerConfirmedAt, lesson.teacherConfirmedAt) < :currentEnd',
          { currentEnd },
        )
        .getRawOne<CountResult>(),
      this.connectRequests
        .createQueryBuilder('connectRequest')
        .select('COUNT(connectRequest.id)', 'total')
        .where('connectRequest.createdAt >= :currentStart', { currentStart })
        .andWhere('connectRequest.createdAt < :currentEnd', { currentEnd })
        .getRawOne<CountResult>(),
      this.disputes
        .createQueryBuilder('dispute')
        .select('COUNT(dispute.id)', 'total')
        .where('dispute.status IN (:...openStatuses)', {
          openStatuses: [DisputeStatus.Open, DisputeStatus.UnderReview],
        })
        .getRawOne<CountResult>(),
      this.skillRequests
        .createQueryBuilder('skillRequest')
        .select('COUNT(skillRequest.id)', 'total')
        .where('skillRequest.status = :pendingStatus', {
          pendingStatus: SkillRequestStatus.Pending,
        })
        .getRawOne<CountResult>(),
      this.payments
        .createQueryBuilder('payment')
        .select('COALESCE(SUM(payment.amount), 0.00)', 'amount')
        .addSelect('COUNT(payment.id)', 'count')
        .where('payment.createdAt >= :currentStart', { currentStart })
        .andWhere('payment.createdAt < :currentEnd', { currentEnd })
        .getRawOne<PaymentSummaryResult>(),
    ]);

    const totalUsers = countValue(userCounts?.total);
    const newUsers = countValue(userCounts?.currentPeriodUsers);
    const previousPeriodUsers = countValue(userCounts?.previousPeriodUsers);

    return {
      users: {
        total: totalUsers,
        newUsers,
        growthPercentage:
          previousPeriodUsers === 0
            ? null
            : ((newUsers - previousPeriodUsers) / previousPeriodUsers) * 100,
      },
      completedLessons: { total: countValue(completedLessons?.total) },
      connectRequests: { total: countValue(connectRequests?.total) },
      openDisputes: { total: countValue(openDisputes?.total) },
      pendingSkillRequests: { total: countValue(pendingSkillRequests?.total) },
      totalPayments: {
        amount: paymentSummary?.amount ?? '0.00',
        count: countValue(paymentSummary?.count),
      },
    };
  }

  async getCharts(
    period: DashboardPeriod,
  ): Promise<DashboardChartsResponseDto> {
    const { start, end } = getDashboardChartsPeriodRange(period);
    const periodStart = toUtcDateTime(start);
    const periodEnd = toUtcDateTime(end);
    const isMonthlyUserGrowth = period === '12m';
    const userGrowthPeriods = getDashboardChartPeriods(
      start,
      end,
      isMonthlyUserGrowth,
    );
    const paymentPeriods = getDashboardChartPeriods(start, end, true);

    const [
      userGrowthResults,
      userRoleCounts,
      connectRequestsResult,
      lessonJourneyResult,
      teachersByGovernorateResults,
      paymentVolumeResults,
    ] = await Promise.all([
      this.users
        .createQueryBuilder('user')
        .select(`DATE_FORMAT(user.createdAt, :dateFormat)`, 'period')
        .addSelect('COUNT(user.id)', 'count')
        .where('user.createdAt >= :periodStart', { periodStart })
        .andWhere('user.createdAt < :periodEnd', { periodEnd })
        .setParameter('dateFormat', isMonthlyUserGrowth ? '%Y-%m' : '%Y-%m-%d')
        .groupBy('period')
        .orderBy('period', 'ASC')
        .getRawMany<ChartCountResult>(),
      this.getUserRoleCounts(periodStart, periodEnd),
      this.connectRequests
        .createQueryBuilder('connectRequest')
        .select('COUNT(connectRequest.id)', 'total')
        .where('connectRequest.createdAt >= :periodStart', { periodStart })
        .andWhere('connectRequest.createdAt < :periodEnd', { periodEnd })
        .getRawOne<CountResult>(),
      this.lessons
        .createQueryBuilder('lesson')
        .select(
          `SUM(CASE WHEN lesson.createdAt >= :periodStart AND lesson.createdAt < :periodEnd THEN 1 ELSE 0 END)`,
          'lessonsCreated',
        )
        .addSelect(
          `SUM(CASE WHEN lesson.acceptedAt >= :periodStart AND lesson.acceptedAt < :periodEnd THEN 1 ELSE 0 END)`,
          'lessonsAccepted',
        )
        .addSelect(
          `SUM(CASE WHEN lesson.learnerConfirmedAt IS NOT NULL AND lesson.teacherConfirmedAt IS NOT NULL AND GREATEST(lesson.learnerConfirmedAt, lesson.teacherConfirmedAt) >= :periodStart AND GREATEST(lesson.learnerConfirmedAt, lesson.teacherConfirmedAt) < :periodEnd THEN 1 ELSE 0 END)`,
          'lessonsCompleted',
        )
        .setParameters({ periodStart, periodEnd })
        .getRawOne<LessonJourneyResult>(),
      this.users
        .createQueryBuilder('user')
        .innerJoin(
          'user.userSkills',
          'userSkill',
          'userSkill.skillType = :offerType',
          { offerType: SkillType.OFFER },
        )
        .innerJoin('user.governorate', 'governorate')
        .select('governorate.id', 'governorateId')
        .addSelect('governorate.name', 'governorateName')
        .addSelect('COUNT(DISTINCT user.id)', 'count')
        .where('user.deletedAt IS NULL')
        .groupBy('governorate.id')
        .addGroupBy('governorate.name')
        .orderBy('count', 'DESC')
        .addOrderBy('governorate.id', 'ASC')
        .limit(6)
        .getRawMany<GovernorateTeacherCountResult>(),
      this.payments
        .createQueryBuilder('payment')
        .select(`DATE_FORMAT(payment.createdAt, '%Y-%m')`, 'period')
        .addSelect('SUM(payment.amount)', 'amount')
        .where('payment.createdAt >= :periodStart', { periodStart })
        .andWhere('payment.createdAt < :periodEnd', { periodEnd })
        .groupBy('period')
        .orderBy('period', 'ASC')
        .getRawMany<PaymentVolumeResult>(),
    ]);

    const userGrowthByPeriod = new Map(
      userGrowthResults.map(({ period, count }) => [period, countValue(count)]),
    );
    const paymentVolumeByPeriod = new Map(
      paymentVolumeResults.map(({ period, amount }) => [period, amount]),
    );
    const roleCounts = userRoleCounts[0];
    const teacherOnly = countValue(roleCounts?.teacherOnly);
    const learnerOnly = countValue(roleCounts?.learnerOnly);
    const both = countValue(roleCounts?.bothCount);
    const totalParticipants = teacherOnly + learnerOnly + both;

    return {
      userGrowth: userGrowthPeriods.map((period) => ({
        period,
        count: userGrowthByPeriod.get(period) ?? 0,
      })),
      userRolesDistribution: {
        teacherOnly: percentage(teacherOnly, totalParticipants),
        learnerOnly: percentage(learnerOnly, totalParticipants),
        both: percentage(both, totalParticipants),
      },
      lessonJourney: {
        connectRequests: countValue(connectRequestsResult?.total),
        lessonsCreated: countValue(lessonJourneyResult?.lessonsCreated),
        lessonsAccepted: countValue(lessonJourneyResult?.lessonsAccepted),
        lessonsCompleted: countValue(lessonJourneyResult?.lessonsCompleted),
      },
      teachersByGovernorate: teachersByGovernorateResults.map((result) => ({
        governorateId: result.governorateId,
        governorateName: result.governorateName,
        count: countValue(result.count),
      })),
      paymentVolume: paymentPeriods.map((period) => ({
        period,
        amount: paymentVolumeByPeriod.get(period) ?? '0.00',
      })),
    };
  }

  async getPendingActions(): Promise<PendingAdminActionsResponseDto> {
    const [pendingSkillRequests, openDisputes, frequentWarningsUsers] =
      await Promise.all([
        this.skillRequests
          .createQueryBuilder('skillRequest')
          .select('COUNT(skillRequest.id)', 'total')
          .where('skillRequest.status = :pendingStatus', {
            pendingStatus: SkillRequestStatus.Pending,
          })
          .getRawOne<ScalarCountResult>(),
        this.disputes
          .createQueryBuilder('dispute')
          .select('COUNT(dispute.id)', 'total')
          .where('dispute.status IN (:...openStatuses)', {
            openStatuses: [DisputeStatus.Open, DisputeStatus.UnderReview],
          })
          .getRawOne<ScalarCountResult>(),
        this.userWarnings
          .createQueryBuilder()
          .select('COUNT(*)', 'total')
          .from(
            (queryBuilder) =>
              queryBuilder
                .select('user.id', 'userId')
                .from(UserWarning, 'warning')
                .innerJoin('warning.user', 'user')
                .groupBy('user.id')
                .having('COUNT(*) >= :minimumWarnings', {
                  minimumWarnings: 2,
                }),
            'frequentWarnings',
          )
          .getRawOne<ScalarCountResult>(),
      ]);

    return {
      pendingSkillRequests: countValue(pendingSkillRequests?.total),
      openDisputes: countValue(openDisputes?.total),
      frequentWarningsUsers: countValue(frequentWarningsUsers?.total),
    };
  }

  async getRecentActivities(
    limit: number,
  ): Promise<RecentActivitiesResponseDto> {
    const [
      users,
      completedLessons,
      payments,
      disputes,
      skillRequests,
      awardedBadges,
    ] = await Promise.all([
      this.users.find({
        where: { deletedAt: IsNull() },
        select: { id: true, fullName: true, createdAt: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
      this.lessons
        .createQueryBuilder('lesson')
        .select([
          'lesson.id',
          'lesson.status',
          'lesson.learnerConfirmedAt',
          'lesson.teacherConfirmedAt',
        ])
        .where('lesson.status = :completedStatus', {
          completedStatus: LessonStatus.Completed,
        })
        .andWhere('lesson.learnerConfirmedAt IS NOT NULL')
        .andWhere('lesson.teacherConfirmedAt IS NOT NULL')
        .orderBy(
          'GREATEST(lesson.learnerConfirmedAt, lesson.teacherConfirmedAt)',
          'DESC',
        )
        .addOrderBy('lesson.id', 'DESC')
        .take(limit)
        .getMany(),
      this.payments.find({
        select: { id: true, amount: true, createdAt: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
      this.disputes.find({
        select: { id: true, createdAt: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
      this.skillRequests.find({
        select: { id: true, name: true, createdAt: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
      this.userBadges
        .createQueryBuilder('userBadge')
        .innerJoinAndSelect('userBadge.user', 'user')
        .innerJoinAndSelect('userBadge.badge', 'badge')
        .select([
          'userBadge.id',
          'userBadge.awardedAt',
          'user.id',
          'user.fullName',
          'badge.id',
          'badge.name',
        ])
        .orderBy('userBadge.awardedAt', 'DESC')
        .addOrderBy('userBadge.id', 'DESC')
        .take(limit)
        .getMany(),
    ]);

    const items: AdminRecentActivityDto[] = [
      ...users.map((user) => ({
        type: 'UserRegistered' as const,
        description: `New user registered: ${user.fullName}`,
        createdAt: user.createdAt.toISOString(),
        referenceId: user.id,
        referenceType: 'User' as const,
      })),
      ...completedLessons.map((lesson) => ({
        type: 'LessonCompleted' as const,
        description: 'A lesson was completed',
        createdAt: latestConfirmationDate(
          lesson.learnerConfirmedAt,
          lesson.teacherConfirmedAt,
        ).toISOString(),
        referenceId: lesson.id,
        referenceType: 'Lesson' as const,
      })),
      ...payments.map((payment) => ({
        type: 'BalancePurchase' as const,
        description: `Balance purchased: ${payment.amount} SYP`,
        createdAt: payment.createdAt.toISOString(),
        referenceId: payment.id,
        referenceType: 'Payment' as const,
      })),
      ...disputes.map((dispute) => ({
        type: 'DisputeOpened' as const,
        description: 'A new dispute was opened',
        createdAt: dispute.createdAt.toISOString(),
        referenceId: dispute.id,
        referenceType: 'Dispute' as const,
      })),
      ...skillRequests.map((skillRequest) => ({
        type: 'SkillRequestCreated' as const,
        description: `Skill request submitted: ${skillRequest.name}`,
        createdAt: skillRequest.createdAt.toISOString(),
        referenceId: skillRequest.id,
        referenceType: 'SkillRequest' as const,
      })),
      ...awardedBadges.map((userBadge) => ({
        type: 'BadgeAwarded' as const,
        description: `${userBadge.badge.name} badge awarded to ${userBadge.user.fullName}`,
        createdAt: userBadge.awardedAt.toISOString(),
        referenceId: userBadge.id,
        referenceType: 'UserBadge' as const,
      })),
    ];

    items.sort(
      (left, right) =>
        right.createdAt.localeCompare(left.createdAt) ||
        left.type.localeCompare(right.type) ||
        right.referenceId - left.referenceId,
    );

    return { items: items.slice(0, limit) };
  }

  private getUserRoleCounts(
    periodStart: string,
    periodEnd: string,
  ): Promise<UserRoleCountsResult[]> {
    return this.dataSource.query<UserRoleCountsResult[]>(
      `SELECT
         COUNT(CASE WHEN roles.hasTeacher = 1 AND roles.hasLearner = 0 THEN 1 END) AS teacherOnly,
         COUNT(CASE WHEN roles.hasTeacher = 0 AND roles.hasLearner = 1 THEN 1 END) AS learnerOnly,
         COUNT(CASE WHEN roles.hasTeacher = 1 AND roles.hasLearner = 1 THEN 1 END) AS bothCount
       FROM (
         SELECT participants.userId,
                MAX(participants.roleType = 'teacher') AS hasTeacher,
                MAX(participants.roleType = 'learner') AS hasLearner
         FROM (
           SELECT connectRequest.TeacherUserId AS userId, 'teacher' AS roleType
           FROM Lessons lesson
           INNER JOIN ConnectRequests connectRequest
             ON connectRequest.Id = lesson.ConnectRequestId
           WHERE lesson.Status = ?
             AND lesson.LearnerConfirmedAt IS NOT NULL
             AND lesson.TeacherConfirmedAt IS NOT NULL
             AND GREATEST(lesson.LearnerConfirmedAt, lesson.TeacherConfirmedAt) >= ?
             AND GREATEST(lesson.LearnerConfirmedAt, lesson.TeacherConfirmedAt) < ?
           UNION
           SELECT connectRequest.LearnerUserId AS userId, 'learner' AS roleType
           FROM Lessons lesson
           INNER JOIN ConnectRequests connectRequest
             ON connectRequest.Id = lesson.ConnectRequestId
           WHERE lesson.Status = ?
             AND lesson.LearnerConfirmedAt IS NOT NULL
             AND lesson.TeacherConfirmedAt IS NOT NULL
             AND GREATEST(lesson.LearnerConfirmedAt, lesson.TeacherConfirmedAt) >= ?
             AND GREATEST(lesson.LearnerConfirmedAt, lesson.TeacherConfirmedAt) < ?
         ) participants
         GROUP BY participants.userId
       ) roles`,
      [
        LessonStatus.Completed,
        periodStart,
        periodEnd,
        LessonStatus.Completed,
        periodStart,
        periodEnd,
      ],
    );
  }
}

function latestConfirmationDate(
  learnerConfirmedAt: Date | null,
  teacherConfirmedAt: Date | null,
): Date {
  if (!learnerConfirmedAt || !teacherConfirmedAt) {
    throw new Error('Completed lesson must have both confirmation timestamps');
  }

  return learnerConfirmedAt >= teacherConfirmedAt
    ? learnerConfirmedAt
    : teacherConfirmedAt;
}

function countValue(value: string | number | null | undefined): number {
  return value == null ? 0 : Number(value);
}

function percentage(value: number, total: number): number {
  return total === 0 ? 0 : Number(((value / total) * 100).toFixed(2));
}

function subtractPeriod(date: Date, period: DashboardPeriod): Date {
  const result = new Date(date);

  if (period === '12m') {
    const day = result.getUTCDate();
    result.setUTCDate(1);
    result.setUTCFullYear(result.getUTCFullYear() - 1);
    const lastDayOfTargetMonth = new Date(
      Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
    ).getUTCDate();
    result.setUTCDate(Math.min(day, lastDayOfTargetMonth));
    return result;
  }

  result.setUTCDate(result.getUTCDate() - (period === '7d' ? 7 : 30));
  return result;
}

function toUtcDateTime(date: Date): string {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}
