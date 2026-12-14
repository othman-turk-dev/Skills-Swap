import { Test, TestingModule } from '@nestjs/testing';
import { BalanceTransactionsService } from './balance-transactions.service';

describe('BalanceTransactionsService', () => {
  let service: BalanceTransactionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BalanceTransactionsService],
    }).compile();

    service = module.get<BalanceTransactionsService>(
      BalanceTransactionsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
