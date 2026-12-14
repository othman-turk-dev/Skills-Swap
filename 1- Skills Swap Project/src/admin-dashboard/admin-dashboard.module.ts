import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Dispute } from '../disputes/entity/disputes.entity';
import { Governorate } from '../governorates/entity/governorates.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { Payment } from '../payments/entities/payment.entity';
import { SkillRequest } from '../skill-requests/entity/skill-requests.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserWarning } from '../user-warnings/entity/user-warnings.entity';
import { UserBadge } from '../user-badges/entity/user-badges.entity';
import { User } from '../users/entity/users.entity';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminDashboardService } from './admin-dashboard.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      User,
      Lesson,
      ConnectRequest,
      Dispute,
      SkillRequest,
      Payment,
      Governorate,
      UserSkill,
      UserWarning,
      UserBadge,
    ]),
  ],
  controllers: [AdminDashboardController],
  providers: [AdminDashboardService],
})
export class AdminDashboardModule {}
