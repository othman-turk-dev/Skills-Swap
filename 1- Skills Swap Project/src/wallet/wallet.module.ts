import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      BalanceTransaction,
      BalanceHold,
      Lesson,
      ConnectRequest,
    ]),
  ],
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
