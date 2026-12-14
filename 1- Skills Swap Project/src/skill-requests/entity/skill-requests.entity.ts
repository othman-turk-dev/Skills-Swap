import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import {
  ExperienceLevel,
  SkillRequestStatus,
  SkillType,
} from '../../tools/enums/enums';
import { User } from '../../users/entity/users.entity';

@Check('CHK_SkillRequests_Type', '`Type` IN (1, 2)')
@Check(
  'CHK_SkillRequests_ExperienceLevel',
  '`ExperienceLevel` IS NULL OR `ExperienceLevel` IN (1, 2, 3, 4)',
)
@Check(
  'CHK_SkillRequests_HourlyRate',
  '(`Type` = 1 AND `HourlyRate` IS NULL) OR (`Type` = 2 AND `HourlyRate` IS NOT NULL AND `HourlyRate` >= 0)',
)
@Check('CHK_SkillRequests_Status', 'Status IN (1, 2, 3)')
@Check(
  'CHK_SkillRequests_ReviewConsistency',
  '(`Status` = 1 AND `ReviewedByAdminId` IS NULL AND `ReviewedAt` IS NULL) OR (`Status` IN (2, 3) AND `ReviewedByAdminId` IS NOT NULL AND `ReviewedAt` IS NOT NULL)',
)
@Entity({ name: 'SkillRequests' })
export class SkillRequest {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.skillRequests, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'UserId' })
  user: User;

  @Column({
    name: 'Name',
    type: 'varchar',
    length: 100,
  })
  name: string;

  @Column({
    name: 'Type',
    type: 'int',
  })
  type: SkillType;

  @Column({
    name: 'ExperienceLevel',
    type: 'int',
    nullable: true,
  })
  experienceLevel: ExperienceLevel | null;

  @Column({
    name: 'HourlyRate',
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  hourlyRate: string | null;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  description: string | null;

  @Column({
    name: 'Status',
    type: 'tinyint',
    unsigned: true,
    default: SkillRequestStatus.Pending,
  })
  status: SkillRequestStatus;

  @ManyToOne(() => User, (user) => user.reviewedSkillRequests, {
    nullable: true,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'ReviewedByAdminId' })
  reviewedByAdmin: User | null;

  @Column({
    name: 'AdminNotes',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  adminNotes: string | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @Column({
    name: 'ReviewedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  reviewedAt: Date | null;
}
