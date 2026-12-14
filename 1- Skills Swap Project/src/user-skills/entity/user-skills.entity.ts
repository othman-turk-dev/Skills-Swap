import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Skill } from '../../skills/entitiy/skills.entity';
import { ExperienceLevel, SkillType } from '../../tools/enums/enums';
import { User } from '../../users/entity/users.entity';

@Entity({ name: 'UserSkills' })
@Unique('UQ_UserSkills_User_Skill_Type', ['user', 'skill', 'skillType'])
@Check('CHK_UserSkills_SkillType', '`SkillType` IN (1, 2)')
@Check(
  'CHK_UserSkills_HourlyRate',
  '(`SkillType` = 1 AND `HourlyRate` IS NULL) OR (`SkillType` = 2 AND `HourlyRate` IS NOT NULL AND `HourlyRate` >= 0)',
)
@Check('CHK_UserSkills_ExperienceLevel', '`ExperienceLevel` IN (1, 2, 3, 4)')
export class UserSkill {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.userSkills, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'UserId' })
  user: User;

  @ManyToOne(() => Skill, (skill) => skill.userSkills, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'SkillId' })
  skill: Skill;

  @Column({
    name: 'SkillType',
    type: 'tinyint',
    unsigned: true,
  })
  skillType: SkillType;

  @Column({
    name: 'HourlyRate',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  hourlyRate: string | null;

  @Column({
    name: 'ExperienceLevel',
    type: 'tinyint',
    unsigned: true,
  })
  experienceLevel: ExperienceLevel;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  description: string | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;
}
