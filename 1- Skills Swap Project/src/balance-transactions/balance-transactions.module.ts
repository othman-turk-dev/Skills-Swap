import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BalanceTransaction } from './entities/balance-transaction.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BalanceTransaction])],
})
export class BalanceTransactionsModule {}
