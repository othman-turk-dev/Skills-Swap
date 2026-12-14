import { Controller } from '@nestjs/common';
import { BalanceHoldsService } from './balance-holds.service';

@Controller('balance-holds')
export class BalanceHoldsController {
  constructor(private readonly balanceHoldsService: BalanceHoldsService) {}
}
