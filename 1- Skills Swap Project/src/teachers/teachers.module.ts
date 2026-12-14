import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Review } from '../reviews/entity/reviews.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { User } from '../users/entity/users.entity';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserSkill, Review])],
  controllers: [TeachersController],
  providers: [TeachersService],
})
export class TeachersModule {}
