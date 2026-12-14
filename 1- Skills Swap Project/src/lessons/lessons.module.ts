import { Module } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { LessonsController } from './lessons.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lesson } from './entity/lessons.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { User } from '../users/entity/users.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { BalanceHold } from '../balance-holds/entities/balance-hold.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Lesson, ConnectRequest, Skill, UserSkill, BalanceHold,
    BalanceTransaction,
    User,])],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule { }
