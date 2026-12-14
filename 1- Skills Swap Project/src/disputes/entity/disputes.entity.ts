import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Lesson } from '../../lessons/entity/lessons.entity';
import { DisputeAIPriority, DisputeStatus } from '../../tools/enums/enums';
import { DisputeSubmission } from './dispute-submission.entity';
import { DisputeEvidence } from './dispute-evidence.entity';
import { User } from '../../users/entity/users.entity';


@Entity({ name: 'Disputes' })
@Check(
  'CHK_Disputes_Status',
  '`Status` IN (1, 2, 3)',
)
@Check(
  'CHK_Disputes_ResolvedFields',
  `(
    (\`Status\` IN (1, 2) AND \`ResolvedByAdminId\` IS NULL AND \`ResolvedAt\` IS NULL)
    OR
    (\`Status\` = 3 AND \`ResolvedByAdminId\` IS NOT NULL AND \`ResolvedAt\` IS NOT NULL)
  )`,
)
export class Dispute {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(
    () => Lesson,
    (lesson) => lesson.disputes,
    { nullable: false, onDelete: 'NO ACTION' },
  )
  @JoinColumn({ name: 'LessonId' })
  lesson: Lesson;

  @ManyToOne(() => User, (user) => user.openedDisputes, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'OpenedByUserId' })
  openedByUser: User;

  @Column({
    name: 'Reason',
    type: 'varchar',
    length: 1000,
  })
  reason: string;

  @Column({
    name: 'Status',
    type: 'tinyint',
    unsigned: true,
    default: DisputeStatus.Open,
  })
  status: DisputeStatus;

  @Column({
    name: 'AdminDecision',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  adminDecision: string | null;

  @Column({
    name: 'AIPriority',
    type: 'enum',
    enum: DisputeAIPriority,
    nullable: true,
  })
  aiPriority: DisputeAIPriority | null;

  @Column({
    name: 'AIPriorityReason',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  aiPriorityReason: string | null;

  @Column({
    name: 'AIPriorityUpdatedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  aiPriorityUpdatedAt: Date | null;

    @ManyToOne(() => User, (user) => user.resolvedDisputes, {
    nullable: true,
    onDelete: 'NO ACTION',
  })
    @JoinColumn({ name: 'ResolvedByAdminId' })
    resolvedByAdmin: User | null;

  @Column({
    name: 'ResolvedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  resolvedAt: Date | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @OneToMany(
    () => DisputeSubmission,
    (submission) => submission.dispute,
  )
  submissions: DisputeSubmission[];

  @OneToMany(
    () => DisputeEvidence,
    (evidence) => evidence.dispute,
  )
  evidences: DisputeEvidence[];
}