import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { GovernoratesModule } from './governorates/governorates.module';
import { UsersModule } from './users/users.module';
import { UserWarningsModule } from './user-warnings/user-warnings.module';
import { BadgesModule } from './badges/badges.module';
import { UserBadgesModule } from './user-badges/user-badges.module';
import { SkillsModule } from './skills/skills.module';
import { UserSkillsModule } from './user-skills/user-skills.module';
import { SkillRequestsModule } from './skill-requests/skill-requests.module';
import { ConnectRequestsModule } from './connect-requests/connect-requests.module';
import { LessonsModule } from './lessons/lessons.module';
import { ReviewsModule } from './reviews/reviews.module';
import { DisputesModule } from './disputes/disputes.module';
import { PaymentsModule } from './payments/payments.module';
import { BalanceHoldsModule } from './balance-holds/balance-holds.module';
import { BalanceTransactionsModule } from './balance-transactions/balance-transactions.module';
import { AuthModule } from './auth/auth.module';
import { TeachersModule } from './teachers/teachers.module';
import { WalletModule } from './wallet/wallet.module';
import { AiModule } from './ai/ai.module';
import { AdminDashboardModule } from './admin-dashboard/admin-dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root',
      password: '',
      database: 'skillshub',
      autoLoadEntities: true,
      synchronize: false,
    }),

    GovernoratesModule,

    UsersModule,

    UserWarningsModule,

    BadgesModule,

    UserBadgesModule,

    SkillsModule,

    UserSkillsModule,

    SkillRequestsModule,

    ConnectRequestsModule,

    LessonsModule,

    ReviewsModule,

    DisputesModule,

    PaymentsModule,

    BalanceHoldsModule,

    BalanceTransactionsModule,

    AuthModule,
    TeachersModule,
    WalletModule,
    AiModule,
    AdminDashboardModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule { }
