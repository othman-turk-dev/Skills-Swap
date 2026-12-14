
import { Module } from '@nestjs/common';
import { UserWarningsService } from './user-warnings.service';
import {
  AdminWarningsController,
  UserWarningsController,
} from './user-warnings.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserWarning } from './entity/user-warnings.entity';
import { User } from '../users/entity/users.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserWarning,User])],
  controllers: [UserWarningsController, AdminWarningsController],
  providers: [UserWarningsService],
})
export class UserWarningsModule {}
