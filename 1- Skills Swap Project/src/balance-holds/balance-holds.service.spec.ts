import { Test, TestingModule } from '@nestjs/testing';
import { BalanceHoldsService } from './balance-holds.service';

describe('BalanceHoldsService', () => {
  let service: BalanceHoldsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BalanceHoldsService],
    }).compile();

    service = module.get<BalanceHoldsService>(BalanceHoldsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
