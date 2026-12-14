import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BalanceHold } from './entities/balance-hold.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BalanceHold])],
})
export class BalanceHoldsModule {}
