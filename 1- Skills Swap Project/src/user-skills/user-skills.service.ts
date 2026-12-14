import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Skill } from '../skills/entitiy/skills.entity';
import { SkillType } from '../tools/enums/enums';
import { User } from '../users/entity/users.entity';
import { CreateUserSkillDto } from './dto/create-user-skill.dto';
import { UserSkill } from './entity/user-skills.entity';

@Injectable()
export class UserSkillsService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async createMySkill(userId: number, dto: CreateUserSkillDto) {
    return this.dataSource.transaction(async (manager) => {
      const user = await manager.getRepository(User).findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const skill = await manager
        .getRepository(Skill)
        .findOneBy({ id: dto.skillId });
      if (!skill) {
        throw new NotFoundException('Skill not found');
      }
      if (!skill.isActive) {
        throw new BadRequestException('This skill is not available');
      }
      if (dto.type === SkillType.OFFER && dto.hourlyRate == null) {
        throw new BadRequestException(
          'Hourly rate is required for OFFER skills',
        );
      }
      if (dto.type === SkillType.SEEK && dto.hourlyRate != null) {
        throw new BadRequestException(
          'Hourly rate must be null for SEEK skills',
        );
      }

      const userSkills = manager.getRepository(UserSkill);
      const existingSkill = await userSkills.findOne({
        where: {
          user: { id: userId },
          skill: { id: dto.skillId },
          skillType: dto.type,
        },
      });
      if (existingSkill) {
        throw new ConflictException(
          'You already have this skill with the same type',
        );
      }

      const hourlyRate = dto.hourlyRate?.toFixed(2) ?? null;
      const savedSkill = await userSkills.save(
        userSkills.create({
          user,
          skill,
          skillType: dto.type,
          hourlyRate,
          experienceLevel: dto.experienceLevel,
        }),
      );

      return userSkills.findOne({
        where: { id: savedSkill.id, user: { id: userId } },
        relations: { skill: true },
      });
    });
  }

}
