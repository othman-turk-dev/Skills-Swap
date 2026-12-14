import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Review } from '../../reviews/entity/reviews.entity';
import { BalanceTransaction } from '../../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../../connect-requests/entity/connect-requests.entity';
import { Skill } from '../../skills/entitiy/skills.entity';
import { BalanceHold } from '../../balance-holds/entities/balance-hold.entity';
import { Dispute } from '../../disputes/entity/disputes.entity';
import { LessonStatus } from '../../tools/enums/enums';

@Entity({ name: 'Lessons' })
@Check('CHK_Lessons_Status', '`Status` IN (1, 2, 3, 4, 5)')
@Check('CHK_Lessons_DurationHours', '`DurationHours` > 0')
@Check('CHK_Lessons_HourlyRateSnapshot', '`HourlyRateSnapshot` >= 0')
export class Lesson {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => ConnectRequest, (connectRequest) => connectRequest.lessons, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'ConnectRequestId' })
  connectRequest: ConnectRequest;

  @ManyToOne(() => Skill, (skill) => skill.lessons, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'SkillId' })
  skill: Skill;

  @Column({
    name: 'LessonDate',
    type: 'datetime',
    precision: 3,
  })
  lessonDate: Date;

  @Column({
    name: 'DurationHours',
    type: 'decimal',
    precision: 6,
    scale: 2,
  })
  durationHours: string;

  @Column({
    name: 'HourlyRateSnapshot',
    type: 'decimal',
    precision: 12,
    scale: 2,
  })
  hourlyRateSnapshot: string;

  @Column({
    name: 'Status',
    type: 'tinyint',
    unsigned: true,
    default: LessonStatus.Pending,
  })
  status: LessonStatus;

  @Column({
    name: 'AcceptedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  acceptedAt: Date | null;

  @Column({
    name: 'LearnerConfirmedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  learnerConfirmedAt: Date | null;

  @Column({
    name: 'TeacherConfirmedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  teacherConfirmedAt: Date | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @OneToMany(() => Review, (review) => review.lesson)
  reviews: Review[];

  @OneToMany(() => BalanceTransaction, (transaction) => transaction.lesson)
  balanceTransactions: BalanceTransaction[];

  @OneToOne(() => BalanceHold, (balanceHold) => balanceHold.lesson)
  balanceHold: BalanceHold;

  @OneToMany(() => Dispute, (dispute) => dispute.lesson)
  disputes: Dispute[];
}
