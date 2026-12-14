import {
    BadRequestException,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import { DataSource, IsNull, Repository } from 'typeorm';

import { Payment } from './entities/payment.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { User } from '../users/entity/users.entity';

import {
    TransactionType,
    UserStatus,
} from '../tools/enums/enums';

import { CreatePaymentDto } from './dto/create-payment.dto';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class PaymentsService {
    constructor(private readonly dataSource: DataSource) { }
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>;
    @InjectRepository(User)
    private readonly users: Repository<User>;

    async createPayment(addedByUserId: number, dto: CreatePaymentDto) {
        return this.dataSource.transaction(async (manager) => {
            const userRepository = manager.getRepository(User);
            const paymentRepository = manager.getRepository(Payment);
            const transactionRepository =
                manager.getRepository(BalanceTransaction);

            const addedByUser = await userRepository.findOne({
                where: {
                    id: addedByUserId,
                    userStatus: UserStatus.Active,
                    deletedAt: IsNull(),
                },
            });

            if (!addedByUser) {
                throw new ForbiddenException(
                    'Your account is not active or does not exist',
                );
            }

            const user = await userRepository.findOne({
                where: {
                    phoneNumber: dto.phoneNumber,
                    userStatus: UserStatus.Active,
                    deletedAt: IsNull(),
                },
            });

            if (!user) {
                throw new ForbiddenException(
                    'The target account is not active or does not exist',
                );
            }

            if (user.id !== addedByUser.id && !addedByUser.isAdmin) {
                throw new ForbiddenException(
                    'Only admins can add balance to another user',
                );
            }

            const amount = dto.amount.toFixed(2);

            const payment = paymentRepository.create({
                user,
                addedByUser,
                purchasedBalance: amount,
                amount,
            });

            const savedPayment = await paymentRepository.save(payment);

            const balanceTransaction = transactionRepository.create({
                user,
                amount,
                type: TransactionType.Purchase,
                payment: savedPayment,
                lesson: null,
                balanceHold: null,
                description: 'Balance purchased',
            });

            await transactionRepository.save(balanceTransaction);

            return {
                id: savedPayment.id,
                userId: savedPayment.user.id,
                addedByUserId: savedPayment.addedByUser.id,
                purchasedBalance: savedPayment.purchasedBalance,
                amount: savedPayment.amount,
                createdAt: savedPayment.createdAt,
            };
        });
    }
    async getAllPayments(
        adminId: number,
        filters: {
            page?: number;
            limit?: number;
            userId?: number;
            addedByUserId?: number;
            startDate?: string;
            endDate?: string;
        },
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

        const page = Math.max(1, Number(filters.page) || 1);
        const limit = Math.min(
            Math.max(1, Number(filters.limit) || 20),
            100,
        );

        const query = this.paymentRepository
            .createQueryBuilder('payment')
            .leftJoinAndSelect('payment.user', 'user')
            .leftJoinAndSelect('payment.addedByUser', 'addedByUser');

        if (filters.userId) {
            query.andWhere('user.id = :userId', {
                userId: filters.userId,
            });
        }

        if (filters.addedByUserId) {
            query.andWhere('addedByUser.id = :addedByUserId', {
                addedByUserId: filters.addedByUserId,
            });
        }

        if (filters.startDate) {
            const startDate = new Date(filters.startDate);

            if (isNaN(startDate.getTime())) {
                throw new BadRequestException('Invalid startDate');
            }

            query.andWhere('payment.createdAt >= :startDate', {
                startDate,
            });
        }

        if (filters.endDate) {
            const endDate = new Date(filters.endDate);

            if (isNaN(endDate.getTime())) {
                throw new BadRequestException('Invalid endDate');
            }

            query.andWhere('payment.createdAt <= :endDate', {
                endDate,
            });
        }

        query
            .orderBy('payment.createdAt', 'DESC')
            .skip((page - 1) * limit)
            .take(limit);

        const [payments, totalCount] = await query.getManyAndCount();

        return {
            items: payments.map((payment) => ({
                id: payment.id,
                userId: payment.user.id,
                addedByUserId: payment.addedByUser.id,
                purchasedBalance: Number(payment.purchasedBalance),
                amount: Number(payment.amount),
                createdAt: payment.createdAt,
            })),
            totalCount,
            page,
            limit,
        };
    }
}