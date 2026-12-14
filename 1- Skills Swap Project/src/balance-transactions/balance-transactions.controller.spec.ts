import { Test, TestingModule } from '@nestjs/testing';
import { BalanceTransactionsController } from './balance-transactions.controller';
import { BalanceTransactionsService } from './balance-transactions.service';

describe('BalanceTransactionsController', () => {
  let controller: BalanceTransactionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BalanceTransactionsController],
      providers: [BalanceTransactionsService],
    }).compile();

    controller = module.get<BalanceTransactionsController>(
      BalanceTransactionsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
