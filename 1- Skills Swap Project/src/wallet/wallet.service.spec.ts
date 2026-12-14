import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { WalletService } from './wallet.service';

describe('WalletService', () => {
  let service: WalletService;

  beforeEach(() => {
    service = new WalletService(
      {} as Repository<BalanceTransaction>,
      {} as Repository<BalanceHold>,
      {} as Repository<Lesson>,
      {} as Repository<ConnectRequest>,
    );
  });

  it('adds active holds to the available balance to calculate total balance', async () => {
    const transactionQuery = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ availableBalance: '35.40' }),
    };
    const holdQuery = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ heldBalance: '12.60' }),
    };
    const transactions = {
      createQueryBuilder: jest.fn().mockReturnValue(transactionQuery),
    };
    const holds = {
      createQueryBuilder: jest.fn().mockReturnValue(holdQuery),
    };
    service = new WalletService(
      transactions as unknown as Repository<BalanceTransaction>,
      holds as unknown as Repository<BalanceHold>,
      {} as Repository<Lesson>,
      {} as Repository<ConnectRequest>,
    );

    await expect(service.getWallet(7)).resolves.toEqual({
      availableBalance: 35.4,
      heldBalance: 12.6,
      totalBalance: 48,
      currency: 'SYP',
    });

    expect(transactionQuery.select).toHaveBeenCalledWith(
      expect.stringContaining('WHEN transaction.type = :adjustmentType THEN transaction.amount'),
      'availableBalance',
    );
  });

  it('rejects transaction date ranges where fromDate is after toDate', async () => {
    await expect(
      service.getTransactions(7, {
        page: 1,
        pageSize: 10,
        fromDate: '2026-12-05',
        toDate: '2026-12-04',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
