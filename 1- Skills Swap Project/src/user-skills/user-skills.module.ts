import { Module } from '@nestjs/common';
import { UserSkillsService } from './user-skills.service';
import { UserSkillsController } from './user-skills.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserSkill } from './entity/user-skills.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { User } from '../users/entity/users.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [TypeOrmModule.forFeature([UserSkill, Skill, User]), AuthModule],
  controllers: [UserSkillsController],
  providers: [UserSkillsService],
})
export class UserSkillsModule {}
