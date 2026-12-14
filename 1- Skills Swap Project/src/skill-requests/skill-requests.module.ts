import { Module } from '@nestjs/common';
import { SkillRequestsService } from './skill-requests.service';
import { SkillRequestsController } from './skill-requests.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SkillRequest } from './entity/skill-requests.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { User } from '../users/entity/users.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SkillRequest,User,Skill,UserSkill])],
  controllers: [SkillRequestsController],
  providers: [SkillRequestsService],
})
export class SkillRequestsModule {}
