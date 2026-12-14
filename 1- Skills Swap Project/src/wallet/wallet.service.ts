import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import {
  BalanceHoldStatus,
  LessonStatus,
  TransactionType,
} from '../tools/enums/enums';
import { WalletTransactionsQueryDto } from './dto/wallet-transactions-query.dto';

export interface WalletSummary {
  availableBalance: number;
  heldBalance: number;
  totalBalance: number;
  currency: 'SYP';
}

const round2 = (value: number) => Number(value.toFixed(2));

const decimalToCents = (value: string | number | null | undefined): bigint => {
  const amount = String(value ?? '0');
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(amount);

  if (!match) {
    throw new Error(`Invalid decimal amount returned by database: ${amount}`);
  }

  const cents =
    BigInt(match[2]) * 100n +
    BigInt((match[3] ?? '').padEnd(2, '0').slice(0, 2));
  return match[1] === '-' ? -cents : cents;
};

@Injectable()
export class WalletService {
  constructor(
    @InjectRepository(BalanceTransaction)
    private readonly transactions: Repository<BalanceTransaction>,
    @InjectRepository(BalanceHold)
    private readonly holds: Repository<BalanceHold>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(ConnectRequest)
    private readonly connectRequests: Repository<ConnectRequest>,
  ) {}

  private formatTransaction(tx: BalanceTransaction) {
    return {
      id: tx.id,
      amount: Number(tx.amount),
      type: TransactionType[tx.type],
      lessonId: tx.lesson?.id ?? null,
      paymentId: tx.payment?.id ?? null,
      balanceHoldId: tx.balanceHold?.id ?? null,
      description: tx.description,
      createdAt: tx.createdAt,
    };
  }

  private paginate<T>(data: T[], total: number, page: number, pageSize: number) {
    return {
      data,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getWallet(userId: number): Promise<WalletSummary> {
    const [transactionTotals, holdTotal] = await Promise.all([
      this.transactions
        .createQueryBuilder('transaction')
        .innerJoin('transaction.user', 'user')
        .select(
          `COALESCE(SUM(CASE
            WHEN transaction.type IN (:...creditTypes) THEN ABS(transaction.amount)
            WHEN transaction.type = :holdType THEN -ABS(transaction.amount)
            WHEN transaction.type = :adjustmentType THEN transaction.amount
            ELSE 0
          END), 0)`,
          'availableBalance',
        )
        .where('user.id = :userId', { userId })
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
        .getRawOne<{ availableBalance: string | number }>(),
      this.holds
        .createQueryBuilder('hold')
        .innerJoin('hold.user', 'user')
        .select('COALESCE(SUM(hold.amount), 0)', 'heldBalance')
        .where('user.id = :userId', { userId })
        .andWhere('hold.status = :activeStatus', {
          activeStatus: BalanceHoldStatus.Active,
        })
        .getRawOne<{ heldBalance: string | number }>(),
    ]);

    const availableCents = decimalToCents(transactionTotals?.availableBalance);
    const heldCents = decimalToCents(holdTotal?.heldBalance);

    return {
      availableBalance: Number(availableCents) / 100,
      heldBalance: Number(heldCents) / 100,
      totalBalance: Number(availableCents + heldCents) / 100,
      currency: 'SYP',
    };
  }

  async getTeachingHours(userId: number) {
    const result = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoin('lesson.connectRequest', 'connectRequest')
      .innerJoin('connectRequest.teacher', 'teacher')
      .select('COALESCE(SUM(lesson.durationHours), 0)', 'totalHours')
      .addSelect('COUNT(lesson.id)', 'completedLessonsCount')
      .where('teacher.id = :userId', { userId })
      .andWhere('lesson.status = :completedStatus', {
        completedStatus: LessonStatus.Completed,
      })
      .getRawOne<{ totalHours: string | number; completedLessonsCount: string | number }>();

    return {
      totalTeachingHours: round2(Number(result?.totalHours ?? 0)),
      completedLessonsCount: Number(result?.completedLessonsCount ?? 0),
    };
  }

  async getLearningHours(userId: number) {
    const result = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoin('lesson.connectRequest', 'connectRequest')
      .innerJoin('connectRequest.learner', 'learner')
      .select('COALESCE(SUM(lesson.durationHours), 0)', 'totalHours')
      .where('learner.id = :userId', { userId })
      .andWhere('lesson.status = :completedStatus', {
        completedStatus: LessonStatus.Completed,
      })
      .getRawOne<{ totalHours: string | number }>();

    return round2(Number(result?.totalHours ?? 0));
  }

  async getDashboardSummary(userId: number) {
    const [connectionRequestsCount, teaching, learningHours, wallet] =
      await Promise.all([
        this.connectRequests.count({
          where: [
            { learner: { id: userId } },
            { teacher: { id: userId } },
          ],
        }),
        this.getTeachingHours(userId),
        this.getLearningHours(userId),
        this.getWallet(userId),
      ]);

    return {
      connectionRequestsCount,
      totalTeachingHours: teaching.totalTeachingHours,
      totalLearningHours: learningHours,
      availableBalance: wallet.availableBalance,
    };
  }

  async getTransactions(userId: number, query: WalletTransactionsQueryDto) {
    if (
      query.fromDate &&
      query.toDate &&
      new Date(query.fromDate).getTime() > new Date(query.toDate).getTime()
    ) {
      throw new BadRequestException('fromDate must not be after toDate');
    }

    const transactionsQuery = this.transactions
      .createQueryBuilder('transaction')
      .innerJoin('transaction.user', 'user')
      .leftJoin('transaction.lesson', 'lesson')
      .addSelect('lesson.id')
      .leftJoin('transaction.payment', 'payment')
      .addSelect('payment.id')
      .leftJoin('transaction.balanceHold', 'balanceHold')
      .addSelect('balanceHold.id')
      .where('user.id = :userId', { userId });

    if (query.type) {
      transactionsQuery.andWhere('transaction.type = :type', {
        type: TransactionType[query.type],
      });
    }

    if (query.fromDate) {
      transactionsQuery.andWhere('transaction.createdAt >= :fromDate', {
        fromDate: new Date(query.fromDate),
      });
    }

    if (query.toDate) {
      const toDate = new Date(query.toDate);
      if (/^\d{4}-\d{2}-\d{2}$/.test(query.toDate)) {
        toDate.setUTCHours(23, 59, 59, 999);
      }
      transactionsQuery.andWhere('transaction.createdAt <= :toDate', {
        toDate,
      });
    }

    const [rows, total] = await transactionsQuery
      .orderBy('transaction.createdAt', 'DESC')
      .addOrderBy('transaction.id', 'DESC')
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount();

    return this.paginate(
      rows.map((tx) => this.formatTransaction(tx)),
      total,
      query.page,
      query.pageSize,
    );
  }

}