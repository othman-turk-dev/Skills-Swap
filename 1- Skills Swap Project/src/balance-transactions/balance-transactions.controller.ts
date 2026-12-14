import { Controller } from '@nestjs/common';
import { BalanceTransactionsService } from './balance-transactions.service';

@Controller('balance-transactions')
export class BalanceTransactionsController {
  constructor(
    private readonly balanceTransactionsService: BalanceTransactionsService,
  ) {}
}
