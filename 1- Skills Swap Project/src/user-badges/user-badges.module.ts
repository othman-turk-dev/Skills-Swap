
import { Module } from '@nestjs/common';
import { UserBadgesService } from './user-badges.service';
import { UserBadgesController } from './user-badges.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserBadge } from './entity/user-badges.entity';
import { User } from '../users/entity/users.entity';
import { Badge } from '../badges/entity/badges.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserBadge,User,Badge])],
  controllers: [UserBadgesController],
  providers: [UserBadgesService],
})
export class UserBadgesModule {}
