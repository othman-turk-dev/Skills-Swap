import { Test, TestingModule } from '@nestjs/testing';
import { BalanceHoldsController } from './balance-holds.controller';
import { BalanceHoldsService } from './balance-holds.service';

describe('BalanceHoldsController', () => {
  let controller: BalanceHoldsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BalanceHoldsController],
      providers: [BalanceHoldsService],
    }).compile();

    controller = module.get<BalanceHoldsController>(BalanceHoldsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
